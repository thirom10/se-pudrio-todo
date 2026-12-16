/**
 * Contrato compartido del motor de pelea.
 *
 * TypeScript puro: sin React ni Three. Lo usan el motor (`src/engine/`) y las fichas de
 * personaje (`src/characters/`). Cambios aditivos están bien; renombrar o quitar campos rompe
 * a las fichas.
 *
 * Unidades: distancias en metros, tiempo en ticks de simulación (60 por segundo).
 * Las cajas se miden desde el origen del luchador (los pies), mirando hacia la derecha:
 * `x` crece hacia adelante y `y` hacia arriba. El motor las espeja cuando el luchador mira a la izquierda.
 */

/** Paso fijo de simulación. */
export const TICKS_PER_SECOND = 60;

export type FighterState =
  'idle' | 'walk' | 'crouch' | 'jump' | 'block' | 'attack' | 'hit' | 'knockdown' | 'getup' | 'ko';

/** Rectángulo relativo al luchador. `x`,`y` es la esquina inferior trasera. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Duración en ticks de cada fase de un ataque. */
export interface AttackFrames {
  readonly startup: number;
  readonly active: number;
  readonly recovery: number;
}

/** Caja activa entre dos ticks del ataque (contados desde 0 al empezar el ataque, `to` inclusive). */
export interface FrameBox {
  readonly from: number;
  readonly to: number;
  readonly box: Box;
}

/** Ranuras de ataque; coinciden con los nombres de animación de docs/ARTE.md. */
export type AttackSlot =
  | 'punch_light'
  | 'punch_heavy'
  | 'kick_light'
  | 'kick_heavy'
  | 'crouch_punch'
  | 'crouch_kick'
  | 'grab'
  | 'special';

/** Altura del golpe: `low` se bloquea agachado, `high` se esquiva agachado. */
export type AttackLevel = 'high' | 'mid' | 'low';

export interface AttackData {
  readonly frames: AttackFrames;
  /** Daño base en puntos de vida (la vida base de un luchador es 100). */
  readonly damage: number;
  /** Empuje en metros aplicado al rival al conectar. */
  readonly pushback: number;
  /** Ticks que el rival queda aturdido si lo recibe. */
  readonly hitstun: number;
  /** Ticks que el rival queda bloqueando si lo bloquea. */
  readonly blockstun: number;
  readonly level: AttackLevel;
  /** Golpe fuerte: más lento, más daño, más empuje y más castigable si lo bloquean. */
  readonly heavy: boolean;
  /** Si conecta, tira al rival al piso. */
  readonly knockdown?: boolean;
  /** Hitboxes por frame; deben caer dentro de la fase activa. */
  readonly hitboxes: readonly FrameBox[];
  /** Hurtboxes propias durante el ataque; si faltan se usan las del estado. */
  readonly hurtboxes?: readonly FrameBox[];
}

/** Stats en escala 1 a 10 (5 = promedio). */
export interface FighterStats {
  /** Velocidad de caminata y salto. */
  readonly speed: number;
  /** Multiplicador de daño. */
  readonly strength: number;
  /** Vida máxima y resistencia de la guardia. */
  readonly stamina: number;
}

/** Lo que el motor necesita de un personaje. Las fichas lo producen. */
export interface FighterDefinition {
  readonly id: string;
  readonly stats: FighterStats;
  readonly attacks: Readonly<Record<AttackSlot, AttackData>>;
}

/**
 * Entrada abstracta de un tick. Teclado, joystick, IA o red producen exactamente esto.
 * Direcciones absolutas (izquierda/derecha de pantalla), no relativas al luchador.
 */
export interface InputFrame {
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
}

export const NEUTRAL_INPUT: InputFrame = Object.freeze({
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
});
