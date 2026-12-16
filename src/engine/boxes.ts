/**
 * Cajas en el mundo: hurtboxes por estado y hitboxes por frame de ataque.
 *
 * Todo en metros. Las cajas definidas por los datos (hurtboxes por estado, hitboxes de
 * `FrameBox`) están expresadas desde los pies del luchador mirando a la derecha; `boxInWorld`
 * las espeja cuando el luchador mira a la izquierda.
 */

import type { Box, FrameBox } from './types';
import { HIGH_THRESHOLD } from './constants';

export interface Rect {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/** Caja relativa a los pies -> rect en el mundo (espejando si `facing` es -1). */
export const boxInWorld = (box: Box, x: number, y: number, facing: -1 | 1): Rect => {
  const front = x + facing * box.x;
  const back = front + facing * box.w;
  return {
    minX: Math.min(front, back),
    maxX: Math.max(front, back),
    minY: y + box.y,
    maxY: y + box.y + box.h,
  };
};

export const boxesInWorld = (boxes: readonly Box[], x: number, y: number, facing: -1 | 1): Rect[] =>
  boxes.map((b) => boxInWorld(b, x, y, facing));

/** Cajas de un `FrameBox`, filtrando las activas en `attackTick` (0 en el inicio, `to` inclusive). */
export const boxesInWorldFor = (
  frameBoxes: readonly FrameBox[],
  attackTick: number,
  x: number,
  y: number,
  facing: -1 | 1,
): Rect[] => {
  const out: Rect[] = [];
  for (let i = 0; i < frameBoxes.length; i++) {
    const fb = frameBoxes[i]!;
    if (attackTick < fb.from || attackTick > fb.to) continue;
    out.push(boxInWorld(fb.box, x, y, facing));
  }
  return out;
};

export const overlaps = (a: Rect, b: Rect): boolean =>
  a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;

/** True si alguna caja de A toca alguna caja de B. */
export const anyOverlap = (as: readonly Rect[], bs: readonly Rect[]): boolean => {
  for (const a of as) {
    for (const b of bs) if (overlaps(a, b)) return true;
  }
  return false;
};

/**
 * Altura de referencia de la hurtbox agachada (~0.85 m). La regla de altura del motor mira
 * `AttackLevel`, no la geometría: un `high` siempre pasa por encima del que está en cuclillas.
 */
export const CROUCH_HEIGHT = HIGH_THRESHOLD;
