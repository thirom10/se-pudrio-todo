/**
 * Lo que se dicen por el canal seguro (llega todo y en orden) el que creó la sala, que es el **jefe**, y
 * los demás. Los volantes van aparte, en `paquetes.ts`. Lo que llega viene de otra compu: se revisa.
 */
import { obtenerPersonaje, personajes } from '../../characters/registro';
import type { Dificultad, Modo } from '../motor/tipos';
import { obtenerPista } from '../pistas/registro';

/** Cuántas personas entran: hay siete personajes con kart y cada uno elige uno distinto. */
export const MAX_PERSONAS = 6;
/** Contra qué CPU se corre además, en los lugares libres. */
export type Cpu = 'sin' | Dificultad;
/** Contra el reloj es para uno solo. */
export type ModoOnline = Exclude<Modo, 'contrarreloj'>;

export interface Persona {
  /** Su lugar en la sala; el 1 es el jefe. */
  readonly lugar: number;
  readonly corredor: string;
}
export interface Puesto {
  readonly id: string;
  /** De quién es el kart; `null`, de la CPU. */
  readonly lugar: number | null;
}

export type Mensaje =
  | { t: 'hola'; version: string; corredor: string }
  /** Quiero este corredor. El jefe dice que sí mandando la sala. */
  | { t: 'elijo'; corredor: string }
  /** Del jefe: cómo está la sala. */
  | {
      t: 'sala';
      pista: string;
      cpu: Cpu;
      modo: ModoOnline;
      corriendo: boolean;
      gente: readonly Persona[];
    }
  /** Del jefe: a correr la carrera número `n`. */
  | {
      t: 'largan';
      n: number;
      pista: string;
      cpu: Cpu;
      modo: ModoOnline;
      semilla: number;
      grilla: readonly Puesto[];
    }
  /** Ya tengo la pista armada. */
  | { t: 'listo'; n: number }
  | { t: 'huella'; n: number; tick: number; valor: number }
  /** Del jefe: la carrera entera, para el que se desfasó. */
  | { t: 'estado'; n: number; texto: string };

const CPUS: readonly unknown[] = ['sin', 'facil', 'normal', 'dificil'] satisfies Cpu[];
const entero = (x: unknown, max = Number.MAX_SAFE_INTEGER): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max;
const corredor = (x: unknown): x is string => typeof x === 'string' && !!obtenerPersonaje(x);
const pista = (x: unknown): x is string => typeof x === 'string' && !!obtenerPista(x);
const cpu = (x: unknown): x is Cpu => CPUS.includes(x);
const modo = (x: unknown): x is ModoOnline => x === 'carrera' || x === 'eliminacion';
const lugar = (x: unknown): x is number => entero(x, 8) && x > 0;
const distintos = (lista: readonly unknown[]) => new Set(lista).size === lista.length;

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
      return typeof m.version === 'string' && corredor(m.corredor)
        ? { t: 'hola', version: m.version, corredor: m.corredor }
        : null;
    case 'elijo':
      return corredor(m.corredor) ? { t: 'elijo', corredor: m.corredor } : null;
    case 'sala': {
      const gente = (Array.isArray(m.gente) ? m.gente : []) as Record<string, unknown>[];
      return pista(m.pista) &&
        cpu(m.cpu) &&
        modo(m.modo) &&
        typeof m.corriendo === 'boolean' &&
        gente.length > 0 &&
        gente.length <= MAX_PERSONAS &&
        gente.every((p) => p && lugar(p.lugar) && corredor(p.corredor)) &&
        distintos(gente.map((p) => p.lugar))
        ? {
            t: 'sala',
            pista: m.pista,
            cpu: m.cpu,
            modo: m.modo,
            corriendo: m.corriendo,
            gente: gente.map((p) => ({
              lugar: p.lugar as number,
              corredor: p.corredor as string,
            })),
          }
        : null;
    }
    case 'largan': {
      const grilla = (Array.isArray(m.grilla) ? m.grilla : []) as Record<string, unknown>[];
      const deGente = grilla.map((p) => p?.lugar).filter((l) => l !== null);
      return entero(m.n) &&
        entero(m.semilla) &&
        pista(m.pista) &&
        cpu(m.cpu) &&
        modo(m.modo) &&
        grilla.length <= personajes.length &&
        grilla.every((p) => p && corredor(p.id) && (p.lugar === null || lugar(p.lugar))) &&
        distintos(grilla.map((p) => p.id)) &&
        distintos(deGente) &&
        deGente.includes(1)
        ? {
            t: 'largan',
            n: m.n,
            pista: m.pista,
            cpu: m.cpu,
            modo: m.modo,
            semilla: m.semilla,
            grilla: grilla.map((p) => ({ id: p.id as string, lugar: p.lugar as number | null })),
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
