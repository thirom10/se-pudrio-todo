/** Lo que tiene que saber hacer un mini juego. Corre solo en la pantalla; el celular manda botones. */
import type { DelCelular, Entrada, Extra, Mando, Sensor } from '../mando';
import type { Tribuna } from './bollos';
import type { Cosas } from './cosas';

export const TICKS = 60;
/** Lo que dura el "3, 2, 1". */
export const CUENTA = 3 * TICKS;

/** Algo que se ve, se escucha o hace vibrar un celular. */
export interface Suceso {
  que:
    | 'salta'
    | 'embiste'
    | 'choque'
    | 'golpe'
    | 'cae'
    | 'explota'
    | 'pasa'
    | 'aviso'
    | 'atrapado'
    | 'llega'
    | 'gol'
    | 'patea'
    | 'palo'
    | 'rompe'
    | 'senal'
    | 'acierto'
    | 'turno'
    | 'tira'
    | 'bollo'
    | 'agarra'
    | 'sopla'
    | 'vuelca'
    | 'agita';
  quien?: number;
  x?: number;
  z?: number;
  /** De 0 a 1. */
  fuerza?: number;
}

/** Lo que tienen todos. Cada mini juego le suma lo suyo y lo cambia en el lugar. */
export interface Partida {
  tick: number;
  fase: 'cuenta' | 'juego' | 'fin';
  /** Con la que arrancó: distingue una partida de otra. */
  semilla: number;
  azar: number;
  /** Lo que pasó en este tick. */
  sucesos: Suceso[];
  /** El puesto de cada uno, desde 1; puede haber empates. Recién cuando termina. */
  puestos: number[] | null;
  /** Lo que queda (ticks), si es por tiempo. */
  quedan: number | null;
  /** Los que quedaron afuera, tirando bollos (`bollos.ts`). */
  tribuna?: Tribuna;
  /** Lo que hay para agarrar (`cosas.ts`). */
  cosas?: Cosas;
}

/** Lo que cambia en el celular de uno mientras juega. Lo que falta sale de la ficha del mini juego. */
export interface EnElCelular {
  titulo?: string;
  detalle?: string;
  mando?: Mando | null;
  extra?: Extra;
}

export interface Mini<P extends Partida = Partida> {
  id: string;
  nombre: string;
  /** De qué se trata, en un renglón. */
  lema: string;
  /** Cómo se juega: lo que se lee antes de empezar. */
  como: readonly string[];
  min: number;
  max: number;
  /** Se puede completar con la CPU. */
  conCpu: boolean;
  mando: Mando;
  /** Lo que pide del celular, además de la palanca y los botones. */
  sensor?: Sensor;
  crear: (jugadores: number, semilla: number) => P;
  /** Un tick: 60 por segundo. */
  avanzar: (p: P, entradas: readonly Entrada[]) => void;
  /** Qué apretaría la CPU en el lugar de `i`. */
  pilotear: (p: P, i: number) => Entrada;
  /** `nombres`, los de todos, en orden. */
  celular?: (p: P, i: number, nombres?: readonly string[]) => EnElCelular;
  /** Lo que mandan los celulares que no son la palanca ni los botones (`dibujo`). */
  alCelular?: (p: P, i: number, m: DelCelular) => void;
}
