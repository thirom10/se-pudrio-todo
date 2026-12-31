/**
 * Del lado del celular: entrar con el código del QR, mandar lo que se aprieta y volver solo cuando se
 * corta. A un celular se le apaga la pantalla o le entra un mensaje a cada rato, y ahí el navegador lo
 * congela: en vez de salvar esa conexión, entra de nuevo con el mismo `id` y la pantalla lo reconoce.
 */
import { crearConexion } from '../../online/conexion';
import type { Conexion } from '../../online/conexion';
import { ErrorDeSala, abrirGrupo, entrarASala } from '../../online/sala';
import type { SalaDeGrupo } from '../../online/sala';
import { empaquetar, mandoSuelto } from '../mando';
import type { Entrada, EstadoDeMando } from '../mando';
import { deBytes, empaquetarPulso } from '../online/mensajes';
import { PadEnMano } from '../pad';
import { ETIQUETA, leerDePantalla } from './mensajes';
import type { DeCelular, DePantalla, Pantalla } from './mensajes';
import { crearCartero, esPorServidor } from './porServidor';

/** `volviendo`: ya había entrado y se cortó. `afuera`: no vuelve solo, `motivo` dice por qué. */
export type EstadoDeCelular = 'entrando' | 'adentro' | 'volviendo' | 'afuera';

export interface OidoDeCelular {
  alCambiar: (estado: EstadoDeCelular, motivo?: string) => void;
  alMensaje: (m: DePantalla) => void;
}

export interface Celular {
  enviar: (m: DeCelular) => void;
  /** Lo que se está apretando; sale enseguida. */
  mover: (que: Partial<Pick<EstadoDeMando, 'x' | 'y' | 'a' | 'b'>>) => void;
  /** El joystick entero, cuando la pantalla lo pide. */
  readonly pad: PadEnMano;
  soltarTodo: () => void;
  /**
   * Una compu: lo de este tick, y el último cuadro que le llegó. Devuelve con qué número salió, o `null` si no hay
   * conexión.
   */
  pulso: (e: Entrada, acuse: number) => number | null;
  /** Volvió a mirarse la página: si hace rato que no se sabe nada, vuelve a entrar. */
  despertar: () => void;
  cerrar: () => void;
}

/** Si en este tiempo no se pudo hablar directo, se va por el servidor (ms). */
const DIRECTO = 6000;
/** Sin noticias de la pantalla, se da por cortado; al volver a mirar el celular, bastante menos. */
const SILENCIO = 5000;
const SILENCIO_AL_VOLVER = 2000;
/** Ya hablando directo, deja su lugar en el servidor para otro. */
const DEJAR_LUGAR = 2500;
/** Cada cuánto se repite lo que se aprieta, por si se perdió uno. */
const REPETIR = 60;
const REINTENTOS = [500, 1500, 3000, 5000, 8000];

const MOTIVOS = {
  llena: 'Ya son ocho. Si alguien sale, probá de nuevo.',
  otra: 'Este celular entró desde otra pestaña.',
  version: 'La pantalla tiene otra versión del juego. Recarguen las dos.',
  chau: 'Se cerró la sala. Escaneá el QR de nuevo.',
  sinPantallas: 'Ahí no están jugando a los mini juegos.',
  noEsDeMinis: 'Ese código es de otro juego. El del celular está al lado del QR.',
} as const;

