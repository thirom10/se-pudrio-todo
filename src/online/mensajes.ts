/**
 * Lo que se dicen los dos navegadores por el canal seguro (llega todo y en orden). Los botones de la
 * pelea van aparte, en `paquete.ts`. Lo que llega viene de otra compu: se revisa antes de usarlo.
 */
import { obtenerPersonaje } from '../characters/registro';
import { obtenerEscenario } from '../stages/registro';
import { esEstilo } from '../ui/flujo';
import type { Estilo } from '../ui/flujo';
import { leerOpciones } from '../ui/opciones';
import type { OpcionesDePelea } from '../ui/opciones';
import { TODOS } from './entradas';
import { MAX_BITS } from './paquete';

export type Voto = 'revancha' | 'personajes';

export type Mensaje =
  | { t: 'hola'; version: string }
  /** Cómo quedó mi lado del selector. */
  | { t: 'lado'; lugar: readonly [number, number]; elegido: string | null; girando: boolean }
  /** De J1: los personajes ya están, a elegir el mapa. */
  | {
      t: 'mapas';
      p1: string;
      p2: string;
      escenario: string;
      estilo: Estilo;
      opciones: OpcionesDePelea;
    }
  /** De J1: el mapa y la modalidad que está mirando. */
  | { t: 'mapa'; escenario: string; estilo: Estilo; opciones: OpcionesDePelea }
  /** De J1: volver a elegir personajes. */
  | { t: 'personajes' }
  /** De J1: arranca la pelea número `n`. */
  | { t: 'pelea'; n: number; escenario: string; estilo: Estilo; opciones: OpcionesDePelea }
  /** Terminé la entrada (o la salteé): puedo empezar la pelea `n`. */
  | { t: 'listo'; n: number }
  /** Mis últimos botones de la pelea `n`, por si se perdió el paquete que los traía. */
  | { t: 'fin'; n: number; desde: number; bits: readonly number[] }
  | { t: 'huella'; n: number; tick: number; valor: number }
  | { t: 'voto'; voto: Voto }
  | { t: 'chau' };

const entero = (x: unknown, max = Number.MAX_SAFE_INTEGER): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max;
const personaje = (x: unknown): x is string => typeof x === 'string' && !!obtenerPersonaje(x);
const mapa = (x: unknown): x is string => typeof x === 'string' && !!obtenerEscenario(x);

/** `null` si no se entiende o nombra algo que acá no existe. */
export function leerMensaje(texto: unknown): Mensaje | null {
  if (typeof texto !== 'string' || texto.length > 4000) return null;
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(texto) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!m || typeof m !== 'object') return null;
  const {
    t,
    n,
    version,
    lugar,
    elegido,
    girando,
    p1,
    p2,
    escenario,
    estilo,
    opciones: crudas,
    desde,
    bits,
    tick,
    valor,
    voto,
  } = m;
  const opciones = leerOpciones(crudas);
  switch (t) {
    case 'hola':
      return typeof version === 'string' ? { t, version } : null;
    case 'lado':
      return Array.isArray(lugar) &&
        lugar.length === 2 &&
        lugar.every((x) => entero(x, 50)) &&
        (elegido === null || personaje(elegido)) &&
        typeof girando === 'boolean'
        ? { t, lugar: [lugar[0] as number, lugar[1] as number], elegido, girando }
        : null;
    case 'mapas':
      return personaje(p1) && personaje(p2) && mapa(escenario) && esEstilo(estilo) && opciones
        ? { t, p1, p2, escenario, estilo, opciones }
        : null;
    case 'mapa':
      return mapa(escenario) && esEstilo(estilo) && opciones
        ? { t, escenario, estilo, opciones }
        : null;
    case 'pelea':
      return entero(n) && mapa(escenario) && esEstilo(estilo) && opciones
        ? { t, n, escenario, estilo, opciones }
        : null;
    case 'listo':
      return entero(n) ? { t, n } : null;
    case 'fin':
      return entero(n) &&
        entero(desde) &&
        Array.isArray(bits) &&
        bits.length <= MAX_BITS &&
        bits.every((b) => entero(b, TODOS))
        ? { t, n, desde, bits: bits as number[] }
        : null;
    case 'huella':
      return entero(n) && entero(tick) && entero(valor) ? { t, n, tick, valor } : null;
    case 'voto':
      return voto === 'revancha' || voto === 'personajes' ? { t, voto } : null;
    case 'personajes':
    case 'chau':
      return { t };
    default:
      return null;
  }
}
