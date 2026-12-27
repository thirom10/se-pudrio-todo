/**
 * Servidor de salas: presenta a los navegadores y nada más. El juego va directo de uno al otro, así que
 * esto no lo calcula, no lo ve y no guarda nada en disco. Sin dependencias: `node servidor.ts`.
 *
 * | Pedido | Qué hace |
 * |---|---|
 * | `POST /salas` | crea una sala; devuelve el código y la clave del que la creó |
 * | `POST /salas/:codigo/entrar` | entra otro; devuelve su clave |
 * | `POST /salas/:codigo/mensajes` | le pasa `datos` al otro |
 * | `GET /salas/:codigo/eventos?clave=` | lo que mandan los otros, a medida que llega (SSE) |
 * | `POST /salas/:codigo/salir` | cierra la sala; en un grupo, si no es el que la creó, solo deja su lugar |
 * | `POST /salas/:codigo/echar` | grupo: el que la creó libera el lugar `lugar` |
 * | `GET /salud` | para saber si está prendido |
 *
 * Las salas son de dos, salvo que al crearlas se pida `lugares` (3 a 8): eso es un **grupo**. Ahí cada uno
 * tiene su número de lugar (el 1 es el que la creó), los mensajes llevan `para` y llegan con `de`, y
 * `juego` es una etiqueta para que el que entra sepa a qué lo invitaron. Lo de las salas de dos no cambia:
 * una página vieja sigue andando con este servidor.
 */
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';

export interface Opciones {
  /** Páginas que pueden usarlo. */
  origenes: readonly string[];
  /** Clave de TURN de Cloudflare; sin ella, solo se conectan los que pueden hablarse directo. */
  turn?: { id: string; token: string };
  pedir?: typeof fetch;
  ahora?: () => number;
  /** Pedidos para crear o entrar por minuto y por IP. */
  porMinuto?: number;
}

interface Lugar {
  clave: string;
  eventos: { id: number; texto: string }[];
  salida: ServerResponse | null;
}
interface Sala {
  /** Uno por lugar; el primero es el que la creó. */
  lugares: (Lugar | null)[];
  grupo: boolean;
  juego: string;
  /** La última vez que hubo alguien conectado. */
  vista: number;
}

/** Sin vocales ni letras que se confunden: se dicta fácil y no arma palabras. */
const LETRAS = 'BCDFGHJKMNPQRTVWXY346789';
const LARGO = 5;
/** Lo más grande que puede ser un grupo. */
const MAX_LUGARES = 8;
const MAX_SALAS = 300;
const MAX_CUERPO = 64 * 1024;
const MAX_EVENTOS = 200;
/** Una sala sin nadie conectado se borra a los dos minutos. */
const OLVIDO = 120_000;
/** Cada cuánto se manda algo para que ningún proxy corte la conexión. */
const LATIDO = 20_000;
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478'] }];
/** Cuánto sirve cada credencial de TURN (s): de sobra para una noche de peleas. */
const TTL_TURN = 6 * 3600;

class Rechazo extends Error {
  readonly estado: number;
  constructor(estado: number, mensaje: string) {
    super(mensaje);
    this.estado = estado;
  }
}

