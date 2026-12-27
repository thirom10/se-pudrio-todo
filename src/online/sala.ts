/** El lado del navegador del servidor de salas (`servidor/servidor.ts`). */

export interface Sala {
  readonly codigo: string;
  readonly yo: 1 | 2;
  readonly iceServers: RTCIceServer[];
  /** Le pasa algo al otro a través del servidor. */
  mandar: (datos: unknown) => void;
  /** Deja de escuchar; con `cerrar`, además, borra la sala. */
  salir: (cerrar: boolean) => void;
}

export interface OidoDeSala {
  alEntrar: () => void;
  alMensaje: (datos: unknown) => void;
  alSalir: () => void;
}

/** Lo que da el servidor al crear una sala o entrar: con esto se abre (`abrirSala` o `abrirGrupo`). */
export interface Entrada {
  readonly codigo: string;
  readonly clave: string;
  /** Mi número de lugar; el 1 es el que la creó. */
  readonly yo: number;
  /** Cuántos entran. Más de dos, es un grupo. */
  readonly lugares: number;
  /** Para qué se armó el grupo (`peleas`, `carreras`). */
  readonly juego: string;
  readonly iceServers: RTCIceServer[];
}

/** Una sala de más de dos: los mensajes van a un lugar en particular. */
export interface SalaDeGrupo {
  readonly codigo: string;
  readonly yo: number;
  readonly lugares: number;
  readonly iceServers: RTCIceServer[];
  mandar: (datos: unknown, para: number) => void;
  /** Solo el que la creó: deja libre el lugar de uno que se cayó. */
  echar: (lugar: number) => void;
  /** Deja de escuchar y se va; si es el que la creó, se cierra para todos. */
  salir: () => void;
}

export interface OidoDeSalaDeGrupo {
  alEntrar: (lugar: number) => void;
  alMensaje: (datos: unknown, de: number) => void;
  /** Se fue ese; sin `lugar`, el que la creó la cerró. */
  alSalir: (lugar?: number) => void;
}

/** Un error con un texto para mostrar. */
export class ErrorDeSala extends Error {}

