/**
 * Los celulares como joysticks en las peleas, el todos contra todos, las carreras y los tanques. Cada uno
 * aparece como un joystick más en `mandosConectados`, y a los juegos no les hace falta saber que es un celular.
 */
import { create } from 'zustand';
import { useJuego } from '../juegos/estado';
import { jugadorDe, useLocal } from '../local/estado';
import { heredarMesa, tomarMesa } from '../minis/conexion/compartida';
import type { Mesa, OidoDeMesa } from '../minis/conexion/mesa';
import { MAX_JUGADORES } from '../minis/conexion/mensajes';
import type { Vista } from '../minis/conexion/mensajes';
import { SERVIDOR, VERSION } from '../online/config';
import { ErrorDeSala } from '../online/sala';
import { jugadorDeMando } from '../ui/controles';
import { sumarMandos } from '../ui/mandos';
import type { EstadoMando } from '../ui/mandos';
import { useGameStore } from '../ui/store';
import { avisarDeMando, useMandos } from '../ui/useMandos';
import { DETALLE, PADS, momentoDe, nombresDePad } from './pads';
import type { Momento, Situacion } from './pads';

export interface Celular {
  id: string;
  /** El que se puso, o «Celular 2». */
  nombre: string;
  color: string;
  conectado: boolean;
}

interface EstadoDeCelulares {
  /** La sala de los celulares: cerrada hasta que alguien pide conectar uno. */
  sala: 'cerrada' | 'abriendo' | 'abierta';
  codigo: string;
  error: string | null;
  lista: readonly Celular[];
  /** Se ve la hoja con el QR. */
  panel: boolean;
  abrirPanel: () => void;
  cerrarPanel: () => void;
  /** Abre la sala; si falló, prueba de nuevo. */
  abrir: () => Promise<void>;
  renovar: () => Promise<void>;
}

const COLORES = [
  '#ff7b39',
  '#4c9bff',
  '#46d369',
  '#ffd23f',
  '#b678ff',
  '#ff4d4d',
  '#2fe0e0',
  '#ff7ac8',
];
/** El que se cortó conserva su lugar este tiempo: si no, al volver J1 podría pasar a ser J2 (ms). */
const ESPERA = 45_000;
/** Si se corta uno que se usó hace menos que esto, se pausa (ms). */
const EN_USO = 20_000;

let mesa: Mesa | null = null;
/** Cambia al abrir y al cerrar: la que llega tarde no se usa. */
let apertura = 0;
const relojes = new Map<string, ReturnType<typeof setTimeout>>();
/** Lo último que se le mandó a cada uno, para no repetir. */
const enviadas = new Map<string, string>();

export const useCelulares = create<EstadoDeCelulares>((set, get) => ({
  sala: 'cerrada',
  codigo: '',
  error: null,
  lista: [],
  panel: false,
  abrirPanel: () => {
    set({ panel: true });
    if (get().sala === 'cerrada') void get().abrir();
  },
  cerrarPanel: () => {
    set({ panel: false });
    // Nadie entró: la sala no queda ocupando lugar en el servidor.
    if (get().lista.length === 0) cerrar();
  },
  abrir: async () => {
    const mia = ++apertura;
    set({ sala: 'abriendo', error: null });
    try {
      const nueva = await tomarMesa(SERVIDOR, VERSION, oido);
      if (mia !== apertura) return nueva.cerrar();
      mesa = nueva;
      set({ sala: 'abierta', codigo: nueva.codigo });
    } catch (e) {
      if (mia !== apertura) return;
      const error = e instanceof ErrorDeSala ? e.message : 'No se pudo abrir la sala.';
      set({ sala: 'cerrada', error });
    }
  },
  renovar: async () => {
    try {
      await mesa?.renovar();
      if (mesa) set({ codigo: mesa.codigo, error: null });
    } catch (e) {
      set({ error: e instanceof ErrorDeSala ? e.message : 'No se pudo cambiar el código.' });
    }
  },
}));

