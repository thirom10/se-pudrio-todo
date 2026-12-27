/**
 * Lector de secuencias de entrada (issue #7, S1): ↓ → + botón.
 *
 * Puro y determinístico. Cada luchador guarda las direcciones de los últimos
 * `MOTION_HISTORY_TICKS` ticks ya traducidas a relativas al `facing` (adelante = hacia donde mira).
 *
 * Reglas:
 * - Los pasos de `SpecialInput.motion` se buscan en orden, cada uno en un tick posterior al anterior
 *   y a lo sumo `MOTION_STEP_TICKS` ticks después.
 * - El último paso tiene que estar dentro de los `MOTION_BUTTON_TICKS` ticks previos al botón
 *   (el tick del botón cuenta).
 * - Diagonales tolerantes: `down` acepta ↓, ↘ y ↙; `forward` acepta →, ↘ y ↗; `back` acepta ←, ↙
 *   y ↖; `up` acepta ↑, ↗ y ↖. Así ↓ ↘ → y ↓ ↘ cuentan como ↓ →. Un paso diagonal
 *   (`down-forward`, `down-back`) exige la diagonal exacta.
 * - El botón `punch` acepta J o K; `kick` acepta U o I. Tiene que ser un flanco de subida.
 */

import type { ButtonName, InputFrame, MotionDirection, SpecialInput } from './types';

/** Dirección relativa de un tick (incluye las diagonales de arriba y el neutro). */
export type RelativeDirection = MotionDirection | 'up-forward' | 'up-back' | 'neutral';

export const MOTION_HISTORY_TICKS = 20;
/** Ticks máximos entre un paso de la secuencia y el siguiente. */
export const MOTION_STEP_TICKS = 10;
/** Ticks máximos entre el último paso y el botón. */
export const MOTION_BUTTON_TICKS = 6;

/** Dirección del input relativa al `facing` (adelante = hacia donde mira). */
export const relativeDirection = (input: InputFrame, facing: -1 | 1): RelativeDirection => {
  const h = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const rel = h === 0 ? '' : h === facing ? 'forward' : 'back';
  const v = input.down && !input.up ? 'down' : input.up && !input.down ? 'up' : '';
  if (v && rel) return `${v}-${rel}` as RelativeDirection;
  return (v || rel || 'neutral') as RelativeDirection;
};

/** Agrega la dirección del tick al historial (copia nueva, con tope). */
export const pushMotion = (
  history: readonly RelativeDirection[],
  dir: RelativeDirection,
): RelativeDirection[] => [...history, dir].slice(-MOTION_HISTORY_TICKS);

/** ¿La dirección de un tick cumple el paso? (diagonales tolerantes, ver arriba). */
export const stepMatches = (step: MotionDirection, dir: RelativeDirection): boolean => {
  if (step === 'down-forward' || step === 'down-back') return dir === step;
  return dir === step || dir.split('-').includes(step);
};

/** ¿El historial (viejo → nuevo, el último es el tick actual) contiene la secuencia? */
export const motionMatched = (
  history: readonly RelativeDirection[],
  motion: readonly MotionDirection[],
): boolean => motionMatchTick(history, motion) >= 0;

/**
 * Índice del historial donde cae el último paso de la secuencia (el más reciente posible), o -1
 * si no coincide. Sirve para desempatar dos especiales que coinciden en el mismo tick.
 */
export const motionMatchTick = (
  history: readonly RelativeDirection[],
  motion: readonly MotionDirection[],
): number => {
  if (motion.length === 0) return -1;
  const last = history.length - 1;
  // Búsqueda hacia atrás: el paso `k` en el tick `t`, el anterior en (t - STEP, t).
  const find = (k: number, before: number, earliest: number): boolean => {
    if (k < 0) return true;
    for (let t = before; t >= Math.max(0, earliest); t--) {
      if (stepMatches(motion[k]!, history[t]!) && find(k - 1, t - 1, t - MOTION_STEP_TICKS))
        return true;
    }
    return false;
  };
  const k = motion.length - 1;
  for (let t = last; t >= Math.max(0, last - MOTION_BUTTON_TICKS); t--) {
    if (stepMatches(motion[k]!, history[t]!) && find(k - 1, t - 1, t - MOTION_STEP_TICKS)) return t;
  }
  return -1;
};

const edge = (input: InputFrame, prev: InputFrame, key: keyof InputFrame): boolean =>
  !!input[key] && !prev[key];

/** Flanco de subida del botón que cierra la secuencia. */
export const buttonPressed = (button: ButtonName, input: InputFrame, prev: InputFrame): boolean => {
  if (button === 'punch') return edge(input, prev, 'punchLight') || edge(input, prev, 'punchHeavy');
  if (button === 'kick') return edge(input, prev, 'kickLight') || edge(input, prev, 'kickHeavy');
  return edge(input, prev, button);
};

/** ¿Sale el especial este tick? Historial con el tick actual incluido. */
export const specialTriggered = (
  special: SpecialInput | undefined,
  history: readonly RelativeDirection[],
  input: InputFrame,
  prev: InputFrame,
): boolean =>
  special !== undefined &&
  buttonPressed(special.button, input, prev) &&
  motionMatched(history, special.motion);
