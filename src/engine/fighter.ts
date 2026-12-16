/**
 * Luchador: máquina de estados (S7), frames de ataque y cajas (S8).
 *
 * `advanceFighter` muta el fighter interno que le pasa `step`; el snapshot público del estado
 * siempre es una copia, así que el estado devuelto nunca se modifica por detrás del llamador.
 */

import { boxesInWorld, boxesInWorldFor, type Rect } from './boxes';
import {
  BACKWARD_SPEED,
  BASE_HEALTH,
  GRAVITY,
  GROUND_FRICTION,
  GUARD_BREAK_MAX_HITS,
  GUARD_PER_STAMINA,
  HEALTH_PER_STAMINA,
  HIT_CONFIRM_WINDOW,
  JUMP_SPEED,
  PUSHBOX_HALF_WIDTH,
  STAGE_HALF_WIDTH,
  WALK_SPEED,
} from './constants';
import type {
  AttackData,
  AttackSlot,
  Box,
  FighterDefinition,
  FighterSnapshot,
  FighterState,
  GuardMeter,
  InputFrame,
  PushBox,
} from './types';

/** Ranuras de ataque, orden de prioridad cuando se aprietan varios botones a la vez. */
export const ATTACK_SLOTS: readonly AttackSlot[] = [
  'punch_light',
  'punch_heavy',
  'kick_light',
  'kick_heavy',
  'crouch_punch',
  'crouch_kick',
  'grab',
  'special',
];

const GROUND_ORDER: readonly AttackSlot[] = [
  'special',
  'grab',
  'punch_heavy',
  'kick_heavy',
  'punch_light',
  'kick_light',
];
const CROUCH_ORDER: readonly AttackSlot[] = ['crouch_punch', 'crouch_kick', 'grab', 'special'];
const AIR_ORDER: readonly AttackSlot[] = ['punch_heavy', 'kick_heavy', 'punch_light', 'kick_light'];

/** Campos internos mutables del luchador (el snapshot público es readonly). */
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export interface Fighter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: -1 | 1;
  state: FighterState;
  stateTicks: number;
  health: number;
  maxHealth: number;
  hitstun: number;
  blockstun: number;
  guard: Mutable<GuardMeter>;
  guardBreakTicks: number;
  recovery: number;
  airborne: boolean;
  attackSlot: AttackSlot | null;
  attackTick: number;
  activeAttackId: string | null;
  comboCount: number;
  consumedSegments: number[];
  hitConfirmTicks: number;
  pushBox: Mutable<PushBox>;
  walkSpeed: number;
  jumpSpeed: number;
  gravity: number;
  grabTick: number;
  /** Tramos de hitbox ya consumidos por el ataque en curso. */
  consumed: Set<number>;
}

export interface ArenaBounds {
  readonly halfWidth: number;
  readonly gravity: number;
}

export const defaultArena: ArenaBounds = { halfWidth: STAGE_HALF_WIDTH, gravity: GRAVITY };

export const KNOCKDOWN_TICKS = 45;
export const GETUP_TICKS = 25;

/** Vida, guardia y caja del luchador a partir de su definición (S9/S11). */
export const createFighter = (
  def: FighterDefinition,
  x: number,
  facing: -1 | 1,
  arena: ArenaBounds = defaultArena,
): Fighter => {
  const stamina = def.stats.stamina;
  const maxHealth = BASE_HEALTH + stamina * HEALTH_PER_STAMINA;
  const guardMax = 100 + stamina * GUARD_PER_STAMINA;
  const guard: GuardMeter = {
    value: guardMax,
    max: guardMax,
    broken: false,
    breakTicks: 0,
    breakThreshold: Math.max(1, Math.ceil(guardMax / GUARD_BREAK_MAX_HITS)),
    crouching: false,
  };
  const pushBox: PushBox = {
    halfWidth: def.pushboxHalfWidth ?? PUSHBOX_HALF_WIDTH,
    height: def.pushboxHeight ?? 1.6,
  };
  const speed = def.stats.speed;
  return {
    x,
    y: 0,
    vx: 0,
    vy: 0,
    facing,
    state: 'idle',
    stateTicks: 0,
    health: maxHealth,
    maxHealth,
    hitstun: 0,
    blockstun: 0,
    guard,
    guardBreakTicks: 0,
    recovery: 0,
    airborne: false,
    attackSlot: null,
    attackTick: 0,
    activeAttackId: null,
    comboCount: 0,
    consumedSegments: [],
    hitConfirmTicks: 0,
    pushBox,
    walkSpeed: def.walkSpeed ?? WALK_SPEED * (0.6 + speed / 12.5),
    jumpSpeed: def.jumpSpeed ?? JUMP_SPEED * (0.6 + (def.stats.agility ?? speed) / 12.5),
    gravity: def.gravity ?? arena.gravity,
    grabTick: 0,
    consumed: new Set(),
  };
};
export const cloneFighter = (f: Fighter): Fighter => ({
  ...f,
  guard: { ...f.guard },
  pushBox: { ...f.pushBox },
  consumedSegments: [...f.consumedSegments],
  consumed: new Set(f.consumed),
});

