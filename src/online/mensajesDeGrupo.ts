/**
 * Lo que se dicen en una sala por equipos, por el canal seguro. Los invitados le cuentan al jefe lo que
 * hacen y él les manda a todos cómo quedó la sala. Lo que llega viene de otra compu: se revisa antes de
 * usarlo.
 */
import { obtenerPersonaje } from '../characters/registro';
import { obtenerEscenario } from '../stages/registro';
import { esEstilo } from '../ui/flujo';
import type { Estilo } from '../ui/flujo';
import { leerOpciones } from '../ui/opciones';
import type { OpcionesDePelea } from '../ui/opciones';
import { MAX_POR_EQUIPO } from './equipos';
import type { Equipos } from './equipos';

/** Después de una pelea: otra igual, cambiar de personaje o volver a armar los equipos. */
export type VotoDeGrupo = 'revancha' | 'personajes' | 'sala';

/** Lo que cada uno está eligiendo en el selector. */
export interface Eleccion {
  readonly lugar: readonly [number, number];
  readonly elegido: string | null;
  readonly girando: boolean;
}

export interface Jugador extends Eleccion {
  /** Número de lugar en la sala; el 1 es el jefe. */
  readonly numero: number;
  readonly nombre: string;
  readonly equipo: 0 | 1;
  readonly voto: VotoDeGrupo | null;
  /** Se le cortó la conexión y está volviendo. */
  readonly cortado: boolean;
}

/** Uno de los que pelean. */
export interface Puesto {
  readonly numero: number;
  readonly nombre: string;
}

export type MensajeDeGrupo =
  // De un invitado al jefe.
  | { t: 'hola'; version: string; nombre: string }
  | { t: 'equipo'; equipo: 0 | 1 }
  | ({ t: 'elijo' } & Eleccion)
  | { t: 'voto'; voto: VotoDeGrupo }
  | { t: 'huella'; n: number; tick: number; valor: number }
  // De cualquiera; el jefe se lo pasa a los demás.
  /** Terminé la entrada de la pelea `n`, o la salteé. */
  | { t: 'listo'; n: number }
  /** Me voy; o, si es del jefe, te saco o cierro la sala. */
  | { t: 'chau'; aviso: string }
  // Del jefe a todos.
  | { t: 'sala'; jugadores: readonly Jugador[] }
  /** Los equipos ya están: a elegir personaje. */
  | { t: 'puestos'; puestos: Equipos<Puesto> }
  | {
      t: 'mapas';
      personajes: Equipos<string>;
      escenario: string;
      estilo: Estilo;
      opciones: OpcionesDePelea;
    }
  | { t: 'mapa'; escenario: string; estilo: Estilo; opciones: OpcionesDePelea }
  /** Del mapa, otra vez a los personajes. */
  | { t: 'personajes' }
  | {
      t: 'pelea';
      n: number;
      personajes: Equipos<string>;
      escenario: string;
      estilo: Estilo;
      opciones: OpcionesDePelea;
    }
  /** Lo que se votó. Con `sala`, se vuelve a los equipos desde donde se esté; `aviso` dice por qué. */
  | { t: 'sigue'; que: VotoDeGrupo; aviso: string }
  /** Alguna compu calculó distinto en ese tick. */
  | { t: 'desfase'; tick: number };

const LARGO_NOMBRE = 12;
/** Un nombre que entre en su lugar y no rompa nada. */
export const limpiarNombre = (x: unknown): string =>
  typeof x === 'string'
    ? x
        .replace(/[\p{C}\s]+/gu, ' ')
        .trim()
        .slice(0, LARGO_NOMBRE)
        .trim()
    : '';

type Crudo = Record<string, unknown>;
const objeto = (x: unknown): x is Crudo => !!x && typeof x === 'object' && !Array.isArray(x);
const entero = (x: unknown, max = Number.MAX_SAFE_INTEGER): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max;
const personaje = (x: unknown): x is string => typeof x === 'string' && !!obtenerPersonaje(x);
const mapa = (x: unknown): x is string => typeof x === 'string' && !!obtenerEscenario(x);
const lado = (x: unknown): x is 0 | 1 => x === 0 || x === 1;
const voto = (x: unknown): x is VotoDeGrupo =>
  x === 'revancha' || x === 'personajes' || x === 'sala';
const texto = (x: unknown): string => (typeof x === 'string' ? x.slice(0, 200) : '');

