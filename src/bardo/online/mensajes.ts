/**
 * Lo que se dicen por el canal seguro (llega todo y en orden) el que creó la sala, que es el **jefe**, y
 * los demás. Los botones van aparte. Lo que llega viene de otra compu: se revisa.
 */
import { obtenerPersonaje } from '../../characters/registro';
import { limpiarNombre } from '../../online/mensajesDeGrupo';
import { obtenerEscenario } from '../../stages/registro';
import { TIEMPOS } from '../estado';
import { MAX_PELEADORES } from '../motor/constantes';

/** Los que entran en una sala: es lo que aguanta el servidor. */
export const MAX_PERSONAS = MAX_PELEADORES;

export interface Persona {
  /** Su lugar en la sala; el 1 es el jefe. */
  readonly lugar: number;
  readonly nombre: string;
  readonly personaje: string;
}
export interface Puesto {
  readonly id: string;
  readonly nombre: string;
  /** Quién lo maneja; `null`, la CPU. */
  readonly lugar: number | null;
}

export type Mensaje =
  | { t: 'hola'; version: string; nombre: string; personaje: string }
  /** Quiero este personaje. El jefe dice que sí mandando la sala. */
  | { t: 'elijo'; personaje: string }
  /** Del jefe: cómo está la sala. `hasta` es con cuántos se completa con la CPU; 0, sin CPU. */
  | {
      t: 'sala';
      escenario: string;
      hasta: number;
      /** Cuánto dura como mucho (s); 0, sin límite. */
      tiempo: number;
      peleando: boolean;
      gente: readonly Persona[];
    }
  /** Del jefe: empieza la pelea número `n`. */
  | {
      t: 'arranca';
      n: number;
      escenario: string;
      tiempo: number;
      semilla: number;
      puestos: readonly Puesto[];
    }
  /** Ya tengo la escena armada. */
  | { t: 'listo'; n: number }
  | { t: 'huella'; n: number; tick: number; valor: number }
  /** Del jefe: la pelea entera, para el que se desfasó. */
  | { t: 'estado'; n: number; texto: string };

const entero = (x: unknown, max = Number.MAX_SAFE_INTEGER): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max;
const personaje = (x: unknown): x is string =>
  typeof x === 'string' && obtenerPersonaje(x)?.jugable !== false && !!obtenerPersonaje(x);
const escenario = (x: unknown): x is string => typeof x === 'string' && !!obtenerEscenario(x);
const tiempo = (x: unknown): x is number => (TIEMPOS as readonly unknown[]).includes(x);
const lugar = (x: unknown): x is number => entero(x, MAX_PERSONAS) && x > 0;
const distintos = (lista: readonly unknown[]) => new Set(lista).size === lista.length;
const lista = (x: unknown) => (Array.isArray(x) ? x : []) as Record<string, unknown>[];

const LARGO = 4000;
const LARGO_ESTADO = 200_000;

/** `null` si no se entiende o nombra algo que acá no existe. */
export function leerMensaje(texto: unknown): Mensaje | null {
  if (typeof texto !== 'string' || texto.length > LARGO_ESTADO) return null;
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(texto) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!m || typeof m !== 'object') return null;
  if (texto.length > LARGO && m.t !== 'estado') return null;
  switch (m.t) {
    case 'hola':
      return typeof m.version === 'string' && personaje(m.personaje)
        ? { t: 'hola', version: m.version, nombre: limpiarNombre(m.nombre), personaje: m.personaje }
        : null;
    case 'elijo':
      return personaje(m.personaje) ? { t: 'elijo', personaje: m.personaje } : null;
    case 'sala': {
      const gente = lista(m.gente);
      return escenario(m.escenario) &&
        entero(m.hasta, MAX_PERSONAS) &&
        tiempo(m.tiempo) &&
        typeof m.peleando === 'boolean' &&
        gente.length > 0 &&
        gente.length <= MAX_PERSONAS &&
        gente.every((p) => p && lugar(p.lugar) && personaje(p.personaje)) &&
        distintos(gente.map((p) => p.lugar))
        ? {
            t: 'sala',
            escenario: m.escenario,
            hasta: m.hasta,
            tiempo: m.tiempo,
            peleando: m.peleando,
            gente: gente.map((p) => ({
              lugar: p.lugar as number,
              nombre: limpiarNombre(p.nombre),
              personaje: p.personaje as string,
            })),
          }
        : null;
    }
    case 'arranca': {
      const puestos = lista(m.puestos);
      const deGente = puestos.map((p) => p?.lugar).filter((l) => l !== null);
      return entero(m.n) &&
        entero(m.semilla) &&
        escenario(m.escenario) &&
        tiempo(m.tiempo) &&
        puestos.length >= 2 &&
        puestos.length <= MAX_PERSONAS &&
        puestos.every((p) => p && personaje(p.id) && (p.lugar === null || lugar(p.lugar))) &&
        distintos(deGente) &&
        deGente.includes(1)
        ? {
            t: 'arranca',
            n: m.n,
            escenario: m.escenario,
            tiempo: m.tiempo,
            semilla: m.semilla,
            puestos: puestos.map((p) => ({
              id: p.id as string,
              nombre: limpiarNombre(p.nombre),
              lugar: p.lugar as number | null,
            })),
          }
        : null;
    }
    case 'listo':
      return entero(m.n) ? { t: 'listo', n: m.n } : null;
    case 'huella':
      return entero(m.n) && entero(m.tick) && entero(m.valor)
        ? { t: 'huella', n: m.n, tick: m.tick, valor: m.valor }
        : null;
    case 'estado':
      return entero(m.n) && typeof m.texto === 'string'
        ? { t: 'estado', n: m.n, texto: m.texto }
        : null;
    default:
      return null;
  }
}
