/**
 * Del lado de la pantalla: la sala que muestra el QR y los celulares que entran.
 *
 * Usa el servidor de salas de siempre, solo para encontrarse. Cuando un celular ya habla directo con la
 * pantalla, deja su lugar en el servidor: así entran ocho celulares en un grupo de ocho aunque la pantalla
 * ocupe uno. Por eso el que se corta no "se reconecta": vuelve a entrar, y se lo reconoce por su `id`.
 */
import { crearConexion } from '../../online/conexion';
import type { Conexion } from '../../online/conexion';
import { abrirGrupo, crearGrupo } from '../../online/sala';
import type { SalaDeGrupo } from '../../online/sala';
import { LectorDeMando, QUIETO } from '../mando';
import type { Entrada } from '../mando';
import { LectorDePad, PAD_SUELTO } from '../pad';
import type { PadLeido } from '../pad';
import { aBytes, leerPulso } from '../online/mensajes';
import type { PantallaLejana } from '../online/emisor';
import { ETIQUETA, leerDeCelular } from './mensajes';
import type { DeCelular, DePantalla, Pantalla } from './mensajes';
import { crearCarteroRapido, esPorServidor } from './porServidor';

/** Lugares que se le piden al servidor, contando la pantalla. */
const LUGARES = 8;
/** Sin noticias en este tiempo, se le sueltan los botones y figura desconectado (ms). */
const CALLADO = { directo: 1500, porServidor: 4000 };
/** Si el celular no dejó su lugar en el servidor, lo libera la pantalla. */
const LIBERAR = 8000;

/** Quién dice ser el que entra. */
export interface PerfilDeMesa {
  nombre: string;
  personaje: string;
  /** Es otra compu, que además muestra el juego. */
  pantalla?: Pantalla | undefined;
}
export interface OidoDeMesa {
  /** Entró, o volvió, y se presentó. `false`: no hay lugar. */
  alEntrar: (id: string, perfil: PerfilDeMesa) => boolean;
  /** Les puede mandar el juego a otras compus. Si no, solo entran celulares. */
  readonly conPantallas?: boolean;
  alMensaje: (id: string, m: DeCelular) => void;
  /** Se cortó o volvió. */
  alCambiar: (id: string, conectado: boolean) => void;
}

export interface Mesa {
  readonly codigo: string;
  enviar: (id: string, m: DePantalla) => void;
  /** Las otras compus que están mostrando el juego. */
  pantallas: () => readonly PantallaLejana[];
  /** Lo que se manda muchas veces por segundo y puede no llegar. `false`, no salió. */
  enviarRapido: (id: string, m: DePantalla) => boolean;
  /** Le corta a uno. */
  echar: (id: string) => void;
  /** Lo que aprieta en este tick; si está desconectado, nada. */
  leer: (id: string) => Entrada;
  /** Lo mismo, si lo que muestra el celular es el joystick entero. */
  leerPad: (id: string) => PadLeido;
  /** Cuándo fue la última vez que tocó algo del joystick entero (`performance.now`). */
  padUsado: (id: string) => number;
  /** Olvida lo que apretaron antes de empezar. */
  olvidarToques: () => void;
  /** Una sala nueva, con otro código, sin perder a los que ya están. */
  renovar: () => Promise<void>;
  cerrar: () => void;
}

/** Un celular: una conexión en curso, tenga o no un lugar en el servidor. */
interface Linea {
  sala: SalaDeGrupo;
  /** `null`: ya lo dejó, y puede ser de otro. */
  lugar: number | null;
  conexion: Conexion;
  porServidor: boolean;
  id: string | null;
  mando: LectorDeMando;
  pad: LectorDePad;
  oido: number;
  conectada: boolean;
  pantalla: Pantalla | undefined;
  /** Si es una compu, el último cuadro que le llegó. */
  acuse: number;
  /** Por el servidor de salas, lo rápido. */
  cartero: (para: number, texto: string) => boolean;
}

