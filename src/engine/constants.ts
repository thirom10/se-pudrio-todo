/**
 * Constantes del motor y helpers de conversión de unidades.
 *
 * Unidades internas: metros y ticks (60 por segundo). `TICKS_PER_SECOND` vive en el contrato
 * compartido (`src/engine/types.ts`) y se re-exporta acá para el resto del motor.
 */

import { TICKS_PER_SECOND } from './types';

export { TICKS_PER_SECOND };

export const secondsToTicks = (seconds: number): number => Math.round(seconds * TICKS_PER_SECOND);
export const ticksToSeconds = (ticks: number): number => ticks / TICKS_PER_SECOND;

/** Metros de vida sin depender de stats. */
export const BASE_HEALTH = 100;
/** Vida adicional por punto de `stamina` (S9: la stamina afecta la vida máxima). */
export const HEALTH_PER_STAMINA = 5;

/** Escenario X ∈ [-5, 5] (S11). */
export const STAGE_HALF_WIDTH = 5;
/** Media caja de empuje por defecto: los luchadores no se atraviesan. */
export const PUSHBOX_HALF_WIDTH = 0.4;
/** Distancia máxima del agarre, medida entre bordes de caja de empuje. */
export const GRAB_RANGE = 0.6;
/** Metros por tick de caminata hacia adelante (referencia del stat `speed` = 5). */
export const WALK_SPEED = 0.06;
/** Caminata hacia atrás: `BACKWARD_SPEED / WALK_SPEED` es la fracción de velocidad. */
export const BACKWARD_SPEED = 0.045;
/** Impulso vertical inicial en m/tick (referencia del stat `speed`). */
export const JUMP_SPEED = 0.35;
/** Gravedad en m/tick². */
export const GRAVITY = 0.02;
/** Altura mínima de una hitbox para que un agachado la esquive (golpes `high`). */
export const HIGH_THRESHOLD = 0.9;

/** Round de 99 segundos (S11). */
export const ROUND_SECONDS = 99;
export const ROUND_TICKS = secondsToTicks(ROUND_SECONDS);
/** Ticks de pausa tras el `round_end` antes de resetear el round siguiente. */
export const ROUND_TRANSITION_TICKS = 40;

/** Ventana en ticks en la que el defensor escapa del agarre pulsando su botón de agarre. */
export const GRAB_ESCAPE_WINDOW = 12;
/** Ticks en los que un tramo de hitbox consumado sigue perteneciendo al mismo golpe. */
export const HIT_CONFIRM_WINDOW = 6;

/** Chip damage: quien bloquea siempre pierde ~25% del daño del golpe (S13). */
export const CHIP_RATIO = 0.25;
/** Puntos de guardia por punto de `stamina`. */
export const GUARD_PER_STAMINA = 5;
/** Desgaste de guardia base, para un golpe de daño 8. */
export const GUARD_CHIP = 22;
/** Bloqueos seguidos que rompen la guardia (`threshold = max / GUARD_BREAK_MAX_HITS`). */
export const GUARD_BREAK_MAX_HITS = 5;
/** Ticks de guardia rota: recibe golpes llenos y al terminar se regenera sola. */
export const GUARD_BREAK_STUN = 72;

/** Piso del scaling de daño en combos largos (S9). */
export const COMBO_DAMAGE_FLOOR = 0.3;
/** Multiplicador de daño del contraataque (el rival estaba en frames de inicio). */
export const COUNTER_MULT = 1.25;

/** Daño de un throw cuando el slot `grab` no define daño propio. */
export const THROW_DAMAGE = 12;
/** Empuje de un throw exitoso, en metros. */
export const THROW_PUSHBACK = 1.2;
/** Fricción horizontal por tick en el suelo. */
export const GROUND_FRICTION = 0.8;
/**
 * Fracción de `attack.pushback` que se inyecta como velocidad: con `GROUND_FRICTION`
 * el desplazamiento total suma ~1x el pushback en metros.
 */
export const PUSHBACK_IMPULSE = 1 - GROUND_FRICTION;

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

/** Redondeo determinístico de daño: un golpe que hace daño nunca es 0. */
export const roundDamage = (raw: number): number => (raw <= 0 ? 0 : Math.max(1, Math.round(raw)));
