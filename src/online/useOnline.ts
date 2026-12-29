/**
 * La sala online: conectarse, elegir juntos, empezar, votar la revancha e irse. J1 (el que creó la
 * sala) manda en lo que es de los dos: cuándo se pasa al mapa, cuál es y cuándo arranca la pelea.
 * La pelea en sí la lleva `ui/usePeleaOnline.ts`.
 */
import { create } from 'zustand';
import type { Accion, EstadoFlujo } from '../ui/flujo';
import { ponerGuardia, useGameStore } from '../ui/store';
import { ladoMio, useSeleccion } from '../ui/useSeleccion';
import { SERVIDOR, VERSION } from './config';
import { crearConexion } from './conexion';
import type { Conexion } from './conexion';
import { leerMensaje } from './mensajes';
import type { Mensaje, Voto } from './mensajes';
import type { Registro } from './registro';
import { codigoDe, crearSala, entrarASala, ErrorDeSala } from './sala';
import type { Entrada, OidoDeSala, Sala } from './sala';
import type { Huella } from './sesion';

export type EstadoOnline =
  | 'libre'
  | 'creando'
  | 'esperando'
  | 'conectando'
  | 'conectado'
  /** Se cortó y se está reconectando. */
  | 'cortado';

interface Online {
  estado: EstadoOnline;
  codigo: string | null;
  /** Ida y vuelta hasta el rival (ms). */
  ping: number | null;
  /** Por qué no se pudo o se terminó. */
  aviso: string | null;
  /** Prueba sin red: el ping que se finge contra la CPU. */
  lag: number | null;
  /** Número de pelea en esta sala. */
  pelea: number;
  /** Hasta qué pelea está listo el rival. */
  rivalListo: number;
  /** La pelea está frenada porque no llega nada del rival. */
  frenada: boolean;
  miVoto: Voto | null;
  suVoto: Voto | null;
  /** Las dos compus calcularon distinto. */
  desfase: Registro | null;
  crear: () => Promise<void>;
  entrar: (codigo: string) => Promise<void>;
  salir: (aviso?: string) => void;
  probarLag: (ping: number) => void;
}

/** Lo que la pelea en curso quiere escuchar. */
export interface OidoDePelea {
  alPaquete: (datos: ArrayBuffer) => void;
  alFin: (desde: number, bits: readonly number[]) => void;
  /** Los botones de los dos, para el registro. */
  botones: () => Registro['botones'];
}

/** Quién atiende si el código era de un grupo; lo pone `useEquipos.ts`. */
let alGrupo: ((entrada: Entrada) => void) | null = null;
export const cuandoSeaDeGrupo = (atender: (entrada: Entrada) => void): void => {
  alGrupo = atender;
};

let sala: Sala | null = null;
let conexion: Conexion | null = null;
let pelea: OidoDePelea | null = null;
let misHuellas = new Map<number, number>();
let susHuellas = new Map<number, number>();

const LIBRE = {
  estado: 'libre',
  codigo: null,
  ping: null,
  pelea: 0,
  rivalListo: 0,
  frenada: false,
  miVoto: null,
  suVoto: null,
  desfase: null,
} as const;

export const useOnline = create<Online>((set, get) => ({
  ...LIBRE,
  aviso: null,
  lag: null,
  crear: async () => {
    if (get().estado !== 'libre') return;
    set({ ...LIBRE, estado: 'creando', aviso: null });
    await abrir(() => crearSala(SERVIDOR, oidoDeSala), 'esperando');
  },
  entrar: async (texto) => {
    if (get().estado !== 'libre') return;
    const codigo = codigoDe(texto);
    if (codigo.length < 5) return set({ aviso: 'El código tiene 5 letras o números.' });
    set({ ...LIBRE, estado: 'conectando', aviso: null });
    await abrir(() => entrarASala(SERVIDOR, codigo, oidoDeSala), 'conectando');
  },
  salir: (aviso) => {
    if (get().estado === 'libre') return;
    if (conexion) enviar({ t: 'chau' });
    sala?.salir(true);
    // Un instante, para que el "chau" llegue antes de colgar.
    if (conexion) setTimeout(conexion.cerrar, 250);
    conexion = null;
    sala = null;
    set({ ...LIBRE, aviso: aviso ?? null });
    const { flujo, aplicar } = useGameStore.getState();
    if (flujo.modo !== 'online') return;
    // Del mapa, `volver` lleva a los personajes: hace falta dos veces para llegar al menú.
    if (flujo.pantalla === 'mapa') aplicar({ tipo: 'volver' });
    aplicar({ tipo: 'volver' });
  },
  probarLag: (ping) => {
    set({ lag: ping });
    useGameStore.getState().aplicar({ tipo: 'jugar' });
  },
}));

const { getState: ahora, setState: poner } = useOnline;

export const enviar = (m: Mensaje): void => conexion?.enviar(JSON.stringify(m));
export const enviarPaquete = (datos: Uint8Array<ArrayBuffer>): void =>
  conexion?.enviarRapido(datos);

