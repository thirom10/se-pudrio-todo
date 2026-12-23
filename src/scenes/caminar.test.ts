import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { createMatch } from '../engine/match';
import type { FighterSnapshot } from '../engine/types';
import { poseDe, poseEscena } from './poses';
import type { Pose, PoseEscena } from './poses';

/** Cuánto está el pie adelante de la cadera, en metros (muslo 0,45 y canilla 0,4925). */
const pie = (cadera = 0, rodilla = 0) =>
  -(0.45 * Math.sin(cadera) + 0.4925 * Math.sin(cadera + rodilla));
/** Cuánto le saca el pie izquierdo al derecho. */
const ventaja = (p: Pose) => pie(p.lH?.[0], p.lK?.[0]) - pie(p.rH?.[0], p.rK?.[0]);

/** La izquierda tiene que pasar a la derecha tanto como la derecha a la izquierda. */
function pareja(poses: Pose[]) {
  const v = poses.map(ventaja);
  const [atras, adelante] = [Math.min(...v), Math.max(...v)];
  expect(adelante).toBeGreaterThan(0.6);
  expect(-atras).toBeGreaterThan(0.6);
  expect(adelante + atras).toBeCloseTo(0, 1);
}

describe('al caminar cada pie pasa al otro (nadie renguea)', () => {
  it.each(['stroll', 'paseo', 'paseo_der', 'paseo_izq', 'camina_ella'] as PoseEscena[])(
    'cinemática: %s',
    (nombre) => pareja(Array.from({ length: 600 }, (_, i) => poseEscena(nombre, i / 100))),
  );

  it.each([1, -1] as const)('pelea, mirando para %d', (facing) => {
    const [p1, p2] = ['juan', 'thiago'].map((id) => fichaAFighter(obtenerPersonaje(id)!));
    const base = createMatch({ p1: p1!, p2: p2! }).p1;
    const en = (x: number): FighterSnapshot => ({ ...base, state: 'walk', x, facing });
    pareja(Array.from({ length: 600 }, (_, i) => poseDe(en(i / 100), undefined, 0)));
  });
});