function olvidar(): void {
  apertura++;
  mesa = null;
  enviadas.clear();
  for (const r of relojes.values()) clearTimeout(r);
  relojes.clear();
  useCelulares.setState({ sala: 'cerrada', codigo: '', error: null, lista: [] });
}
function cerrar(): void {
  mesa?.cerrar();
  olvidar();
}

const lista = () => useCelulares.getState().lista;
const sacar = (id: string): void => {
  useCelulares.setState({ lista: lista().filter((c) => c.id !== id) });
  enviadas.delete(id);
  // Se fue el último y nadie está mirando el QR.
  if (lista().length === 0 && !useCelulares.getState().panel) cerrar();
};

/** Lo saca si no vuelve. En plena partida no: que se vaya un joystick la pausa. */
function esperar(id: string, ms: number): void {
  clearTimeout(relojes.get(id));
  relojes.set(
    id,
    setTimeout(() => (jugando() ? esperar(id, 5000) : sacar(id)), ms),
  );
}

function anotar(id: string, nombre: string, conectado: boolean): boolean {
  let quedan = lista();
  const ya = quedan.find((c) => c.id === id);
  // Lleno, el lugar de uno que se cortó se puede usar.
  if (!ya && quedan.length >= MAX_JUGADORES) {
    const caido = quedan.find((c) => !c.conectado);
    if (!caido) return false;
    quedan = quedan.filter((c) => c !== caido);
  }
  const libre = (n: number) => !quedan.some((c) => c.nombre === `Celular ${n}`);
  const numero = [1, 2, 3, 4, 5, 6, 7, 8].find(libre) ?? 8;
  const nuevo: Celular = ya ?? {
    id,
    nombre: nombre || `Celular ${numero}`,
    color: COLORES.find((c) => !quedan.some((x) => x.color === c))!,
    conectado,
  };
  useCelulares.setState({ lista: ya ? quedan : [...quedan, nuevo] });
  return true;
}

const oido: OidoDeMesa = {
  alEntrar: (id, { nombre }) => {
    if (!anotar(id, nombre, false)) return false;
    // La mesa todavía no sabe quién es: se le habla recién cuando termina de anotarlo.
    queueMicrotask(() => {
      enviadas.delete(id);
      mesa?.enviar(id, { t: 'bienvenida', personajes: [] });
      mandarVistas();
    });
    return true;
  },
  // De acá solo importa que se fue: lo demás son botones, y van por otro lado.
  alMensaje: (id, m) => {
    if (m.t === 'chau') sacar(id);
  },
  alCambiar: (id, conectado) => {
    const c = lista().find((x) => x.id === id);
    if (!c) return;
    useCelulares.setState({
      lista: lista().map((x) => (x.id === id ? { ...x, conectado } : x)),
    });
    clearTimeout(relojes.get(id));
    if (conectado) {
      avisarDeMando(`${c.nombre}: joystick conectado`);
      return mandarVistas();
    }
    enviadas.delete(id);
    esperar(id, ESPERA);
    avisarDeMando(`Se cortó ${c.nombre}`);
    if (performance.now() - (mesa?.padUsado(id) ?? -Infinity) < EN_USO) pausar();
  },
};

/** Al terminar los mini juegos, sus celulares pasan a ser joysticks. Devuelve cómo dejar de recibirlos. */
export const recibirDeMinis = (): (() => void) =>
  heredarMesa({
    oido,
    alPrestar: olvidar,
    alRecibir: (nueva) => {
      apertura++;
      mesa = nueva;
      useCelulares.setState({ sala: 'abierta', codigo: nueva.codigo, error: null, lista: [] });
    },
  });

let ultimaPausa = -Infinity;
/** Se quedó sin joystick en plena partida. */
function pausar(): void {
  // Si se cortan dos juntos, el segundo no tiene que sacar la pausa.
  if (performance.now() - ultimaPausa < 1000) return;
  ultimaPausa = performance.now();
  const { enCurso, actual } = useJuego.getState();
  const { flujo, pausado, alternarPausa } = useGameStore.getState();
  if (enCurso) enCurso.pausar();
  else if (actual === 'peleas' && flujo.pantalla === 'pelea' && !pausado) alternarPausa();
}

