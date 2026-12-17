/**
 * El rival de la CPU, detrás de un único módulo: usa la IA del motor (`src/engine/ai.ts`).
 */
import { createAi } from '../engine/ai';
import type { InputSource } from '../engine/types';

import type { Dificultad } from './flujo';

export type { Dificultad };

/** Crea el rival. Sin semilla, cada pelea es distinta; con semilla, se repite igual. */
export function crearRival(
  dificultad: Dificultad = 'normal',
  semilla: number = Math.floor(Math.random() * 0x7fffffff),
): InputSource {
  return createAi({ seed: semilla, difficulty: dificultad });
}
