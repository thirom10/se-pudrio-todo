/**
 * El estado de una partida de tanques. Son datos y nada más: `partida.ts` lo cambia en el lugar y `copiar.ts`
 * lo copia. Los tanques van por número, desde 0. TypeScript puro: sin React ni Three.
 */
import type { Laberinto } from './laberinto';

export type TipoDePoder = 'laser' | 'misil' | 'rafaga' | 'granada' | 'minas';
export type Dificultad = 'facil' | 'normal' | 'dificil';

/** Lo que se acuerda la CPU entre un tick y otro. */
export interface Piloto {
  /** Hacia dónde quiere apuntar, o `null` si va caminando. */
  mira: number | null;
  /** Ticks que hace que tiene a alguien en la mira. */
  visto: number;
  /** A dónde se corre para esquivar, y por cuántos ticks más. */
  escapa: number;
  escapaX: number;
  escapaZ: number;
  /** Ticks trabado contra algo y ticks que le quedan de marcha atrás. */
  trabado: number;
  reversa: number;
  /** Cuánto le erra a la puntería, que va cambiando. */
  pulso: number;
}

export interface Tanque {
  readonly id: string;
  /** Lugar en `Partida.tanques`. */
  readonly n: number;
  /** Hay una persona atrás. Si se le corta internet, la CPU lo maneja igual. */
  readonly humano: boolean;
  x: number;
  z: number;
  /** Para dónde mira el tanque (radianes; 0 es +z y crece hacia la izquierda). */
  rumbo: number;
  /** Para dónde apunta el cañón, en el laberinto y no respecto del tanque. */
  torreta: number;
  /** Metros por segundo, negativa para atrás, y radianes por segundo. */
  vel: number;
  giro: number;
  /** Dónde estaba en el tick anterior, para dibujar entre medio. Se reemplaza entero. */
  previo: {
    readonly x: number;
    readonly z: number;
    readonly rumbo: number;
    readonly torreta: number;
  };
  vive: boolean;
  /** Tenía apretado el disparo en el tick anterior. */
  apretaba: boolean;
  /** Ticks hasta poder disparar. */
  espera: number;
  poder: TipoDePoder | null;
  usos: number;
  /** Ticks que le quedan para usarlo. */
  queda: number;
  /** La granada propia que anda por ahí: apretando de nuevo, estalla. */
  granada: number | null;
  /** Ticks que se lo ve en los radares por haber disparado. */
  delatado: number;
  /** Rondas ganadas, a cuántos bajó y cuántas veces se bajó solo. */
  ganadas: number;
  bajas: number;
  propias: number;
  /** En qué tick lo bajaron y quién. */
  cayo: number;
  verdugo: number;
  piloto: Piloto;
}

export type TipoDeTiro = 'bala' | 'misil' | 'rafaga' | 'granada' | 'esquirla';

export interface Tiro {
  id: number;
  tipo: TipoDeTiro;
  duenio: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Ticks que lleva. */
  edad: number;
  /** A quién persigue el misil. */
  blanco: number | null;
}

export interface Mina {
  id: number;
  duenio: number;
  x: number;
  z: number;
  /** Ticks hasta que se arma. */
  falta: number;
}

export interface Caja {
  id: number;
  tipo: TipoDePoder;
  x: number;
  z: number;
}

/** Un punto del recorrido del láser. */
export type Punto = readonly [number, number];

/** Lo que pasó en un tick, para el sonido, los carteles y las chispas. */
export type Suceso =
  | { tipo: 'arranca'; ronda: number }
  | { tipo: 'tiro'; de: number; que: TipoDeTiro; vez: number; x: number; z: number }
  | { tipo: 'laser'; de: number; puntos: readonly Punto[] }
  | { tipo: 'rebote'; x: number; z: number }
  | { tipo: 'mina'; de: number; x: number; z: number }
  | { tipo: 'estalla'; que: 'granada' | 'mina'; de: number; x: number; z: number }
  | { tipo: 'aparece'; x: number; z: number }
  | { tipo: 'caja'; de: number; poder: TipoDePoder; x: number; z: number }
  | { tipo: 'baja'; de: number; a: number; con: Arma; x: number; z: number }
  /** Terminó la ronda; `de` es quien la ganó, o `null` si no quedó nadie. */
  | { tipo: 'ronda'; de: number | null }
  | { tipo: 'fin'; de: number };

export type Arma = TipoDeTiro | 'laser' | 'mina';

/** `definida`: queda uno y se espera por si lo agarra algo. `fin`: alguien llegó a la meta. */
export type Fase = 'cuenta' | 'ronda' | 'definida' | 'fin';

export interface Partida {
  tick: number;
  fase: Fase;
  /** Ticks desde que empezó la fase. */
  faseTicks: number;
  /** Desde 1. */
  ronda: number;
  /** Con esta cantidad de rondas ganadas se gana. */
  readonly meta: number;
  readonly dificultad: Dificultad;
  /** De acá salen los laberintos y las salidas de cada ronda. */
  readonly semilla: number;
  /** El laberinto de la ronda. Se comparte entre copias: se reemplaza entero, nunca cambia por adentro. */
  lab: Laberinto;
  tanques: Tanque[];
  tiros: Tiro[];
  minas: Mina[];
  cajas: Caja[];
  /** Ticks hasta que aparezca otra caja. */
  proxima: number;
  /** Para numerar lo que aparece. */
  serie: number;
  /** Estado del azar: con la misma semilla y los mismos botones sale la misma partida. */
  azar: number;
  /** Quién ganó la última ronda, y la partida. */
  ganoRonda: number | null;
  ganador: number | null;
  sucesos: Suceso[];
}
