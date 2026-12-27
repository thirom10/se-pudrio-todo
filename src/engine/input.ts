/**
 * Entrada abstracta (S10): `InputFrame` es la única entrada del motor.
 *
 * Acá no se toca el DOM: la tabla de teclado es una constante y las funciones reciben sets de
 * códigos de tecla o objetos ya armados. UI/replays/IA producen `InputFrame` y nada más.
 */

import { NEUTRAL_INPUT } from './types';
import type { InputFrame } from './types';

export { NEUTRAL_INPUT };

/** Flancos de subida por campo: `pressed` = activado en este tick, `released` = soltado. */
export interface InputEdges {
  readonly left: boolean;
  readonly right: boolean;
  readonly up: boolean;
  readonly down: boolean;
  readonly block: boolean;
  readonly punchLight: boolean;
  readonly punchHeavy: boolean;
  readonly kickLight: boolean;
  readonly kickHeavy: boolean;
  readonly grab: boolean;
  /** Alguno de los botones de ataque (punch/kick) pasó a presionado. */
  readonly anyAttack: boolean;
}

const ATTACK_FIELDS = ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy'] as const;

/** Comparación tick a tick de los campos de `InputFrame`. */
export const inputEdges = (current: InputFrame, previous: InputFrame): InputEdges => {
  const pressed = (key: keyof InputFrame): boolean => !!current[key] && !previous[key];
  return {
    left: pressed('left'),
    right: pressed('right'),
    up: pressed('up'),
    down: pressed('down'),
    block: pressed('block'),
    punchLight: pressed('punchLight'),
    punchHeavy: pressed('punchHeavy'),
    kickLight: pressed('kickLight'),
    kickHeavy: pressed('kickHeavy'),
    grab: pressed('grab'),
    anyAttack: ATTACK_FIELDS.some((key) => pressed(key)),
  };
};

/** `released` de cada campo (útil para animaciones y para soltar un bloqueo). */
export const releasedEdges = (current: InputFrame, previous: InputFrame): InputEdges => {
  const pressed = (key: keyof InputFrame): boolean => !current[key] && !!previous[key];
  return {
    left: pressed('left'),
    right: pressed('right'),
    up: pressed('up'),
    down: pressed('down'),
    block: pressed('block'),
    punchLight: pressed('punchLight'),
    punchHeavy: pressed('punchHeavy'),
    kickLight: pressed('kickLight'),
    kickHeavy: pressed('kickHeavy'),
    grab: pressed('grab'),
    anyAttack: ATTACK_FIELDS.some((key) => pressed(key)),
  };
};

export const anyAttackPressed = (edges: Pick<InputEdges, 'anyAttack'>): boolean => edges.anyAttack;

/** Los cuatro botones de golpe, para mapeos de gamepad o debug. */
export const ATTACK_BUTTONS: readonly (keyof InputFrame)[] = ATTACK_BUTTON_KEYS();

function ATTACK_BUTTON_KEYS(): (keyof InputFrame)[] {
  return ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy'];
}

export const attackButtonPressed = (edges: InputEdges): boolean =>
  edges.punchLight || edges.punchHeavy || edges.kickLight || edges.kickHeavy;

/**
 * Tabla de teclado (docs/PLAN.md): A/D mover, W saltar, S agachar, L bloquear,
 * J/K puño ligero/fuerte, U/I patada ligera/fuerte, H agarre, Q relevo (por equipos).
 * `e.code` de KeyboardEvent; distribución QWERTY.
 */
export const KEYBOARD_MAP: Readonly<Record<string, keyof InputFrame>> = Object.freeze({
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyL: 'block',
  KeyJ: 'punchLight',
  KeyK: 'punchHeavy',
  KeyU: 'kickLight',
  KeyI: 'kickHeavy',
  KeyH: 'grab',
  KeyQ: 'tag',
  // Pelea 3D: al fondo y al frente.
  KeyE: 'sideIn',
  KeyC: 'sideOut',
});

/** Conjunto inmutable de campos que produce la tabla (para keysSet de la UI). */
export const keyCodesPressed = (codes: Iterable<string>): Set<keyof InputFrame> => {
  const out = new Set<keyof InputFrame>();
  for (const code of codes) {
    const field = KEYBOARD_MAP[code];
    if (field) out.add(field);
  }
  return out;
};

/** Input de un tick a partir de las teclas presionadas; `map` cambia según el jugador. */
export const inputFromKeyCodes = (
  codes: Iterable<string>,
  map: Readonly<Record<string, keyof InputFrame>> = KEYBOARD_MAP,
): InputFrame => {
  const input: { -readonly [K in keyof InputFrame]: InputFrame[K] } = {
    left: false,
    right: false,
    up: false,
    down: false,
    block: false,
    punchLight: false,
    punchHeavy: false,
    kickLight: false,
    kickHeavy: false,
    grab: false,
  };
  for (const code of codes) {
    const field = map[code];
    if (field) input[field] = true;
  }
  return input;
};

export const isAttackCode = (code: string): boolean => {
  const field = KEYBOARD_MAP[code];
  return field !== undefined && (ATTACK_FIELDS as readonly string[]).includes(field);
};
