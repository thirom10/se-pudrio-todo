/**
 * Lo que la compu que arma la sala les manda a las otras. Por el canal seguro va lo que no se puede perder; los
 * `cuadro` van por el rápido, muchos por segundo, y si se pierde uno el siguiente alcanza.
 */
import type { EstadoDeMinis } from '../estado';
import { empaquetar } from '../mando';
import type { EstadoDeMando } from '../mando';
import type { Suceso } from '../motor/tipos';
import type { Cambio, Dato } from './cambios';

/** Lo que cambia poco: quiénes están, a qué se juega y cómo van. */
export const DE_LA_REUNION = [
  'fase',
  'codigo',
  'jugadores',
  'miran',
  'conTeclado',
  'compu',
  'eligiendo',
  'veces',
  'lista',
  'ronda',
  'mini',
  'participantes',
  'numero',
  'listos',
  'guion',
  'puestos',
  'eleccion',
  'pausado',
  'sumaron',
  'totales',
] as const satisfies readonly (keyof EstadoDeMinis)[];
export type Reunion = Pick<EstadoDeMinis, (typeof DE_LA_REUNION)[number]>;

/** El reloj de cada cuadro. */
export interface Reloj {
  /** Número de cuadro. */
  n: number;
  /** El último paquete de esa compu que ya entró en este cuadro. */
  a: number;
  /** Lo que falta para seguir solo, y cuánto va la cinemática (s). */
  f: number;
  v: number;
}

export type DeEspejo =
  /** Un estado entero, para arrancar de ahí. Con `r`, además, cambió la reunión: van juntos o no se entiende. */
  | ({ t: 'base'; r?: Reunion; estado: Dato } & Reloj)
  | { t: 'reunion'; r: Reunion }
  /** Lo que cambió desde el cuadro `b`, que ya llegó. */
  | ({ t: 'cuadro'; b: number; d?: Cambio } & Reloj)
  /** Lo que pasó, con su tick: para el ruido y los efectos. */
  | { t: 'sucesos'; l: readonly (readonly [tick: number, s: Suceso])[] }
  /** Un texto largo (una foto) que en el estado va con un número. */
  | { t: 'dato'; id: string; texto: string };

const DE_ESPEJO: Readonly<Record<DeEspejo['t'], true>> = {
  base: true,
  reunion: true,
  cuadro: true,
  sucesos: true,
  dato: true,
};
export const esDeEspejo = (m: { t: string }): m is DeEspejo => m.t in DE_ESPEJO;

/** Dónde se está: cada lugar tiene su propio estado, y del de otro no se puede seguir. */
export type Lugar = 'sala' | 'podio' | 'mini';
export const lugarDe = ({ fase }: Pick<Reunion, 'fase'>): Lugar =>
  fase === 'festejo' || fase === 'podio'
    ? 'podio'
    : fase === 'previa' || fase === 'juego' || fase === 'puntos'
      ? 'mini'
      : 'sala';
/** Lo que se manda de cada tick: la palanca y los botones de todos, y el patio o la partida. */
export interface Instante {
  /** Por persona: x, y y los botones apretados (1, A; 2, B). */
  e: [x: number, y: number, botones: number][];
  s: unknown;
}
/** En el estado, un texto que viajó aparte: esto y su `id`. */
export const APARTE = '\u0001';

// ---------- Por el canal rápido ----------

const CUADRO = 11;
/** Un `cuadro`, en bytes. Nunca mide lo mismo que un ping (`src/online/conexion.ts`). */
export function aBytes(texto: string): Uint8Array<ArrayBuffer> {
  const letras = new TextEncoder().encode(texto);
  const sale = new Uint8Array(letras.length + 1);
  sale[0] = CUADRO;
  sale.set(letras, 1);
  return sale;
}
export function deBytes(datos: ArrayBuffer): string | null {
  const u = new Uint8Array(datos);
  return u[0] === CUADRO ? new TextDecoder().decode(u.subarray(1)) : null;
}

/** Lo de un celular y, atrás, el último cuadro que llegó. Va uno por tick. */
const LARGO_MANDO = 8;
const LARGO_PULSO = LARGO_MANDO + 4;
export function empaquetarPulso(
  e: EstadoDeMando,
  numero: number,
  acuse: number,
): Uint8Array<ArrayBuffer> {
  const sale = new Uint8Array(LARGO_PULSO);
  sale.set(empaquetar(e, numero));
  new DataView(sale.buffer).setUint32(LARGO_MANDO, acuse);
  return sale;
}
/** `null` si no es de una compu. */
export function leerPulso(datos: ArrayBuffer): { mando: ArrayBuffer; acuse: number } | null {
  if (datos.byteLength !== LARGO_PULSO) return null;
  return {
    mando: datos.slice(0, LARGO_MANDO),
    acuse: new DataView(datos).getUint32(LARGO_MANDO),
  };
}