export function crearServidor({
  origenes,
  turn,
  pedir = fetch,
  ahora = Date.now,
  porMinuto = 30,
}: Opciones): Server {
  const salas = new Map<string, Sala>();
  const pedidos = new Map<string, number>();
  let minuto = 0;

  const nuevoLugar = (): Lugar => ({
    clave: randomBytes(16).toString('hex'),
    eventos: [],
    salida: null,
  });

  const nuevoCodigo = (): string => {
    let codigo: string;
    do codigo = Array.from({ length: LARGO }, () => LETRAS[randomInt(LETRAS.length)]).join('');
    while (salas.has(codigo));
    return codigo;
  };

  const avisar = (lugar: Lugar | null, evento: object): void => {
    if (!lugar) return;
    const id = (lugar.eventos.at(-1)?.id ?? 0) + 1;
    const texto = `id: ${id}\ndata: ${JSON.stringify(evento)}\n\n`;
    // Se guardan para el que todavía no se conectó o se cayó un momento.
    lugar.eventos.push({ id, texto });
    if (lugar.eventos.length > MAX_EVENTOS) lugar.eventos.shift();
    lugar.salida?.write(texto);
  };

  const borrar = (codigo: string): void => {
    for (const l of salas.get(codigo)?.lugares ?? []) l?.salida?.end();
    salas.delete(codigo);
  };

  /** Deja el lugar `numero` libre para otro. */
  const liberar = (sala: Sala, numero: number): void => {
    sala.lugares[numero - 1]?.salida?.end();
    if (sala.lugares[numero - 1]) sala.lugares[numero - 1] = null;
  };

  const limitar = (req: IncomingMessage): void => {
    const m = Math.floor(ahora() / 60_000);
    if (m !== minuto) {
      minuto = m;
      pedidos.clear();
    }
    const ip = ipDe(req);
    const n = (pedidos.get(ip) ?? 0) + 1;
    pedidos.set(ip, n);
    if (n > porMinuto) throw new Rechazo(429, 'Demasiados intentos: esperá un minuto');
  };

  /** A quién preguntarle para que se encuentren los navegadores. */
  const servidoresIce = async (): Promise<unknown[]> => {
    if (!turn) return STUN;
    try {
      const r = await pedir(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${turn.id}/credentials/generate-ice-servers`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${turn.token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ttl: TTL_TURN }),
          signal: AbortSignal.timeout(4000),
        },
      );
      const { iceServers } = (await r.json()) as { iceServers?: unknown };
      if (!r.ok || !Array.isArray(iceServers)) throw new Error(`respondió ${r.status}`);
      return iceServers;
    } catch (e) {
      console.error('TURN de Cloudflare:', e instanceof Error ? e.message : e);
      return STUN;
    }
  };

  const atender = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const url = new URL(req.url ?? '/', 'http://servidor');
    if (url.pathname === '/salud') return responder(res, 200, { salas: salas.size });

    const origen = req.headers.origin ?? '';
    if (!origenes.includes(origen))
      throw new Rechazo(403, 'Esa página no puede usar este servidor');
    res.setHeader('Access-Control-Allow-Origin', origen);
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Max-Age', '86400');
      res.writeHead(204).end();
      return;
    }

    const [, raiz, codigo, que] = url.pathname.split('/');
    if (raiz !== 'salas') throw new Rechazo(404, 'No existe');

    if (codigo === undefined && req.method === 'POST') {
      limitar(req);
      if (salas.size >= MAX_SALAS) throw new Rechazo(503, 'Hay demasiadas salas abiertas');
      const pedido = await leerCuerpo(req);
      const cuantos = lugaresDe(pedido.lugares);
      const lugar = nuevoLugar();
      const nuevo = nuevoCodigo();
      const juego = typeof pedido.juego === 'string' ? pedido.juego.slice(0, 20) : '';
      salas.set(nuevo, {
        lugares: [lugar, ...Array.from({ length: cuantos - 1 }, () => null)],
        grupo: cuantos > 2,
        juego,
        vista: ahora(),
      });
      return responder(res, 201, {
        codigo: nuevo,
        clave: lugar.clave,
        yo: 1,
        lugares: cuantos,
        juego,
        iceServers: await servidoresIce(),
      });
    }

    if (que === 'entrar' && req.method === 'POST') limitar(req);
    const sala = salas.get(codigo ?? '');
    // El otro la cerró primero: no es un error.
    if (!sala && que === 'salir') return void res.writeHead(204).end();
    if (!sala) throw new Rechazo(404, 'Esa sala no existe o ya se cerró');

    if (que === 'entrar' && req.method === 'POST') {
      const libre = sala.lugares.indexOf(null);
      if (libre < 0) throw new Rechazo(409, 'Esa sala ya está completa');
      const lugar = nuevoLugar();
      sala.lugares[libre] = lugar;
      sala.vista = ahora();
      const iceServers = await servidoresIce();
      avisar(sala.lugares[0]!, { tipo: 'entro', ...(sala.grupo ? { lugar: libre + 1 } : {}) });
      return responder(res, 200, {
        clave: lugar.clave,
        yo: libre + 1,
        lugares: sala.lugares.length,
        juego: sala.juego,
        iceServers,
      });
    }

    if (que === 'eventos' && req.method === 'GET') {
      const yo = lugarDe(sala, url.searchParams.get('clave'));
      const ultimo = Number(req.headers['last-event-id'] ?? 0) || 0;
      yo.salida?.end();
      yo.salida = res;
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-store',
        // Para nginx: que no junte la respuesta.
        'X-Accel-Buffering': 'no',
      });
      res.write('retry: 2000\n\n');
      for (const e of yo.eventos) if (e.id > ultimo) res.write(e.texto);
      res.on('close', () => {
        if (yo.salida === res) yo.salida = null;
        sala.vista = ahora();
      });
      return;
    }

    if (req.method === 'POST' && (que === 'mensajes' || que === 'salir' || que === 'echar')) {
      const cuerpo = await leerCuerpo(req);
      const yo = lugarDe(sala, cuerpo.clave);
      const numero = sala.lugares.indexOf(yo) + 1;
      if (que === 'mensajes') {
        // En una sala de dos es siempre para el otro; en un grupo, si no dice, para el que la creó.
        const para = sala.grupo ? Number(cuerpo.para ?? 1) : 3 - numero;
        avisar(sala.lugares[para - 1] ?? null, {
          tipo: 'mensaje',
          ...(sala.grupo ? { de: numero } : {}),
          datos: cuerpo.datos,
        });
      } else if (que === 'echar') {
        const cual = Number(cuerpo.lugar);
        if (numero !== 1 || cual === 1) throw new Rechazo(403, 'Solo puede el que creó la sala');
        liberar(sala, cual);
      } else if (sala.grupo && numero !== 1) {
        liberar(sala, numero);
        avisar(sala.lugares[0]!, { tipo: 'salio', lugar: numero });
      } else {
        for (const l of sala.lugares) if (l !== yo) avisar(l, { tipo: 'salio' });
        borrar(codigo!);
      }
      res.writeHead(204).end();
      return;
    }
    throw new Rechazo(404, 'No existe');
  };

  const servidor = createServer((req, res) => {
    atender(req, res).catch((e: unknown) => {
      if (!(e instanceof Rechazo)) console.error(e);
      if (res.headersSent) return void res.end();
      const conocido = e instanceof Rechazo;
      responder(res, conocido ? e.estado : 500, {
        error: conocido ? e.message : 'Falló el servidor',
      });
    });
  });
  const latido = setInterval(() => {
    for (const [codigo, sala] of salas) {
      const conectados = sala.lugares.filter((l) => l?.salida);
      for (const l of conectados) l!.salida!.write(': sigo acá\n\n');
      if (conectados.length > 0) sala.vista = ahora();
      else if (ahora() - sala.vista > OLVIDO) borrar(codigo);
    }
  }, LATIDO);
  latido.unref();
  servidor.on('close', () => clearInterval(latido));
  return servidor;
}

function lugarDe(sala: Sala, clave: unknown): Lugar {
  const lugar = sala.lugares.find((l) => l && l.clave === clave);
  if (!lugar) throw new Rechazo(403, 'Esa clave no es de esta sala');
  return lugar;
}

/** Cuántos entran: dos, o un grupo de hasta `MAX_LUGARES`. */
function lugaresDe(pedidos: unknown): number {
  if (pedidos === undefined) return 2;
  const n = Number(pedidos);
  if (!Number.isInteger(n) || n < 2 || n > MAX_LUGARES)
    throw new Rechazo(400, `Una sala es de 2 a ${MAX_LUGARES}`);
  return n;
}

function responder(res: ServerResponse, estado: number, cuerpo: object): void {
  res.writeHead(estado, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(cuerpo));
}

async function leerCuerpo(req: IncomingMessage): Promise<Record<string, unknown>> {
  const partes: Buffer[] = [];
  let total = 0;
  for await (const parte of req as AsyncIterable<Buffer>) {
    total += parte.length;
    if (total > MAX_CUERPO) throw new Rechazo(413, 'Mensaje demasiado largo');
    partes.push(parte);
  }
  try {
    const cuerpo: unknown = JSON.parse(Buffer.concat(partes).toString('utf8'));
    if (cuerpo && typeof cuerpo === 'object') return cuerpo as Record<string, unknown>;
  } catch {
    // Cae abajo.
  }
  throw new Rechazo(400, 'Mensaje inválido');
}

/** Detrás del proxy del VPS, la IP de verdad es la última que agregó el proxy. */
function ipDe(req: IncomingMessage): string {
  const directa = req.socket.remoteAddress ?? '';
  const local = /^(::1|(::ffff:)?(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.))/.test(directa);
  const reenviada = String(req.headers['x-forwarded-for'] ?? '')
    .split(',')
    .at(-1)
    ?.trim();
  return local && reenviada ? reenviada : directa;
}

if (import.meta.main) {
  const { PUERTO = '8787', ORIGENES, TURN_ID, TURN_TOKEN } = process.env;
  const origenes = (
    ORIGENES ?? 'https://thirom10.github.io,http://localhost:5173,http://localhost:4173'
  )
    .split(',')
    .map((o) => o.trim());
  crearServidor({
    origenes,
    ...(TURN_ID && TURN_TOKEN ? { turn: { id: TURN_ID, token: TURN_TOKEN } } : {}),
  }).listen(Number(PUERTO), () =>
    console.log(`Salas en el puerto ${PUERTO} · TURN ${TURN_ID && TURN_TOKEN ? 'sí' : 'no'}`),
  );
}