export function entrarComoMando(
  servidor: string,
  version: string,
  codigoInicial: string,
  /** Se pide en cada entrada: puede haber cambiado de nombre. */
  quien: () => { id: string; nombre: string; personaje: string; pantalla?: Pantalla },
  oido: OidoDeCelular,
  directo = DIRECTO,
): Celular {
  let codigo = codigoInicial;
  let estado: EstadoDeCelular = 'entrando';
  let huboEntrada = false;
  let intentos = 0;
  /** Cambia en cada intento: lo que llegue de uno anterior no cuenta. */
  let turno = 0;
  let proximo: ReturnType<typeof setTimeout> | undefined;
  let linea: Linea | null = null;
  const mando = mandoSuelto();
  let numero = 0;
  /** Lo que se ve es el joystick entero y no la palanca con dos botones. */
  let conPad = false;
  /** Es una compu: manda un paquete por tick (`pulso`) y no de a ratos. */
  const esPantalla = !!quien().pantalla;
  /** Cada uno con su cuenta: la pantalla los lee por separado. */
  let numeroDePad = 0;

  const cambiar = (nuevo: EstadoDeCelular, motivo?: string) => {
    if (estado === nuevo && !motivo) return;
    estado = nuevo;
    oido.alCambiar(nuevo, motivo);
  };

  const terminar = (motivo?: string) => {
    turno++;
    clearTimeout(proximo);
    clearInterval(repetir);
    linea?.cerrar();
    linea = null;
    cambiar('afuera', motivo);
  };

  const reintentar = () => {
    if (estado === 'afuera') return;
    turno++;
    linea?.cerrar();
    linea = null;
    cambiar(huboEntrada ? 'volviendo' : 'entrando');
    clearTimeout(proximo);
    const espera = REINTENTOS[Math.min(intentos++, REINTENTOS.length - 1)]!;
    proximo = setTimeout(() => void intentar(), espera);
  };

  const alTexto = (crudo: unknown) => {
    const m = leerDePantalla(crudo);
    if (!m) return;
    linea?.oir();
    if (m.t === 'codigo') {
      codigo = m.codigo;
      // Por el servidor, la sala vieja se termina.
      if (linea?.porServidor()) reintentar();
      return;
    }
    if (
      m.t === 'llena' ||
      m.t === 'otra' ||
      m.t === 'version' ||
      m.t === 'sinPantallas' ||
      m.t === 'chau'
    )
      return terminar(MOTIVOS[m.t]);
    if (m.t === 'bienvenida') {
      huboEntrada = true;
      intentos = 0;
      linea?.entro();
      cambiar('adentro');
    }
    if (m.t === 'vista') conPad = !!m.vista.pad;
    oido.alMensaje(m);
  };

  async function intentar(): Promise<void> {
    const mio = ++turno;
    const vale = () => mio === turno;
    try {
      const entrada = await entrarASala(servidor, codigo, {
        alEntrar: () => undefined,
        alMensaje: () => undefined,
        alSalir: () => undefined,
      });
      if ('salir' in entrada) {
        // Era una sala de a dos, de las peleas.
        entrada.salir(true);
        return terminar(MOTIVOS.noEsDeMinis);
      }
      if (entrada.juego !== ETIQUETA) {
        abrirGrupo(servidor, entrada, {
          alEntrar: () => undefined,
          alMensaje: () => undefined,
          alSalir: () => undefined,
        }).salir();
        return terminar(MOTIVOS.noEsDeMinis);
      }
      linea = crearLinea(servidor, entrada, {
        vale,
        hola: () => JSON.stringify({ t: 'hola', version, ...quien() } satisfies DeCelular),
        alTexto: (t) => vale() && alTexto(t),
        alCortarse: () => vale() && reintentar(),
        directo,
      });
      // Se fue mientras se abría.
      if (!vale()) {
        linea.cerrar();
        linea = null;
      }
    } catch (e) {
      if (!vale()) return;
      const texto = e instanceof ErrorDeSala ? e.message : '';
      if (/no existe/.test(texto)) return terminar(huboEntrada ? MOTIVOS.chau : texto);
      // Completa por un momento (entran varios juntos), sin señal o demasiados intentos: se insiste.
      reintentar();
    }
  }

  const mandar = () =>
    linea?.enviarRapido(conPad ? pad.empaquetar(++numeroDePad) : empaquetar(mando, ++numero));
  const pad = new PadEnMano(() => {
    if (estado === 'adentro') mandar();
  });
  const repetir = setInterval(() => {
    if (estado !== 'adentro' || document.hidden) return;
    if (!esPantalla) mandar();
    if (linea!.callada() > SILENCIO) reintentar();
  }, REPETIR);
  void intentar();

  return {
    enviar: (m) => {
      // Las fotos van solo directo a la pantalla: por el servidor de salas no pasan nunca.
      const sale = m.t === 'hallazgo' && linea?.porServidor() ? { ...m, foto: '' } : m;
      linea?.enviar(JSON.stringify(sale));
    },
    mover: (que) => {
      if (que.a && !mando.a) mando.toquesA = (mando.toquesA + 1) & 0xff;
      if (que.b && !mando.b) mando.toquesB = (mando.toquesB + 1) & 0xff;
      Object.assign(mando, que);
      if (estado === 'adentro') mandar();
    },
    pad,
    pulso: (e, acuse) => {
      if (estado !== 'adentro' || !linea) return null;
      if (e.tocoA) mando.toquesA = (mando.toquesA + 1) & 0xff;
      if (e.tocoB) mando.toquesB = (mando.toquesB + 1) & 0xff;
      Object.assign(mando, { x: e.x, y: e.y, a: e.a, b: e.b });
      linea.enviarRapido(empaquetarPulso(mando, ++numero, acuse));
      return numero;
    },
    soltarTodo: () => {
      Object.assign(mando, { x: 0, y: 0, a: false, b: false });
      pad.soltar();
      if (estado === 'adentro') mandar();
    },
    despertar: () => {
      if (estado === 'afuera') return;
      if (estado !== 'adentro') {
        // No esperar lo que faltaba para el próximo intento.
        intentos = 0;
        if (!linea) reintentar();
      } else if (linea!.callada() > SILENCIO_AL_VOLVER) {
        intentos = 0;
        reintentar();
      }
    },
    cerrar: () => {
      linea?.enviar(JSON.stringify({ t: 'chau' } satisfies DeCelular));
      terminar();
    },
  };
}

