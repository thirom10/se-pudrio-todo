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

function abrir(
  servidor: string,
  codigo: string,
  yo: 1 | 2,
  datos: Record<string, unknown>,
  oido: OidoDeSala,
): Sala {
  const ruta = `${servidor}/salas/${codigo}`;
  const clave = String(datos.clave);
  // Se reconecta solo y el servidor le manda lo que se perdió.
  const eventos = new EventSource(`${ruta}/eventos?clave=${clave}`);
  eventos.onmessage = (e: MessageEvent<string>) => {
    const ev = JSON.parse(e.data) as { tipo: string; datos?: unknown };
    if (ev.tipo === 'entro') oido.alEntrar();
    else if (ev.tipo === 'mensaje') oido.alMensaje(ev.datos);
    else if (ev.tipo === 'salio') oido.alSalir();
  };
  let cola = Promise.resolve();
  return {
    codigo,
    yo,
    iceServers: Array.isArray(datos.iceServers) ? (datos.iceServers as RTCIceServer[]) : [],
    // De a uno, para que lleguen en orden.
    mandar: (mensaje) => {
      cola = cola.then(async () => {
        for (let intento = 0; intento < 3; intento++) {
          try {
            await pedir(`${ruta}/mensajes`, { clave, datos: mensaje });
            return;
          } catch {
            await new Promise((listo) => setTimeout(listo, 1000));
          }
        }
      });
    },
    salir: (cerrar) => {
      eventos.close();
      // `sendBeacon` llega aunque se esté cerrando la pestaña.
      if (cerrar) navigator.sendBeacon(`${ruta}/salir`, JSON.stringify({ clave }));
    },
  };
}

export async function crearSala(servidor: string, oido: OidoDeSala): Promise<Sala> {
  const datos = await pedir(`${servidor}/salas`);
  return abrir(servidor, String(datos.codigo), 1, datos, oido);
}

export async function entrarASala(
  servidor: string,
  codigo: string,
  oido: OidoDeSala,
): Promise<Sala> {
  const datos = await pedir(`${servidor}/salas/${encodeURIComponent(codigo)}/entrar`);
  return abrir(servidor, codigo, 2, datos, oido);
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