/** Copia pública del luchador (la que ve el consumidor de `step`). */
export const fighterSnapshot = (f: Fighter): FighterSnapshot => ({
  x: f.x,
  y: f.y,
  vx: f.vx,
  vy: f.vy,
  facing: f.facing,
  state: f.state,
  stateTicks: f.stateTicks,
  health: f.health,
  maxHealth: f.maxHealth,
  hitstun: f.hitstun,
  blockstun: f.blockstun,
  guard: { ...f.guard },
  guardBreakTicks: f.guardBreakTicks,
  recovery: f.recovery,
  airborne: f.airborne,
  attackSlot: f.attackSlot,
  attackTick: f.attackTick,
  activeAttackId: f.activeAttackId,
  comboCount: f.comboCount,
  consumedSegments: [...f.consumedSegments],
  hitConfirmTicks: f.hitConfirmTicks,
  pushBox: { ...f.pushBox },
  walkSpeed: f.walkSpeed,
  jumpSpeed: f.jumpSpeed,
  gravity: f.gravity,
  grabTick: f.grabTick,
});

const enterState = (f: Fighter, state: FighterState): void => {
  if (f.state === state) return;
  f.state = state;
  f.stateTicks = 0;
};

/** Fase del ataque en el tick `attackTick` (0 = frame de inicio). */
export const attackPhase = (
  frames: { startup: number; active: number; recovery: number },
  attackTick: number,
): 'startup' | 'active' | 'recovery' | null => {
  if (attackTick < frames.startup) return 'startup';
  if (attackTick < frames.startup + frames.active) return 'active';
  if (attackTick < frames.startup + frames.active + frames.recovery) return 'recovery';
  return null;
};

export const currentAttack = (f: Fighter, def: FighterDefinition): AttackData | null =>
  f.attackSlot === null ? null : (def.attacks[f.attackSlot] ?? null);

/** Tramo de hitbox activo en este tick, o -1. */
export const activeSegmentIndex = (attack: AttackData, attackTick: number): number => {
  for (let i = 0; i < attack.hitboxes.length; i++) {
    const fb = attack.hitboxes[i]!;
    if (attackTick >= fb.from && attackTick <= fb.to) return i;
  }
  return -1;
};

/**
 * Tramo de ataque que puede conectar ahora (S8: un golpe toca una sola vez).
 * Devuelve -1 si el tramo activo ya fue consumido por este ataque.
 */
export const hitSegmentIndex = (f: Fighter, def: FighterDefinition): number => {
  const attack = currentAttack(f, def);
  if (attack === null) return -1;
  // Un ataque ya tocó (golpe, bloqueo o aire): no vuelve a contar en este ataque.
  if (f.consumed.size > 0) return -1;
  // Solo en fase activa: una hitbox mal declarada fuera de la ventana no pega.
  if (attackPhase(attack.frames, f.attackTick) !== 'active') return -1;
  return activeSegmentIndex(attack, f.attackTick);
};

export const markSegmentConsumed = (f: Fighter, seg: number): void => {
  f.consumed.add(seg);
  f.consumedSegments = [...f.consumed];
  f.hitConfirmTicks = HIT_CONFIRM_WINDOW;
};

export const resetHitConfirm = (f: Fighter): void => {
  f.hitConfirmTicks = 0;
  f.consumedSegments = [];
};

/** Se puede golpear a un luchador parado, agachado, en el aire o aturdido (S7/S8). */
export const canBeHit = (f: Fighter): boolean =>
  f.state !== 'ko' && f.state !== 'knockdown' && f.state !== 'getup';

/** Guardia alta (parada) o baja (agachado); con la guardia rota no se bloquea nada. */
/** Solo se bloquea en guardia (parado o agachado); atacar, saltar o estar aturdido no bloquea. */
export const canBlock = (f: Fighter): boolean =>
  f.guardBreakTicks <= 0 && !f.guard.broken && (f.state === 'block' || f.state === 'crouch');

export const blockIsLow = (f: Fighter): boolean =>
  f.state === 'crouch' || (f.state === 'block' && f.guard.crouching === true);

