/**
 * Controles por modo: qué tecla hace qué para cada jugador y cómo se muestran en la ayuda.
 *
 * De a dos en un teclado, J1 usa la izquierda (WASD + R T F G) y J2 la derecha (flechas + los
 * mismos U I J K de siempre, o el teclado numérico). Ninguna tecla se repite entre los dos.
 */
import { KEYBOARD_MAP } from '../engine/input';
import type { InputFrame } from '../engine/types';
import type { Modo } from './flujo';
import type { Mapa } from './teclado';

/** Botones del joystick como si fueran teclas: `mandos.ts` los manda con estos nombres. */
export const codigoDeMando = (campo: keyof InputFrame): string => `Mando:${campo}`;

const MANDO: Mapa = Object.fromEntries(
  (
    [
      'left',
      'right',
      'up',
      'down',
      'block',
      'punchLight',
      'punchHeavy',
      'kickLight',
      'kickHeavy',
      'grab',
    ] as const
  ).map((campo) => [codigoDeMando(campo), campo]),
);

const J1_DE_A_DOS: Mapa = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  Space: 'block',
  KeyF: 'punchLight',
  KeyG: 'punchHeavy',
  KeyR: 'kickLight',
  KeyT: 'kickHeavy',
  KeyH: 'grab',
};

const J2_DE_A_DOS: Mapa = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyL: 'block',
  KeyJ: 'punchLight',
  KeyK: 'punchHeavy',
  KeyU: 'kickLight',
  KeyI: 'kickHeavy',
  KeyO: 'grab',
  Numpad0: 'block',
  Numpad1: 'punchLight',
  Numpad2: 'punchHeavy',
  Numpad4: 'kickLight',
  Numpad5: 'kickHeavy',
  Numpad3: 'grab',
};

/** Mapa de cada jugador según el modo, con el joystick incluido. */
export function mapaDe(modo: Modo, jugador: 1 | 2): Mapa {
  if (modo !== 'dos') return { ...KEYBOARD_MAP, ...MANDO };
  return { ...(jugador === 1 ? J1_DE_A_DOS : J2_DE_A_DOS), ...MANDO };
}

/** Teclas del X-ray para el cartel de la barra llena. */
export function teclasXray(modo: Modo, jugador: 1 | 2): string {
  return modo === 'dos' && jugador === 1 ? 'G + T' : 'K + I';
}

/** Cómo se llama cada jugador en el HUD. */
export function etiquetaDe(modo: Modo, jugador: 1 | 2, dificultad: string): string {
  if (modo === 'dos') return `J${jugador}`;
  if (jugador === 1) return 'VOS';
  return modo === 'practica' ? 'MUÑECO' : `CPU · ${dificultad.toUpperCase()}`;
}

/** Acción, J1, J2 y joystick. */
export const AYUDA_DE_A_DOS: readonly (readonly [string, string, string, string])[] = [
  ['Moverse', 'A D', '← →', 'Stick o cruceta'],
  ['Correr / esquivar', 'D D / A A', '→ → / ← ←', 'Dos toques'],
  ['Saltar / agacharse', 'W / S', '↑ / ↓', 'Arriba / abajo'],
  ['Puño / fuerte', 'F / G', 'J / K · 1 / 2', 'X / Y'],
  ['Patada / fuerte', 'R / T', 'U / I · 4 / 5', 'A / B'],
  ['Bloquear', 'Espacio o atrás', 'L · 0 o atrás', 'RB'],
  ['Objeto', 'H', 'O · 3', 'LB'],
  ['X-ray', 'G + T', 'K + I · 2 + 5', 'RT'],
  ['Pausa', 'Esc', 'Esc', 'Start'],
];