/** Dos listas de uno a tres, con cada cosa revisada por `uno`. */
function equipos<T>(x: unknown, uno: (y: unknown) => T | null): Equipos<T> | null {
  if (!Array.isArray(x) || x.length !== 2) return null;
  const salida = x.map((l: unknown) =>
    Array.isArray(l) && l.length >= 1 && l.length <= MAX_POR_EQUIPO ? l.map(uno) : [null],
  );
  return salida.flat().includes(null) ? null : (salida as unknown as Equipos<T>);
}
const unPersonaje = (x: unknown) => (personaje(x) ? x : null);
const unPuesto = (x: unknown): Puesto | null =>
  objeto(x) && entero(x.numero, 8) ? { numero: x.numero, nombre: limpiarNombre(x.nombre) } : null;

const eleccion = (m: Crudo): Eleccion | null =>
  Array.isArray(m.lugar) &&
  m.lugar.length === 2 &&
  m.lugar.every((x) => entero(x, 50)) &&
  (m.elegido === null || personaje(m.elegido)) &&
  typeof m.girando === 'boolean'
    ? {
        lugar: [m.lugar[0] as number, m.lugar[1] as number],
        elegido: m.elegido,
        girando: m.girando,
      }
    : null;

function unJugador(x: unknown): Jugador | null {
  if (!objeto(x) || !entero(x.numero, 8) || !lado(x.equipo)) return null;
  const e = eleccion(x);
  return (
    e && {
      ...e,
      numero: x.numero,
      nombre: limpiarNombre(x.nombre),
      equipo: x.equipo,
      voto: voto(x.voto) ? x.voto : null,
      cortado: x.cortado === true,
    }
  );
}

/** `null` si no se entiende o nombra algo que acá no existe. */
export function leerMensajeDeGrupo(crudo: unknown): MensajeDeGrupo | null {
  if (typeof crudo !== 'string' || crudo.length > 8000) return null;
  let m: unknown;
  try {
    m = JSON.parse(crudo);
  } catch {
    return null;
  }
  if (!objeto(m)) return null;
  const opciones = leerOpciones(m.opciones);
  switch (m.t) {
    case 'hola':
      return typeof m.version === 'string'
        ? { t: 'hola', version: m.version, nombre: limpiarNombre(m.nombre) }
        : null;
    case 'equipo':
      return lado(m.equipo) ? { t: 'equipo', equipo: m.equipo } : null;
    case 'elijo': {
      const e = eleccion(m);
      return e && { t: 'elijo', ...e };
    }
    case 'voto':
      return voto(m.voto) ? { t: 'voto', voto: m.voto } : null;
    case 'huella':
      return entero(m.n) && entero(m.tick) && entero(m.valor)
        ? { t: 'huella', n: m.n, tick: m.tick, valor: m.valor }
        : null;
    case 'listo':
      return entero(m.n) ? { t: 'listo', n: m.n } : null;
    case 'chau':
      return { t: 'chau', aviso: texto(m.aviso) };
    case 'sala': {
      if (!Array.isArray(m.jugadores) || m.jugadores.length > 8) return null;
      const jugadores = m.jugadores.map(unJugador);
      return jugadores.includes(null) ? null : { t: 'sala', jugadores: jugadores as Jugador[] };
    }
    case 'puestos': {
      const puestos = equipos(m.puestos, unPuesto);
      return puestos && { t: 'puestos', puestos };
    }
    case 'mapas': {
      const personajes = equipos(m.personajes, unPersonaje);
      return personajes && mapa(m.escenario) && esEstilo(m.estilo) && opciones
        ? { t: 'mapas', personajes, escenario: m.escenario, estilo: m.estilo, opciones }
        : null;
    }
    case 'mapa':
      return mapa(m.escenario) && esEstilo(m.estilo) && opciones
        ? { t: 'mapa', escenario: m.escenario, estilo: m.estilo, opciones }
        : null;
    case 'personajes':
      return { t: 'personajes' };
    case 'pelea': {
      const personajes = equipos(m.personajes, unPersonaje);
      return personajes && entero(m.n) && mapa(m.escenario) && esEstilo(m.estilo) && opciones
        ? { t: 'pelea', n: m.n, personajes, escenario: m.escenario, estilo: m.estilo, opciones }
        : null;
    }
    case 'sigue':
      return voto(m.que) ? { t: 'sigue', que: m.que, aviso: texto(m.aviso) } : null;
    case 'desfase':
      return entero(m.tick) ? { t: 'desfase', tick: m.tick } : null;
    default:
      return null;
  }
}