interface Linea {
  enviar: (texto: string) => void;
  enviarRapido: (datos: Uint8Array<ArrayBuffer>) => void;
  /** La pantalla lo aceptó. */
  entro: () => void;
  oir: () => void;
  /** Hace cuánto que no se sabe nada de la pantalla (ms). */
  callada: () => number;
  porServidor: () => boolean;
  cerrar: () => void;
}

/** Una conexión con la pantalla: directa si se puede y, si no, por el servidor de salas. */
function crearLinea(
  servidor: string,
  entrada: Parameters<typeof abrirGrupo>[1],
  con: {
    vale: () => boolean;
    hola: () => string;
    alTexto: (crudo: unknown) => void;
    alCortarse: () => void;
    directo: number;
  },
): Linea {
  let sala: SalaDeGrupo | null = null;
  let conexion: Conexion | null = null;
  let porServidor = false;
  let oido = performance.now();
  let corte: ReturnType<typeof setTimeout> | undefined;
  const oir = () => {
    oido = performance.now();
  };
  const cartero = crearCartero(servidor, entrada.codigo, entrada.clave, con.alCortarse);

  sala = abrirGrupo(servidor, entrada, {
    alEntrar: () => undefined,
    alMensaje: (datos) => {
      if (!esPorServidor(datos)) return conexion?.atender(datos);
      oir();
      if (datos.que === 'texto') con.alTexto(datos.texto);
    },
    // Cerró la pantalla.
    alSalir: () => con.alCortarse(),
  });

  const irPorServidor = () => {
    if (porServidor || !sala || !con.vale()) return;
    porServidor = true;
    conexion?.cerrar();
    conexion = null;
    sala.mandar({ que: 'texto', texto: con.hola() }, 1);
  };
  const paciencia = setTimeout(irPorServidor, con.directo);

  try {
    conexion = crearConexion(
      {
        codigo: entrada.codigo,
        yo: 2,
        iceServers: entrada.iceServers,
        mandar: (datos) => sala?.mandar(datos, 1),
        salir: () => undefined,
      },
      {
        alCambiar: (estado) => {
          if (porServidor) return;
          if (estado === 'conectada') {
            clearTimeout(paciencia);
            clearTimeout(corte);
            oir();
            // La primera vez; si vuelve de un corte, la pantalla ya lo conoce y lo ignora.
            conexion?.enviar(con.hola());
          } else if (estado === 'cortada') corte = setTimeout(con.alCortarse, 2500);
          else if (estado === 'perdida') con.alCortarse();
        },
        alMensaje: con.alTexto,
        // Solo a las compus se les manda algo por acá.
        alPaquete: (datos) => {
          const texto = deBytes(datos);
          if (texto !== null) con.alTexto(texto);
        },
        // La pantalla contesta los pings aunque no tenga nada para decir.
        alMedir: oir,
      },
    );
  } catch {
    // Un navegador sin WebRTC, como el que abren adentro algunas apps.
    irPorServidor();
  }

  return {
    enviar: (texto) => {
      if (porServidor) sala?.mandar({ que: 'texto', texto }, 1);
      else conexion?.enviar(texto);
    },
    enviarRapido: (datos) => {
      if (porServidor) cartero.enviar(datos);
      else conexion?.enviarRapido(datos);
    },
    entro: () => {
      if (porServidor) return;
      setTimeout(() => {
        // Si entre medio se cortó, ya lo dejó `cerrar`.
        sala?.salir();
        sala = null;
      }, DEJAR_LUGAR);
    },
    oir,
    // Por el servidor no hay pings: si se corta, lo dice el cartero o la propia sala.
    callada: () => (porServidor ? 0 : performance.now() - oido),
    porServidor: () => porServidor,
    cerrar: () => {
      clearTimeout(paciencia);
      clearTimeout(corte);
      cartero.cerrar();
      const [c, s] = [conexion, sala];
      conexion = null;
      sala = null;
      // Un instante, para que salga lo último que se dijo.
      setTimeout(() => {
        c?.cerrar();
        s?.salir();
      }, 150);
    },
  };
}
