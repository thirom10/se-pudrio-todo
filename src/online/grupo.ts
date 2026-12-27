/**
 * Un grupo de más de dos, conectado en estrella: todos hablan con el que creó la sala (el jefe, lugar 1)
 * y él les reparte. Así cada uno se conecta con uno solo, igual que en una sala de dos, y hay una compu
 * que sabe todo y puede decidir por el resto. Si se va el jefe, se termina.
 *
 * No sabe a qué se juega: los mensajes son textos y los paquetes, bytes.
 */
import { crearConexion } from './conexion';
import type { Conexion, EstadoConexion } from './conexion';
import { abrirGrupo } from './sala';
import type { Entrada } from './sala';

export const JEFE = 1;

export interface OidoDeGrupo {
  /** Con ese lugar ya se puede hablar. Los invitados solo hablan con el jefe. */
  alConectar: (lugar: number) => void;
  /** Se cortó y se está reconectando, o volvió. */
  alCambiar: (lugar: number, estado: 'conectada' | 'cortada') => void;
  alMensaje: (lugar: number, texto: unknown) => void;
  alPaquete: (lugar: number, datos: ArrayBuffer) => void;
  alMedir: (lugar: number, ping: number) => void;
  /** Se fue o se perdió la conexión; `hablamos` dice si alguna vez se llegó a conectar. */
  alIrse: (lugar: number, hablamos: boolean) => void;
}

export interface Grupo {
  readonly codigo: string;
  readonly yo: number;
  readonly lugares: number;
  /** Por el canal seguro. El jefe le puede hablar a cualquiera; los demás, solo al jefe. */
  enviar: (para: number, texto: string) => void;
  /** Por el canal rápido: puede no llegar. */
  enviarRapido: (para: number, datos: Uint8Array<ArrayBuffer>) => void;
  /** Jefe: corta con uno y deja su lugar libre. */
  echar: (lugar: number) => void;
  /** Jefe: corta con uno que ya avisó que se va; su lugar lo libera él. */
  soltar: (lugar: number) => void;
  /** Cuelga con todos. */
  cerrar: () => void;
}

/** Un instante antes de colgar, para que llegue lo último que se dijo (ms). */
const DESPEDIDA = 250;

export function crearGrupo(servidor: string, entrada: Entrada, oido: OidoDeGrupo): Grupo {
  const conexiones = new Map<number, Conexion>();
  const hablados = new Set<number>();

  const colgar = (lugar: number) => {
    const c = conexiones.get(lugar);
    conexiones.delete(lugar);
    hablados.delete(lugar);
    if (c) setTimeout(c.cerrar, DESPEDIDA);
  };
  const seFue = (lugar: number) => {
    if (!conexiones.has(lugar)) return;
    const hablamos = hablados.has(lugar);
    colgar(lugar);
    oido.alIrse(lugar, hablamos);
  };

  const sala = abrirGrupo(servidor, entrada, {
    // Solo le llega al jefe.
    alEntrar: (lugar) => {
      // Si ese lugar era de otro que se cayó, ese ya no vuelve.
      seFue(lugar);
      conectar(lugar).llamar();
    },
    alMensaje: (datos, de) => conexiones.get(de)?.atender(datos),
    alSalir: (lugar) => seFue(lugar ?? JEFE),
  });

  function conectar(lugar: number): Conexion {
    const alCambiar = (estado: EstadoConexion) => {
      // Una conexión que ya se reemplazó no opina.
      if (conexiones.get(lugar) !== conexion) return;
      if (estado === 'perdida') {
        if (sala.yo === JEFE) sala.echar(lugar);
        seFue(lugar);
      } else if (estado === 'conectada' && !hablados.has(lugar)) {
        hablados.add(lugar);
        oido.alConectar(lugar);
      } else if (estado !== 'conectando') oido.alCambiar(lugar, estado);
    };
    // Para la conexión, cada par es una sala de dos: el jefe es el que llama.
    const conexion = crearConexion(
      {
        codigo: sala.codigo,
        yo: sala.yo === JEFE ? 1 : 2,
        iceServers: sala.iceServers,
        mandar: (datos) => sala.mandar(datos, lugar),
        salir: () => undefined,
      },
      {
        alCambiar,
        alMensaje: (texto) => oido.alMensaje(lugar, texto),
        alPaquete: (datos) => oido.alPaquete(lugar, datos),
        alMedir: (ping) => oido.alMedir(lugar, ping),
      },
    );
    conexiones.set(lugar, conexion);
    return conexion;
  }
  if (sala.yo !== JEFE) conectar(JEFE);

  return {
    codigo: sala.codigo,
    yo: sala.yo,
    lugares: sala.lugares,
    enviar: (para, texto) => conexiones.get(para)?.enviar(texto),
    enviarRapido: (para, datos) => conexiones.get(para)?.enviarRapido(datos),
    echar: (lugar) => {
      sala.echar(lugar);
      colgar(lugar);
    },
    soltar: colgar,
    cerrar: () => {
      for (const lugar of [...conexiones.keys()]) colgar(lugar);
      sala.salir();
    },
  };
}