/** Hurtbox del luchador en coordenadas de mundo, espejada por `facing`. */
export const hurtboxesWorld = (f: Fighter, def: FighterDefinition): Rect[] => {
  const custom = def.hurtboxes?.[f.state];
  const source = custom && custom.length > 0 ? custom : undefined;
  if (source) return boxesInWorld(source, f.x, f.y, f.facing);
  const fallback = DEFAULT_HURTBOXES_FOR[f.state];
  return boxesInWorld(fallback, f.x, f.y, f.facing);
};

/** Hitboxes activas del ataque en curso, en coordenadas de mundo. */
export const activeHitboxesWorld = (f: Fighter, def: FighterDefinition): Rect[] => {
  const attack = currentAttack(f, def);
  if (attack === null) return [];
  return boxesInWorldFor(attack.hitboxes, f.attackTick, f.x, f.y, f.facing);
};

const DEFAULT_HURTBOXES_FOR: Record<FighterState, readonly Box[]> = {
  idle: [{ x: -0.3, y: 0, w: 0.6, h: 1.6 }],
  walk: [{ x: -0.32, y: 0, w: 0.64, h: 1.6 }],
  crouch: [{ x: -0.36, y: 0, w: 0.72, h: 0.85 }],
  jump: [{ x: -0.3, y: 0.15, w: 0.6, h: 1.25 }],
  block: [{ x: -0.34, y: 0, w: 0.66, h: 1.6 }],
  attack: [{ x: -0.32, y: 0, w: 0.64, h: 1.55 }],
  hit: [{ x: -0.36, y: 0, w: 0.7, h: 1.5 }],
  knockdown: [{ x: -0.6, y: 0, w: 1.2, h: 0.35 }],
  getup: [{ x: -0.4, y: 0, w: 0.8, h: 0.8 }],
  ko: [{ x: -0.65, y: 0, w: 1.3, h: 0.35 }],
};

/** Auto-giro hacia el rival; no se gira en el aire ni a mitad de ataque. */
export const updateFacing = (f: Fighter, opponentX: number): void => {
  if (f.y > 0 || f.attackSlot !== null || f.hitstun > 0) return;
  const next: -1 | 1 = opponentX >= f.x ? 1 : -1;
  if (next !== f.facing) f.facing = next;
};

const edge = (now: boolean, before: boolean): boolean => now && !before;
const dir = (input: InputFrame): number => (input.right ? 1 : 0) - (input.left ? 1 : 0);

/** Slot elegido por los botones presionados en este tick, o null. */
export const chooseAttackSlot = (
  f: Fighter,
  def: FighterDefinition,
  input: InputFrame,
  prev: InputFrame,
): AttackSlot | null => {
  if (f.hitstun > 0 || f.blockstun > 0 || f.attackSlot !== null) return null;
  const crouching = input.down && f.y === 0;
  const order = f.y > 0 ? AIR_ORDER : crouching ? CROUCH_ORDER : GROUND_ORDER;
  for (const slot of order) {
    if (!hasAttack(def, slot)) continue;
    if (pressedSlot(slot, input, prev)) return slot;
  }
  return null;
};

const hasAttack = (def: FighterDefinition, slot: AttackSlot): boolean => def.attacks[slot] != null;

const pressedSlot = (slot: AttackSlot, input: InputFrame, prev: InputFrame): boolean => {
  switch (slot) {
    case 'punch_light':
      return edge(input.punchLight, prev.punchLight);
    case 'punch_heavy':
      return edge(input.punchHeavy, prev.punchHeavy);
    case 'kick_light':
      return edge(input.kickLight, prev.kickLight);
    case 'kick_heavy':
      return edge(input.kickHeavy, prev.kickHeavy);
    case 'crouch_punch':
      return input.down && edge(input.punchLight, prev.punchLight);
    case 'crouch_kick':
      return input.down && edge(input.kickLight, prev.kickLight);
    case 'grab':
      return edge(input.grab, prev.grab);
    case 'special':
      return input.block && edge(input.kickHeavy, prev.kickHeavy);
  }
};

export const beginAttack = (f: Fighter, slot: AttackSlot): void => {
  f.attackSlot = slot;
  f.attackTick = 0;
  f.activeAttackId = slot;
  f.consumed.clear();
  f.consumedSegments = [];
  f.hitConfirmTicks = 0;
  f.grabTick = 0;
  f.blockstun = 0;
  f.vx = 0;
  enterState(f, 'attack');
};

const endAttack = (f: Fighter): void => {
  f.attackSlot = null;
  f.attackTick = 0;
  f.activeAttackId = null;
  f.grabTick = 0;
  f.recovery = 0;
  f.consumed.clear();
  f.consumedSegments = [];
  f.hitConfirmTicks = 0;
};