async function abrir(pedir: () => Promise<Sala | Entrada>, despues: EstadoOnline): Promise<void> {
  const antes = ahora().estado;
  try {
    const nueva = await pedir();
    if ('lugares' in nueva) {
      // El código era de un grupo: sigue por otro lado.
      if (ahora().estado === antes) poner(LIBRE);
      return alGrupo?.(nueva);
    }
    // Se arrepintió mientras tanto.
    if (ahora().estado !== antes) return nueva.salir(true);
    sala = nueva;
    poner({ estado: despues, codigo: nueva.codigo });
    if (nueva.yo === 2) conectar(nueva);
  } catch (e) {
    if (!(e instanceof ErrorDeSala)) console.error(e);
    if (ahora().estado === antes)
      poner({
        ...LIBRE,
        aviso: e instanceof ErrorDeSala ? e.message : 'Algo falló al abrir la sala.',
      });
  }
}

const oidoDeSala: OidoDeSala = {
  alEntrar: () => {
    if (!sala || conexion) return;
    poner({ estado: 'conectando' });
    conectar(sala);
    conexion!.llamar();
  },
  alMensaje: (datos) => conexion?.atender(datos),
  alSalir: () => ahora().salir('Tu rival se fue.'),
};

function conectar(con: Sala): void {
  let saludo = false;
  conexion = crearConexion(con, {
    alCambiar: (estado) => {
      if (estado === 'perdida')
        ahora().salir(
          saludo
            ? 'Se cortó la conexión con tu rival.'
            : 'No se pudieron conectar: puede que alguna de las dos redes lo bloquee.',
        );
      else if (estado === 'cortada') poner({ estado: 'cortado' });
      else if (estado === 'conectada') {
        if (saludo) return poner({ estado: 'conectado' });
        saludo = true;
        enviar({ t: 'hola', version: VERSION });
      }
    },
    alMensaje: (texto) => {
      const m = leerMensaje(texto);
      if (m) atender(m);
    },
    alPaquete: (datos) => pelea?.alPaquete(datos),
    alMedir: (ping) => {
      const antes = ahora().ping;
      // Promediado, para que el número no baile.
      poner({ ping: Math.round(antes === null ? ping : antes * 0.7 + ping * 0.3) });
    },
  });
}

function atender(m: Mensaje): void {
  const { flujo, aplicar } = useGameStore.getState();
  const soyUno = sala?.yo === 1;
  switch (m.t) {
    case 'hola':
      if (m.version !== VERSION)
        return ahora().salir('Tienen versiones distintas del juego: recarguen la página los dos.');
      poner({ estado: 'conectado' });
      return aplicar({ tipo: 'online', yo: sala!.yo });
    case 'chau':
      return ahora().salir('Tu rival se fue.');
    case 'lado':
      if (flujo.pantalla === 'seleccion') useSeleccion.getState().recibir(ladoMio() ? 0 : 1, m);
      return;
    // Lo que decide J1.
    case 'mapas':
      if (soyUno) return;
      aplicar({ tipo: 'escenario', id: m.escenario });
      aplicar({ tipo: 'estilo', valor: m.estilo });
      aplicar({ tipo: 'opciones', valor: m.opciones });
      return aplicar({ tipo: 'verMapas', p1: m.p1, p2: m.p2 });
    case 'mapa':
      if (soyUno) return;
      aplicar({ tipo: 'escenario', id: m.escenario });
      aplicar({ tipo: 'estilo', valor: m.estilo });
      return aplicar({ tipo: 'opciones', valor: m.opciones });
    case 'personajes':
      if (!soyUno && flujo.pantalla === 'mapa') aplicar({ tipo: 'volver' });
      return;
    case 'pelea':
      if (soyUno || !flujo.p1 || !flujo.p2) return;
      empezarPelea(m.n);
      aplicar({ tipo: 'escenario', id: m.escenario });
      aplicar({ tipo: 'estilo', valor: m.estilo });
      aplicar({ tipo: 'opciones', valor: m.opciones });
      return aplicar({ tipo: 'elegir', p1: flujo.p1, p2: flujo.p2 });
    case 'listo':
      poner({ rivalListo: Math.max(ahora().rivalListo, m.n) });
      // Con que uno saltee la entrada, se saltea para los dos.
      return aplicar({ tipo: 'introTerminada' });
    case 'fin':
      if (m.n === ahora().pelea) pelea?.alFin(m.desde, m.bits);
      return;
    case 'huella':
      if (m.n !== ahora().pelea) return;
      susHuellas.set(m.tick, m.valor);
      return comparar(m.tick);
    case 'voto':
      poner({ suVoto: m.voto });
      return contarVotos();
  }
}

function empezarPelea(n: number): void {
  misHuellas = new Map();
  susHuellas = new Map();
  poner({ pelea: n, frenada: false, miVoto: null, suVoto: null, desfase: null });
}