export async function abrirMesa(
  servidor: string,
  version: string,
  oido: OidoDeMesa,
): Promise<Mesa> {
  const lineas = new Set<Linea>();
  const porId = new Map<string, Linea>();
  /** Uno por sala: cada una tiene su clave. */
  const carteros = new Map<string, ReturnType<typeof crearCarteroRapido>>();
  let cerrada = false;
  let sala = await nuevaSala();

  async function nuevaSala(): Promise<SalaDeGrupo> {
    const entrada = await crearGrupo(servidor, LUGARES, ETIQUETA);
    carteros.set(entrada.codigo, crearCarteroRapido(servidor, entrada.codigo, entrada.clave));
    const nueva: SalaDeGrupo = abrirGrupo(servidor, entrada, {
      alEntrar: (lugar) => {
        // Si ese lugar era de uno que se cayó antes de presentarse, ese ya no vuelve.
        const vieja = enLugar(nueva, lugar);
        if (vieja) soltar(vieja, false);
        atender(nueva, lugar);
      },
      alMensaje: (datos, de) => {
        const l = enLugar(nueva, de);
        if (!l) return;
        if (!esPorServidor(datos)) return l.conexion.atender(datos);
        if (!l.porServidor) {
          l.porServidor = true;
          l.conexion.cerrar();
        }
        if (datos.que === 'texto') alTexto(l, datos.texto);
        else alPaquete(l, Uint8Array.from(datos.bytes).buffer);
      },
      alSalir: (lugar) => {
        const l = lugar === undefined ? undefined : enLugar(nueva, lugar);
        if (!l) return;
        l.lugar = null;
        // El que ya habla directo solo dejó su lugar; el otro se fue.
        if (l.porServidor || l.id === null) soltar(l, false);
      },
    });
    return nueva;
  }

  const enLugar = (de: SalaDeGrupo, lugar: number): Linea | undefined =>
    [...lineas].find((l) => l.sala === de && l.lugar === lugar);

  function atender(de: SalaDeGrupo, lugar: number): void {
    const conexion = crearConexion(
      {
        codigo: de.codigo,
        yo: 1,
        iceServers: de.iceServers,
        // Sin lugar no se le puede avisar nada: ese número ya puede ser de otro.
        mandar: (datos) => {
          if (linea.lugar !== null) de.mandar(datos, linea.lugar);
        },
        salir: () => undefined,
      },
      {
        alCambiar: (estado) => {
          if (linea.porServidor || !lineas.has(linea)) return;
          if (estado === 'perdida') soltar(linea, true);
          else if (estado === 'cortada') marcar(linea, false);
          else if (estado === 'conectada' && linea.id) marcar(linea, true);
        },
        alMensaje: (crudo) => alTexto(linea, crudo),
        alPaquete: (datos) => alPaquete(linea, datos),
        alMedir: () => undefined,
      },
    );
    const linea: Linea = {
      sala: de,
      lugar,
      conexion,
      porServidor: false,
      id: null,
      mando: new LectorDeMando(),
      pad: new LectorDePad(),
      oido: performance.now(),
      conectada: false,
      pantalla: undefined,
      acuse: 0,
      cartero: carteros.get(de.codigo)!,
    };
    lineas.add(linea);
    conexion.llamar();
  }

  function marcar(l: Linea, conectada: boolean): void {
    if (l.conectada === conectada) return;
    l.conectada = conectada;
    if (!conectada) {
      l.mando.soltar();
      l.pad.soltar();
    }
    if (l.id && porId.get(l.id) === l) oido.alCambiar(l.id, conectada);
  }

  function decir(l: Linea, m: DePantalla): void {
    const texto = JSON.stringify(m);
    if (!l.porServidor) l.conexion.enviar(texto);
    else if (l.lugar !== null) l.sala.mandar({ que: 'texto', texto }, l.lugar);
  }

  function alTexto(l: Linea, crudo: unknown): void {
    if (!lineas.has(l)) return;
    const m = leerDeCelular(crudo);
    if (!m) return;
    l.oido = performance.now();
    if (m.t === 'hola') return presentar(l, m);
    if (l.id === null || porId.get(l.id) !== l) return;
    oido.alMensaje(l.id, m);
    if (m.t === 'chau') soltar(l, true);
  }

  function presentar(l: Linea, m: Extract<DeCelular, { t: 'hola' }>): void {
    if (l.id !== null) return;
    if (m.version !== version) return despedir(l, { t: 'version' });
    if (m.pantalla && !oido.conPantallas) return despedir(l, { t: 'sinPantallas' });
    const anterior = porId.get(m.id);
    if (!oido.alEntrar(m.id, m)) return despedir(l, { t: 'llena' });
    l.id = m.id;
    l.pantalla = m.pantalla;
    porId.set(m.id, l);
    if (anterior) despedir(anterior, { t: 'otra' });
    marcar(l, true);
    // Hablando directo, el lugar no hace falta. El celular lo deja solo; esto es por si no llegó a avisar.
    if (!l.porServidor)
      setTimeout(() => {
        if (l.lugar === null) return;
        l.sala.echar(l.lugar);
        l.lugar = null;
      }, LIBERAR);
  }

  function alPaquete(l: Linea, datos: ArrayBuffer): void {
    if (l.id === null) return;
    const pulso = l.pantalla && leerPulso(datos);
    if (pulso) l.acuse = Math.max(l.acuse, pulso.acuse);
    // El de una compu, aunque llegue tarde, dice que sigue ahí.
    if (pulso) l.mando.recibir(pulso.mando);
    else if (!l.mando.recibir(datos) && !l.pad.recibir(datos)) return;
    l.oido = performance.now();
    marcar(l, true);
  }

  /** Le dice por qué y cuelga, con tiempo para que le llegue. */
  function despedir(l: Linea, m: DePantalla): void {
    decir(l, m);
    if (l.id && porId.get(l.id) === l) porId.delete(l.id);
    lineas.delete(l);
    setTimeout(() => dejar(l), 600);
  }

  /** Se terminó esta conexión. Si es la de alguien que juega, queda anotado como desconectado. */
  function soltar(l: Linea, avisar: boolean): void {
    if (!lineas.delete(l)) return;
    marcar(l, false);
    if (l.id && porId.get(l.id) === l) porId.delete(l.id);
    dejar(l, avisar);
  }

  function dejar(l: Linea, liberar = true): void {
    l.conexion.cerrar();
    if (liberar && l.lugar !== null) l.sala.echar(l.lugar);
    l.lugar = null;
  }

  // Un celular con la pantalla apagada deja de mandar mucho antes de que se note que se cortó.
  const guardia = setInterval(() => {
    const ahora = performance.now();
    for (const l of lineas) {
      const limite = l.porServidor ? CALLADO.porServidor : CALLADO.directo;
      if (l.conectada && ahora - l.oido > limite) marcar(l, false);
    }
  }, 250);

  const cerrar = () => {
    if (cerrada) return;
    cerrada = true;
    clearInterval(guardia);
    window.removeEventListener('pagehide', cerrar);
    for (const l of lineas) decir(l, { t: 'chau' });
    const quedaban = [...lineas];
    lineas.clear();
    porId.clear();
    // La sala entera se cierra de una: no hace falta liberar de a uno.
    setTimeout(() => quedaban.forEach((l) => l.conexion.cerrar()), 250);
    sala.salir();
  };
  window.addEventListener('pagehide', cerrar);

  return {
    get codigo() {
      return sala.codigo;
    },
    enviar: (id, m) => {
      const l = porId.get(id);
      if (l) decir(l, m);
    },
    enviarRapido: (id, m) => {
      const l = porId.get(id);
      if (!l) return false;
      const texto = JSON.stringify(m);
      if (l.porServidor) return l.lugar !== null && l.cartero(l.lugar, texto);
      l.conexion.enviarRapido(aBytes(texto));
      return true;
    },
    pantallas: () =>
      [...porId.values()].flatMap((l) =>
        l.pantalla
          ? [
              {
                id: l.id!,
                acuse: l.acuse,
                aplicado: l.mando.ultimo,
                directa: !l.porServidor,
                conectada: l.conectada,
              },
            ]
          : [],
      ),
    echar: (id) => {
      const l = porId.get(id);
      if (!l) return;
      marcar(l, false);
      despedir(l, { t: 'chau' });
    },
    leer: (id) => {
      const l = porId.get(id);
      return l?.conectada ? l.mando.leer() : QUIETO;
    },
    leerPad: (id) => {
      const l = porId.get(id);
      return l?.conectada ? l.pad.leer() : PAD_SUELTO;
    },
    padUsado: (id) => porId.get(id)?.pad.usado ?? -Infinity,
    olvidarToques: () =>
      porId.forEach((l) => {
        l.mando.olvidarToques();
        l.pad.olvidarToques();
      }),
    renovar: async () => {
      const vieja = sala;
      const nueva = await nuevaSala();
      if (cerrada) return nueva.salir();
      sala = nueva;
      for (const l of [...lineas]) {
        decir(l, { t: 'codigo', codigo: nueva.codigo });
        // El que habla directo sigue igual; los demás vuelven a entrar con el código nuevo.
        if (l.id && !l.porServidor) l.lugar = null;
      }
      setTimeout(() => vieja.salir(), 1500);
    },
    cerrar,
  };
}