async function pedir(url: string, cuerpo: object = {}): Promise<Record<string, unknown>> {
  let r: Response;
  try {
    // Sin `Content-Type`: así el navegador no pregunta antes de cada pedido.
    r = await fetch(url, {
      method: 'POST',
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ErrorDeSala('No se pudo hablar con el servidor de salas. Probá de nuevo en un rato.');
  }
  const datos = (r.status === 204 ? {} : await r.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!r.ok) throw new ErrorDeSala(`${String(datos.error ?? 'El servidor de salas falló')}.`);
  return datos;
}

const entradaDe = (codigo: string, yo: number, d: Record<string, unknown>): Entrada => ({
  codigo,
  clave: String(d.clave),
  // Un servidor sin actualizar no dice ninguna de estas: solo sabe de salas de dos.
  yo: typeof d.yo === 'number' ? d.yo : yo,
  lugares: typeof d.lugares === 'number' ? d.lugares : 2,
  juego: typeof d.juego === 'string' ? d.juego : '',
  iceServers: Array.isArray(d.iceServers) ? (d.iceServers as RTCIceServer[]) : [],
});

interface Evento {
  readonly tipo: string;
  readonly datos?: unknown;
  readonly lugar?: number;
  readonly de?: number;
}

/** Lo que tienen en común las salas de dos y los grupos: escuchar al servidor y hablarle en orden. */
function conectar(servidor: string, { codigo, clave }: Entrada, oir: (ev: Evento) => void) {
  const ruta = `${servidor}/salas/${codigo}`;
  // Se reconecta solo y el servidor le manda lo que se perdió.
  const eventos = new EventSource(`${ruta}/eventos?clave=${clave}`);
  eventos.onmessage = (e: MessageEvent<string>) => oir(JSON.parse(e.data) as Evento);
  let cola = Promise.resolve();
  return {
    // De a uno, para que lleguen en orden.
    mandar: (que: 'mensajes' | 'echar', cuerpo: object) => {
      cola = cola.then(async () => {
        for (let intento = 0; intento < 3; intento++) {
          try {
            await pedir(`${ruta}/${que}`, { clave, ...cuerpo });
            return;
          } catch {
            await new Promise((listo) => setTimeout(listo, 1000));
          }
        }
      });
    },
    salir: (cerrar: boolean) => {
      eventos.close();
      // `sendBeacon` llega aunque se esté cerrando la pestaña.
      if (cerrar) navigator.sendBeacon(`${ruta}/salir`, JSON.stringify({ clave }));
    },
  };
}

function abrirSala(servidor: string, entrada: Entrada, yo: 1 | 2, oido: OidoDeSala): Sala {
  const con = conectar(servidor, entrada, (ev) => {
    if (ev.tipo === 'entro') oido.alEntrar();
    else if (ev.tipo === 'mensaje') oido.alMensaje(ev.datos);
    else if (ev.tipo === 'salio') oido.alSalir();
  });
  return {
    codigo: entrada.codigo,
    yo,
    iceServers: entrada.iceServers,
    mandar: (datos) => con.mandar('mensajes', { datos }),
    salir: con.salir,
  };
}

export function abrirGrupo(
  servidor: string,
  entrada: Entrada,
  oido: OidoDeSalaDeGrupo,
): SalaDeGrupo {
  const con = conectar(servidor, entrada, (ev) => {
    if (ev.tipo === 'entro') oido.alEntrar(ev.lugar!);
    else if (ev.tipo === 'mensaje') oido.alMensaje(ev.datos, ev.de!);
    else if (ev.tipo === 'salio') oido.alSalir(ev.lugar);
  });
  return {
    codigo: entrada.codigo,
    yo: entrada.yo,
    lugares: entrada.lugares,
    iceServers: entrada.iceServers,
    mandar: (datos, para) => con.mandar('mensajes', { datos, para }),
    echar: (lugar) => con.mandar('echar', { lugar }),
    salir: () => con.salir(true),
  };
}

export async function crearSala(servidor: string, oido: OidoDeSala): Promise<Sala> {
  const datos = await pedir(`${servidor}/salas`);
  return abrirSala(servidor, entradaDe(String(datos.codigo), 1, datos), 1, oido);
}

/** Con ese código entra a una sala de dos, o devuelve el lugar que le tocó si es de un grupo. */
export async function entrarASala(
  servidor: string,
  codigo: string,
  oido: OidoDeSala,
): Promise<Sala | Entrada> {
  const datos = await pedir(`${servidor}/salas/${encodeURIComponent(codigo)}/entrar`);
  const entrada = entradaDe(codigo, 2, datos);
  return entrada.lugares > 2 ? entrada : abrirSala(servidor, entrada, 2, oido);
}

/** Pide una sala para `lugares`; el servidor del VPS tiene que ser uno que sepa de grupos. */
export async function crearGrupo(
  servidor: string,
  lugares: number,
  juego: string,
): Promise<Entrada> {
  const datos = await pedir(`${servidor}/salas`, { lugares, juego });
  const entrada = entradaDe(String(datos.codigo), 1, datos);
  if (entrada.lugares === lugares) return entrada;
  // Abrió una de dos porque no entendió: se cierra.
  navigator.sendBeacon(
    `${servidor}/salas/${entrada.codigo}/salir`,
    JSON.stringify({ clave: entrada.clave }),
  );
  throw new ErrorDeSala('El servidor de salas todavía no sabe de equipos: hay que actualizarlo.');
}

/** Como lo escriban: con espacios, minúsculas o el link entero. */
export function codigoDe(texto: string): string {
  const enLink = /[?&]sala=([^&#\s]+)/.exec(texto)?.[1];
  return (enLink ?? texto)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
}

/** El código del link con que te invitaron (`?sala=`). */
export const salaDeUrl = (busqueda: string): string =>
  codigoDe(new URLSearchParams(busqueda).get('sala') ?? '');