/** Lo votado no se cambia: así los dos llegan siempre a la misma cuenta. */
function votar(voto: Voto): void {
  if (ahora().miVoto) return;
  poner({ miVoto: voto });
  enviar({ t: 'voto', voto });
  contarVotos();
}

/** Si alguno quiere cambiar de personaje, vuelven los dos al selector. */
function contarVotos(): void {
  const { miVoto, suVoto, pelea: n } = ahora();
  if (!miVoto || !suVoto) return;
  empezarPelea(miVoto === suVoto && miVoto === 'revancha' ? n + 1 : n);
  useGameStore
    .getState()
    .aplicar({ tipo: miVoto === suVoto && miVoto === 'revancha' ? 'revancha' : 'elegirPersonaje' });
}

export function escucharPelea(oido: OidoDePelea): () => void {
  pelea = oido;
  return () => {
    if (pelea === oido) pelea = null;
  };
}

export function anotarHuellas(huellas: readonly Huella[]): void {
  const n = ahora().pelea;
  for (const { tick, valor } of huellas) {
    misHuellas.set(tick, valor);
    enviar({ t: 'huella', n, tick, valor });
    comparar(tick);
  }
}

function comparar(tick: number): void {
  const mia = misHuellas.get(tick);
  const suya = susHuellas.get(tick);
  if (mia === undefined || suya === undefined) return;
  misHuellas.delete(tick);
  susHuellas.delete(tick);
  const { p1, p2, escenario, estilo, opciones, yo } = useGameStore.getState().flujo;
  if (mia === suya || ahora().desfase || !p1 || !p2) return;
  poner({
    desfase: {
      version: VERSION,
      p1,
      p2,
      escenario,
      estilo,
      opciones,
      yo,
      botones: pelea?.botones() ?? [[], []],
      desfase: { tick, mia, suya },
    },
  });
}

/** Lo que online no puede decidir uno solo se le avisa al otro, o se espera a que lo haga él. */
function guardia(accion: Accion, flujo: EstadoFlujo): boolean {
  if (flujo.modo !== 'online') return true;
  const soyUno = flujo.yo === 1;
  switch (accion.tipo) {
    case 'verMapas':
      if (soyUno && flujo.pantalla === 'seleccion')
        enviar({
          t: 'mapas',
          p1: accion.p1,
          p2: accion.p2,
          escenario: flujo.escenario,
          estilo: flujo.estilo,
          opciones: flujo.opciones,
        });
      return soyUno;
    case 'escenario':
      if (soyUno && flujo.pantalla === 'mapa' && accion.id !== flujo.escenario)
        enviar({ t: 'mapa', escenario: accion.id, estilo: flujo.estilo, opciones: flujo.opciones });
      return soyUno;
    case 'estilo':
      if (soyUno && flujo.pantalla === 'mapa' && accion.valor !== flujo.estilo)
        enviar({
          t: 'mapa',
          escenario: flujo.escenario,
          estilo: accion.valor,
          opciones: flujo.opciones,
        });
      return soyUno;
    case 'opciones':
      if (soyUno && flujo.pantalla === 'mapa')
        enviar({
          t: 'mapa',
          escenario: flujo.escenario,
          estilo: flujo.estilo,
          opciones: accion.valor,
        });
      return soyUno;
    case 'elegir':
      if (soyUno && flujo.pantalla === 'mapa') {
        empezarPelea(ahora().pelea + 1);
        const { escenario, estilo, opciones } = flujo;
        enviar({ t: 'pelea', n: ahora().pelea, escenario, estilo, opciones });
      }
      return soyUno;
    case 'volver':
      if (soyUno && flujo.pantalla === 'mapa') {
        enviar({ t: 'personajes' });
        return true;
      }
      ahora().salir();
      return false;
    case 'revancha':
    case 'elegirPersonaje':
      if (flujo.escenaTerminada) votar(accion.tipo === 'revancha' ? 'revancha' : 'personajes');
      return false;
    default:
      return true;
  }
}
ponerGuardia(guardia);

// Mi lado del selector se lo muestro al rival.
useSeleccion.subscribe(({ s }, { s: antes }) => {
  const { flujo } = useGameStore.getState();
  if (flujo.modo !== 'online' || flujo.pantalla !== 'seleccion') return;
  const yo = ladoMio();
  if (
    s.cursor[yo] !== antes.cursor[yo] ||
    s.elegido[yo] !== antes.elegido[yo] ||
    s.girando[yo] !== antes.girando[yo]
  )
    enviar({ t: 'lado', lugar: s.cursor[yo], elegido: s.elegido[yo], girando: s.girando[yo] });
});

// La prueba de lag dura hasta que se vuelve al menú, y los avisos, hasta que se sale de él.
useGameStore.subscribe(({ flujo }) => {
  const { lag, aviso } = ahora();
  if (flujo.pantalla === 'menu') {
    if (lag !== null) poner({ lag: null });
  } else if (aviso) poner({ aviso: null });
});

if (typeof window !== 'undefined') window.addEventListener('pagehide', () => ahora().salir());
