/**
 * Lo que se elige antes de pelear: cuántos rounds y cuánto dura cada uno. Vale para todas las peleas
 * menos la práctica; online manda lo que eligió el que armó la sala. Puro.
 */
import type { MatchOptions } from '../engine/types';

export type Rounds = 'uno' | 'tres' | 'cinco';
export type Tiempo = 'corto' | 'normal' | 'largo' | 'libre';

export interface OpcionesDePelea {
  readonly rounds: Rounds;
  readonly tiempo: Tiempo;
}

/** Con lo que se peleó siempre. */
export const OPCIONES_DE_SIEMPRE: OpcionesDePelea = Object.freeze({
  rounds: 'tres',
  tiempo: 'normal',
});

export const NOMBRE_ROUNDS: Readonly<Record<Rounds, string>> = {
  uno: 'Uno solo',
  tres: 'Mejor de 3',
  cinco: 'Mejor de 5',
};
export const NOMBRE_TIEMPO: Readonly<Record<Tiempo, string>> = {
  corto: 'Corto',
  normal: 'Normal',
  largo: 'Largo',
  libre: 'Sin límite',
};

const A_GANAR: Readonly<Record<Rounds, number>> = { uno: 1, tres: 2, cinco: 3 };

/** Segundos de un round uno contra uno, y por cada peleador después del primero si son más. */
const SEGUNDOS: Readonly<Record<Tiempo, readonly [solos: number, porEquipos: number] | null>> = {
  corto: [60, 40],
  normal: [99, 60],
  largo: [180, 120],
  libre: null,
};

/** Cuánto dura el round entre `peleadores` en total; `null`, sin límite. */
export function segundosDeRound(tiempo: Tiempo, peleadores = 2): number | null {
  const s = SEGUNDOS[tiempo];
  return s && (peleadores > 2 ? s[1] * (peleadores - 1) : s[0]);
}

/** Lo elegido, para `createMatch`. */
export const reglasDelMotor = (
  { rounds, tiempo }: OpcionesDePelea,
  peleadores = 2,
): Pick<MatchOptions, 'roundsToWin' | 'roundSeconds'> => ({
  roundsToWin: A_GANAR[rounds],
  roundSeconds: segundosDeRound(tiempo, peleadores),
});

export const detalleRounds = (rounds: Rounds): string =>
  rounds === 'uno'
    ? 'El que gana el round, gana la pelea'
    : `Gana el que llega a ${A_GANAR[rounds]}`;

export function detalleTiempo(tiempo: Tiempo, peleadores = 2): string {
  const s = segundosDeRound(tiempo, peleadores);
  return s === null ? 'Sin reloj: cada round termina por K.O.' : `${s} segundos por round`;
}

/** Las dos cosas en un renglón. */
export function resumen({ rounds, tiempo }: OpcionesDePelea, peleadores = 2): string {
  const s = segundosDeRound(tiempo, peleadores);
  return `${rounds === 'uno' ? 'Un round' : NOMBRE_ROUNDS[rounds]} · ${s === null ? 'sin límite' : `${s} s`}`;
}

export const mismasOpciones = (a: OpcionesDePelea, b: OpcionesDePelea): boolean =>
  a.rounds === b.rounds && a.tiempo === b.tiempo;

/** Lo que llega de otra compu; `null` si no se entiende. */
export function leerOpciones(x: unknown): OpcionesDePelea | null {
  if (!x || typeof x !== 'object') return null;
  const { rounds, tiempo } = x as Record<string, unknown>;
  const conoce = (de: object, cual: unknown) => typeof cual === 'string' && Object.hasOwn(de, cual);
  return conoce(NOMBRE_ROUNDS, rounds) && conoce(NOMBRE_TIEMPO, tiempo)
    ? { rounds: rounds as Rounds, tiempo: tiempo as Tiempo }
    : null;
}

/** El que sigue en la lista, para cambiar con izquierda y derecha. */
function otraOpcion<T extends string>(de: Readonly<Record<T, string>>, v: T, paso: 1 | -1): T {
  const lista = Object.keys(de) as T[];
  return lista[(lista.indexOf(v) + paso + lista.length) % lista.length]!;
}

export type FilaDeOpciones = keyof OpcionesDePelea;
export const FILAS: readonly FilaDeOpciones[] = ['rounds', 'tiempo'];

/** Lo elegido, con un renglón corrido un lugar. */
export const cambiarOpcion = (
  o: OpcionesDePelea,
  fila: FilaDeOpciones,
  paso: 1 | -1,
): OpcionesDePelea =>
  fila === 'rounds'
    ? { ...o, rounds: otraOpcion(NOMBRE_ROUNDS, o.rounds, paso) }
    : { ...o, tiempo: otraOpcion(NOMBRE_TIEMPO, o.tiempo, paso) };