/** Un tick de vida del luchador, sin interacción con el rival. */
export const advanceFighter = (
  f: Fighter,
  def: FighterDefinition,
  input: InputFrame,
  prev: InputFrame,
  arena: ArenaBounds,
): void => {
  f.stateTicks += 1;
  f.hitstun = Math.max(0, f.hitstun - 1);
  f.blockstun = Math.max(0, f.blockstun - 1);
  f.recovery = Math.max(0, f.recovery - 1);
  if (f.hitConfirmTicks > 0) {
    f.hitConfirmTicks = Math.max(0, f.hitConfirmTicks - 1);
    if (f.hitConfirmTicks === 0) f.consumedSegments = [];
  }
  if (f.guardBreakTicks > 0) {
    f.guardBreakTicks = Math.max(0, f.guardBreakTicks - 1);
    if (f.guardBreakTicks === 0) {
      f.guard.broken = false;
      f.guard.value = f.guard.max;
    }
  }

  if (f.state === 'ko') {
    applyGravity(f, arena);
    return;
  }
  if (f.state === 'knockdown') {
    applyGravity(f, arena);
    if (f.stateTicks >= KNOCKDOWN_TICKS) enterState(f, 'getup');
    return;
  }
  if (f.state === 'getup') {
    applyGravity(f, arena);
    if (f.stateTicks >= GETUP_TICKS) enterState(f, 'idle');
    return;
  }
  if (f.state === 'hit') {
    applyFriction(f);
    applyGravity(f, arena);
    if (f.hitstun === 0 && f.y === 0) {
      enterState(f, 'idle');
      f.comboCount = 0;
    }
    return;
  }

  const attack = currentAttack(f, def);
  if (attack !== null) {
    f.attackTick += 1;
    if (f.attackSlot === 'grab') f.grabTick += 1;
    applyFriction(f);
    applyGravity(f, arena);
    if (attackPhase(attack.frames, f.attackTick) === null) {
      endAttack(f);
      enterState(f, 'idle');
    }
    return;
  }

  if (f.blockstun > 0) {
    applyFriction(f);
    applyGravity(f, arena);
    if (f.blockstun === 0 && f.state === 'block' && !input.block) enterState(f, 'idle');
    return;
  }

  const slot = chooseAttackSlot(f, def, input, prev);
  if (slot !== null) {
    beginAttack(f, slot);
  } else {
    applyMovement(f, input);
  }
  applyGravity(f, arena);
  if (f.attackSlot === null && f.hitstun === 0) f.guard.crouching = f.state === 'crouch';
};

const applyFriction = (f: Fighter): void => {
  if (f.y > 0) return;
  f.vx *= GROUND_FRICTION;
  if (Math.abs(f.vx) < 0.0005) f.vx = 0;
};

/** Gravedad, piso y límites del escenario (X ∈ [-5, 5] menos la caja de empuje). */
const applyGravity = (f: Fighter, arena: ArenaBounds): void => {
  const gravity = f.gravity ?? arena.gravity;
  f.x += f.vx;
  if (f.y > 0 || f.vy > 0) {
    f.vy -= gravity;
    f.y += f.vy;
    f.airborne = true;
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      f.airborne = false;
      if (f.state === 'jump') enterState(f, 'idle');
    }
  } else {
    f.y = 0;
    f.vy = 0;
    f.airborne = false;
  }
  const limit = arena.halfWidth - f.pushBox.halfWidth;
  if (f.x < -limit) f.x = -limit;
  if (f.x > limit) f.x = limit;
};

/** Caminar, agacharse, saltar y bloquear (S7). Direcciones absolutas de pantalla. */
const applyMovement = (f: Fighter, input: InputFrame): void => {
  if (f.y > 0) return; // sin control aéreo direccional: el impulso del salto se conserva
  if (f.hitstun > 0) return;
  const d = dir(input);
  if (input.down) {
    f.vx = 0;
    enterState(f, 'crouch');
    return;
  }
  if (input.up) {
    f.vy = f.jumpSpeed;
    f.y = 0.0001;
    f.airborne = true;
    f.vx = d * f.walkSpeed * 0.5;
    enterState(f, 'jump');
    return;
  }
  if (input.block) {
    f.vx = 0;
    enterState(f, 'block');
    f.guard.crouching = false;
    return;
  }
  if (d !== 0) {
    const forward = d === f.facing;
    const speed = forward ? f.walkSpeed : f.walkSpeed * (BACKWARD_SPEED / WALK_SPEED);
    f.vx = d * speed;
    enterState(f, 'walk');
    return;
  }
  f.vx = 0;
  enterState(f, 'idle');
};

/** Daño escalado por `strength` (S9): 5 = 1x, 10 = 1.5x, 1 = 0.6x. */
export const strengthScale = (def: FighterDefinition): number =>
  1 + ((def.stats.strength ?? def.stats.power ?? 5) - 5) * 0.1;