const jugando = (): boolean => {
  const { enCurso } = useJuego.getState();
  const { flujo, pausado } = useGameStore.getState();
  return enCurso !== null || (flujo.pantalla === 'pelea' && !pausado);
};

// ---------- Como joysticks ----------

const situacion = (): Situacion => {
  const { actual, enCurso } = useJuego.getState();
  const { flujo, pausado } = useGameStore.getState();
  const { panel } = useCelulares.getState();
  const { probando } = useMandos.getState();
  return { actual, enCurso: enCurso !== null, flujo, pausado, panel, probando };
};

const claveDeCelular = (id: string): string => `celular:${id}`;

/** El que se cortó sigue en su lugar, con todo suelto. */
export function mandosDeCelulares(): EstadoMando[] {
  if (!mesa || lista().length === 0) return [];
  const nombres = nombresDePad(situacion());
  return lista().map((c) => ({
    ...mesa!.leerPad(c.id),
    id: c.nombre,
    mapping: 'standard',
    celular: nombres,
    clave: claveDeCelular(c.id),
    cortado: !c.conectado,
  }));
}
sumarMandos(mandosDeCelulares);

// ---------- Lo que muestra cada celular ----------

/** A quién maneja, según el juego y el orden en que entraron. */
function tituloDe(
  i: number,
  s: Situacion,
  momento: Momento,
  { id, nombre }: Pick<Celular, 'id' | 'nombre'>,
): string {
  if (s.actual !== null && s.actual !== 'peleas') {
    // Con la pantalla dividida, cada uno tiene su parte (`src/local`).
    const jugador = jugadorDe(claveDeCelular(id));
    return jugador === null ? nombre : `Sos J${jugador + 1}`;
  }
  if (s.flujo.modo !== 'dos' || s.flujo.pantalla === 'menu') return nombre;
  const { lista: todos, cambiado } = useMandos.getState();
  const enchufados = todos.filter((m) => !m.celular).length;
  const jugador = jugadorDeMando('dos', enchufados + i, cambiado);
  if (jugador === null) return momento === 'menu' ? nombre : 'Esta es de a dos';
  return `Sos J${jugador + 1}`;
}

/** Lo que el celular solo muestra en los mini juegos. */
const SIN_MINIS = {
  mando: null,
  extra: null,
  sensor: null,
  acciones: [],
  emotes: [],
  aire: null,
  paseo: null,
  elegir: false,
};

let momentoAntes: Momento | null = null;

export function mandarVistas(): void {
  if (!mesa) return;
  const s = situacion();
  const momento = momentoDe(s);
  if (momento !== momentoAntes) {
    // El toque que empezó la pelea no tiene que salir como golpe.
    mesa.olvidarToques();
    momentoAntes = momento;
  }
  lista().forEach((c, i) => {
    if (!c.conectado) return;
    const vista: Vista = {
      titulo: tituloDe(i, s, momento, c),
      detalle: DETALLE[momento] ?? '',
      nombre: c.nombre,
      personaje: '',
      color: c.color,
      ...SIN_MINIS,
      pad: PADS[momento],
    };
    const texto = `${vista.titulo} ${momento} ${c.color}`;
    if (enviadas.get(c.id) === texto) return;
    enviadas.set(c.id, texto);
    mesa!.enviar(c.id, { t: 'vista', vista });
  });
}

// Cualquiera de estos puede cambiar lo que hay que mostrar; sin celulares no cuesta nada.
useJuego.subscribe(mandarVistas);
useCelulares.subscribe(mandarVistas);
useMandos.subscribe(mandarVistas);
useLocal.subscribe(mandarVistas);
useGameStore.subscribe((s, previo) => {
  if (s.flujo !== previo.flujo || s.pausado !== previo.pausado) mandarVistas();
});
