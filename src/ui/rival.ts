/**
 * El rival de la CPU, detrás de un único módulo. Por ahora es un provisorio: camina hacia el
 * jugador y tira un puño liviano cada ~40 ticks (con flanco de subida, si no el motor no lo
 * cuenta). En la integración se reemplaza el cuerpo por `createAi` de `src/engine/ai.ts`.
 */
import { NEUTRAL_INPUT } from '../engine/types';
import type { InputSource } from '../engine/types';

export type Dificultad = 'facil' | 'normal' | 'dificil';

/** Ticks entre puños del provisorio. */
const CADENCIA = 40;
/** Distancia a la que deja de caminar y empieza a pegar. */
const ALCANCE = 1.1;

export function crearRival(dificultad: Dificultad = 'normal'): InputSource {
  void dificultad;
  let contador = 0;
  return (state, player) => {
    const yo = player === 1 ? state.p1 : state.p2;
    const otro = player === 1 ? state.p2 : state.p1;
    const dx = otro.x - yo.x;
    if (Math.abs(dx) > ALCANCE) {
      contador = 0;
      return { ...NEUTRAL_INPUT, left: dx < 0, right: dx > 0 };
    }
    const pega = contador % CADENCIA === 0;
    contador += 1;
    return pega ? { ...NEUTRAL_INPUT, punchLight: true } : NEUTRAL_INPUT;
  };
}
