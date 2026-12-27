/**
 * Luchador: máquina de estados (S7), frames de ataque y cajas (S8).
 *
 * `advanceFighter` muta el fighter interno que le pasa `step`; el snapshot público del estado
 * siempre es una copia, así que el estado devuelto nunca se modifica por detrás del llamador.
 */

import { AIR_LANDING_TICKS, ataqueAereo } from './aire';
import { boxesInWorld, boxesInWorldFor, type Rect } from './boxes';
import {
  BACKDASH_FACTOR,
  BACKDASH_SAFE_TICKS,
  BACKDASH_TICKS,
  BACKWARD_SPEED,
  CRASH_SPEED,
  CHAIN_BUFFER_TICKS,
  INPUT_BUFFER_TICKS,
  CHAIN_CANCEL_RECOVERY_TICKS,
  CHAIN_STARTUP_SKIP,
  CHAIN_STEP,
  DASH_TAP_TICKS,
  DEFAULT_CHAINS,
  EASY_COMBO,
  EASY_STARTUP_SKIP,
  GETUP_ATTACK,
  GETUP_CHOICE_TICKS,
  GUARD_RESET_TICKS,
  ROLL_DISTANCE,
  ROLL_TICKS,
  XRAY_WHIFF_RECOVERY,
  XRAY_WINDOW_TICKS,
  BASE_HEALTH,
  GRAVITY,
  GROUND_FRICTION,
  GUARD_BREAK_MAX_HITS,
  GUARD_PER_STAMINA,
  HEALTH_PER_STAMINA,
  HIT_CONFIRM_WINDOW,
  HOP_SPEED,
  HOP_TICKS,
  JUMP_AGILITY_STEP,
  JUMP_FORWARD_FACTOR,
  JUMP_SPEED,
  PUSHBOX_HALF_WIDTH,
  RUN_FACTOR,
  RUN_MIN_TICKS,
  SIDESTEP_COMMIT_TICKS,
  SIDESTEP_DISTANCE,
  SIDESTEP_TICKS,
  RAM_ANGLE,
  SIDE_HOLD_TICKS,
  SIDE_TAP_TICKS,
  SIDE_WALK_FACTOR,
  STAGE_HALF_WIDTH,
  WALK_SPEED,
} from './constants';
import { faceTo, slide, stagger, FRONT_LINE } from './depth';
import type { Bump } from './depth';
import { isMeterFull } from './meter';
import {
  buttonPressed,
  motionMatchTick,
  pushMotion,
  relativeDirection,
  type RelativeDirection,
} from './motion';
import type {
  AttackData,
  AttackLevel,
  AttackSlot,
  Box,
  DepthArena,
  DepthPlace,
  FighterDefinition,
  FighterSnapshot,
  FighterState,
  FloorVector,
  GetupKind,
  GuardMeter,
  InputFrame,
  PushBox,
  SpecialInput,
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
  /** Barra de X-ray, 0 a 1 (S10). */
  meter: number;
  /** Ticks desde que arrancó el X-ray (cinemática o fallo), o null (S11/S12). */
  xrayTick: number | null;
  /** Pidió el X-ray este tick (K + I con la barra llena); `combat` decide si sale. */
  xrayRequest: boolean;
  /** Un fuerte apretado con la barra llena, esperando el otro botón dentro de la ventana. */
  xrayPending: { slot: 'punch_heavy' | 'kick_heavy'; ticks: number } | null;
  /** Botón guardado durante un ataque, esperando poder cancelar (S8). */
  chainBuffer: { slot: AttackSlot; ticks: number; pick?: number } | null;
  /** Golpe apretado mientras no podía pegar: sale apenas queda libre (issue #36). */
  inputBuffer: { slot: AttackSlot; ticks: number; pick: number | null } | null;
  /** Ranuras usadas en la cadena actual (no se repiten). */
  chainUsed: AttackSlot[];
  /** El ataque en curso conectó (golpe o bloqueo): habilita la cancelación. */
  chainConfirmed: boolean;
  /** Direcciones relativas de los últimos ticks, para el lector de secuencias (issue #7). */
  motionHistory: RelativeDirection[];
  /** Señal de este tick para que `step` emita `special`. */
  specialSignal: boolean;
  /** Lo están agarrando (llave en curso, issue #8). */
  grabbed: boolean;
  /** Ticks desde que conectó su llave, o null si no está agarrando a nadie. */
  holding: number | null;
  /** Objeto en la mano. */
  heldProp: string | null;
  /** Pedido de este tick para `step`: levantar o tirar un objeto. */
  propRequest: 'pickup' | 'throw_prop' | null;
  /** Cómo se está levantando (solo en `getup`). */
  getupKind: GetupKind | null;
  /** Elección hecha en los últimos ticks de la caída. */
  getupChoice: GetupKind | null;
  /** Dirección absoluta del rodar (-1 o 1). */
  rollDir: number;
  /** Señal de este tick para que `step` emita `getup`. */
  getupSignal: boolean;
  /** Ticks desde el último bloqueo (la guardia se llena tras `GUARD_RESET_TICKS`). */
  guardIdleTicks: number;
  /** Ticks seguidos sin recibir daño (práctica). */
  calmTicks: number;
  /** Índice en `def.extraSpecials` del especial extra en curso, o null. */
  extraSpecial: number | null;
  /** Id del especial en curso (`special` o el del extra), o null. */
  specialId: string | null;
  /**
   * Señal de este tick para que `step` suelte el proyectil del especial: el índice del extra, o -1
   * si es el de la ranura.
   */
  projectileSignal: number | null;
  /** Está en el piso por resbalarse en una mancha: se le puede pegar con un golpe bajo (OTG). */
  slipped: boolean;
  /** Agachado y cubriéndose: aprieta bloquear o atrás. */
  crouchGuard: boolean;
  /** El ataque en curso arrancó en el aire. */
  airAttack: boolean;
  /** Primer toque de una dirección (absoluta), esperando el segundo. */
  tap: { dir: number; ticks: number } | null;
  /** Doble toque hecho, esperando a quedar libre. */
  dashQueued: { dir: number; ticks: number } | null;
  /** Corriendo o esquivando para atrás; vale solo con `state: 'walk'`. */
  dash: { kind: 'run' | 'back' | 'side'; dir: number; ticks: number } | null;
  /** Ticks desde que despegó. */
  jumpTicks: number;
  /** Mantuvo arriba desde que despegó: si suelta antes de `HOP_TICKS`, el salto sale corto. */
  jumpHeld: boolean;
  /** El salto en curso es corto. */
  hop: boolean;
  /** El ataque en curso le pegó al rival (no cuenta si lo bloqueó). */
  hitLanded: boolean;
  /** Repitió el botón: apenas pegue, sigue el combo fácil. */
  easyQueued: boolean;
  /** Con qué liviano empezó el combo fácil y en qué paso va; `null` si encadena a mano. */
  easy: { from: AttackSlot; step: number } | null;
  /** Ticks sin que le puedan pegar: recién entró por un relevo. */
  safeTicks: number;
  /**
   * Pelea 3D (ver `depth.ts`): la línea sobre la que pelea, de largo 1. Ahí `x` y `z` son del mundo, y
   * `vx` va sobre la línea. `null` en la clásica, donde nada de lo que sigue se usa.
   */
  line: FloorVector | null;
  z: number;
  /** Velocidad de costado: + hacia el fondo, - hacia la cámara. */
  side: number;
  /** Toque corto de arriba (1, al fondo) o abajo (-1) que todavía puede ser un paso al costado. */
  sideTap: { dir: number; ticks: number } | null;
  /** Paso al costado pedido, esperando a quedar libre. */
  sideQueued: { dir: number; ticks: number } | null;
  /** El último paso al costado: si vuelve a apretar para el mismo lado y mantiene, sigue caminando. */
  sideLast: { dir: number; ticks: number } | null;
  /** Caminando de costado con arriba (1) o abajo (-1) apretado. */
  sideHeld: number;
  /** Hacia qué costado rueda al levantarse. */
  rollSide: number;
  /** Ya chocó contra algo en esta reacción: no le duele dos veces. */
  crashed: boolean;
  /** Señal de este tick para que `step` cobre el choque. */
  crashSignal: Crash | null;
  /** Señal de este tick: corriendo se llevó por delante este obstáculo. */
  ramSignal: string | null;
  /** Obstáculos a los que ya les pegó con el golpe que está tirando. */
  struck: readonly string[];
  /** Tiene algo contra la espalda (lo mira `step` al cerrar cada tick). */
  cornered: boolean;
}

/** Contra qué lo tiraron y a qué velocidad venía sobre su línea. */
export interface Crash {
  readonly id: string | null;
  readonly name: string;
  readonly vx: number;
}

/** Qué hace H este tick; lo decide `step` mirando al rival y los objetos. */
export type GrabAction = 'pickup' | 'throw_prop' | 'none';

export interface ArenaBounds {
  readonly halfWidth: number;
  readonly gravity: number;
  /** Solo en la pelea 3D: reemplaza a `halfWidth`. */
  readonly depth?: DepthArena | undefined;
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
  meter = 0,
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
    jumpSpeed:
      def.jumpSpeed ?? JUMP_SPEED * (1 + ((def.stats.agility ?? speed) - 5) * JUMP_AGILITY_STEP),
    gravity: def.gravity ?? arena.gravity,
    grabTick: 0,
    consumed: new Set(),
    meter: Math.min(1, Math.max(0, meter)),
    xrayTick: null,
    xrayRequest: false,
    xrayPending: null,
    chainBuffer: null,
    inputBuffer: null,
    chainUsed: [],
    chainConfirmed: false,
    motionHistory: [],
    specialSignal: false,
    grabbed: false,
    holding: null,
    heldProp: null,
    propRequest: null,
    getupKind: null,
    getupChoice: null,
    rollDir: 0,
    getupSignal: false,
    guardIdleTicks: 0,
    calmTicks: 0,
    extraSpecial: null,
    specialId: null,
    projectileSignal: null,
    slipped: false,
    crouchGuard: false,
    airAttack: false,
    tap: null,
    dashQueued: null,
    dash: null,
    jumpTicks: 0,
    jumpHeld: false,
    hop: false,
    hitLanded: false,
    easyQueued: false,
    easy: null,
    safeTicks: 0,
    line: arena.depth ? FRONT_LINE : null,
    z: 0,
    side: 0,
    sideTap: null,
    sideQueued: null,
    sideLast: null,
    sideHeld: 0,
    rollSide: 0,
    crashed: false,
    crashSignal: null,
    ramSignal: null,
    struck: [],
    cornered: false,
  };
};
export const cloneFighter = (f: Fighter): Fighter => ({
  ...f,
  guard: { ...f.guard },
  pushBox: { ...f.pushBox },
  consumedSegments: [...f.consumedSegments],
  consumed: new Set(f.consumed),
  xrayPending: f.xrayPending && { ...f.xrayPending },
  chainBuffer: f.chainBuffer && { ...f.chainBuffer },
  inputBuffer: f.inputBuffer && { ...f.inputBuffer },
  chainUsed: [...f.chainUsed],
  motionHistory: [...f.motionHistory],
  tap: f.tap && { ...f.tap },
  dashQueued: f.dashQueued && { ...f.dashQueued },
  dash: f.dash && { ...f.dash },
  sideTap: f.sideTap && { ...f.sideTap },
  sideQueued: f.sideQueued && { ...f.sideQueued },
  sideLast: f.sideLast && { ...f.sideLast },
});

/** Copia pública del luchador (la que ve el consumidor de `step`). */
export const fighterSnapshot = (f: Fighter, def: FighterDefinition): FighterSnapshot => ({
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
  meter: f.meter,
  xrayTick: f.xrayTick,
  getupKind: f.state === 'getup' ? f.getupKind : null,
  heldProp: f.heldProp,
  grabbed: f.grabbed,
  crouchGuard: f.state === 'crouch' && f.crouchGuard,
  airAttack: f.airAttack,
  dash: activeDash(f),
  dashTicks: activeDash(f) === null ? 0 : f.dash!.ticks,
  attackLevel: attackLevelOf(f, currentAttack(f, def)),
  specialId: f.state === 'attack' && f.attackSlot === 'special' ? f.specialId : null,
  ...(f.line ? { depth: depthPlace(f, f.line) } : {}),
});

/** Dónde está y para dónde mira en la pelea 3D. */
export const depthPlace = (f: Fighter, line: FloorVector): DepthPlace => ({
  z: f.z,
  look: { x: line.x * f.facing, z: line.z * f.facing },
  side: f.side,
  cornered: f.cornered,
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

export const currentAttack = (f: Fighter, def: FighterDefinition): AttackData | null => {
  if (f.state === 'getup' && f.getupKind === 'attack') return GETUP_ATTACK;
  if (f.attackSlot === 'special' && f.extraSpecial !== null) {
    const extra = def.extraSpecials?.[f.extraSpecial];
    if (extra) return extra.attack;
  }
  if (f.attackSlot === null) return null;
  const attack = def.attacks[f.attackSlot] ?? null;
  return attack !== null && f.airAttack ? ataqueAereo(attack, f.attackSlot) : attack;
};

/**
 * Altura del ataque en curso. Un golpe en salto pega de arriba (`overhead`) solo mientras baja de un
 * salto entero: subiendo o en un salto corto es medio, porque no daría tiempo a verlo.
 */
export function attackLevelOf(f: Fighter, attack: AttackData): AttackLevel;
export function attackLevelOf(f: Fighter, attack: AttackData | null): AttackLevel | null;
export function attackLevelOf(f: Fighter, attack: AttackData | null): AttackLevel | null {
  if (attack === null) return null;
  return attack.level === 'overhead' && (f.vy > 0 || f.hop) ? 'mid' : attack.level;
}

/** Doble toque en curso (`null` si le pegaron, atacó o saltó). */
const activeDash = (f: Fighter): 'run' | 'back' | 'side' | null =>
  f.state === 'walk' && f.dash !== null ? f.dash.kind : null;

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
export const canBeHit = (f: Fighter): boolean => {
  if (f.safeTicks > 0) return false;
  if (f.state === 'getup')
    // Solo el ataque al levantarse es golpeable, y recién desde que deja de ser startup.
    return f.getupKind === 'attack' && f.attackTick >= GETUP_ATTACK.frames.startup;
  // El esquive para atrás arranca sin que le puedan pegar.
  if (activeDash(f) === 'back' && f.dash!.ticks < BACKDASH_SAFE_TICKS) return false;
  return f.state !== 'ko' && f.state !== 'knockdown';
};

/**
 * Guardia alta (parado) o baja (agachado y cubriéndose: agacharse solo no alcanza). Con la guardia
 * rota no se bloquea nada; atacar, saltar o estar aturdido tampoco bloquea.
 */
export const canBlock = (f: Fighter): boolean =>
  f.guardBreakTicks <= 0 &&
  !f.guard.broken &&
  (f.state === 'block' || (f.state === 'crouch' && f.crouchGuard));

export const blockIsLow = (f: Fighter): boolean =>
  f.state === 'crouch' || (f.state === 'block' && f.guard.crouching === true);

/**
 * Hurtbox del luchador en coordenadas de mundo, espejada por `facing`. En la pelea 3D, `x` es dónde
 * queda sobre la línea del que pega.
 */
export const hurtboxesWorld = (f: Fighter, def: FighterDefinition, x = f.x): Rect[] => {
  const custom = def.hurtboxes?.[f.state];
  const source = custom && custom.length > 0 ? custom : undefined;
  if (source) return boxesInWorld(source, x, f.y, f.facing);
  const fallback = DEFAULT_HURTBOXES_FOR[f.state];
  return boxesInWorld(fallback, x, f.y, f.facing);
};

/** Hitboxes activas del ataque en curso, en coordenadas de mundo (`x`: como en `hurtboxesWorld`). */
export const activeHitboxesWorld = (f: Fighter, def: FighterDefinition, x = f.x): Rect[] => {
  const attack = currentAttack(f, def);
  if (attack === null) return [];
  return boxesInWorldFor(attack.hitboxes, f.attackTick, x, f.y, f.facing);
};

const DEFAULT_HURTBOXES_FOR: Record<FighterState, readonly Box[]> = {
  idle: [{ x: -0.3, y: 0, w: 0.6, h: 1.6 }],
  walk: [{ x: -0.32, y: 0, w: 0.64, h: 1.6 }],
  crouch: [{ x: -0.36, y: 0, w: 0.72, h: 0.85 }],
  jump: [{ x: -0.3, y: 0.15, w: 0.6, h: 1.25 }],
  block: [{ x: -0.34, y: 0, w: 0.66, h: 1.6 }],
  // Pegando o aturdido mide lo mismo que parado: más bajo, las patadas altas le pasaban por arriba y
  // no se podían usar para castigar ni para seguir un combo.
  attack: [{ x: -0.32, y: 0, w: 0.64, h: 1.6 }],
  hit: [{ x: -0.36, y: 0, w: 0.7, h: 1.6 }],
  knockdown: [{ x: -0.6, y: 0, w: 1.2, h: 0.35 }],
  getup: [{ x: -0.4, y: 0, w: 0.8, h: 0.8 }],
  ko: [{ x: -0.65, y: 0, w: 1.3, h: 0.35 }],
};

/** ¿Está suelto como para darse vuelta? No se gira en el aire ni a mitad de ataque. */
const canTurn = (f: Fighter): boolean =>
  !(f.y > 0 || f.attackSlot !== null || f.xrayTick !== null || f.hitstun > 0);

/** Auto-giro hacia el rival; no se gira en el aire ni a mitad de ataque. */
export const updateFacing = (f: Fighter, opponentX: number): void => {
  if (!canTurn(f)) return;
  const next: -1 | 1 = opponentX >= f.x ? 1 : -1;
  if (next !== f.facing) f.facing = next;
};

/** Lo mismo para cualquiera de las dos peleas: en la 3D, además, su línea apunta al rival. */
export const turnToRival = (f: Fighter, rival: Fighter, axis: FloorVector): void => {
  if (f.line === null) updateFacing(f, rival.x);
  else if (canTurn(f)) faceTo(f, rival, axis);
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
  if (motionSpecial(f, def, input, prev) !== null) return 'special';
  const order = f.y > 0 ? AIR_ORDER : crouching ? CROUCH_ORDER : GROUND_ORDER;
  for (const slot of order) {
    if (!hasAttack(def, slot) || (slot === 'special' && def.specialInput)) continue;
    if (pressedSlot(slot, input, prev)) return slot;
  }
  return null;
};

/**
 * Especial por secuencia (S1): tiene prioridad sobre el golpe normal del mismo botón.
 * Devuelve -1 para el especial de la ranura, el índice del extra que sale, o null.
 * Si coinciden varios gana la secuencia más larga; a igual largo, la que terminó más reciente;
 * a igualdad, el de la ranura y después el orden de `extraSpecials`.
 */
export const motionSpecial = (
  f: Fighter,
  def: FighterDefinition,
  input: InputFrame,
  prev: InputFrame,
): number | null => {
  if (f.y !== 0) return null;
  let best: number | null = null;
  let bestLen = -1;
  let bestTick = -1;
  const consider = (index: number, special: SpecialInput | undefined): void => {
    if (special === undefined || !buttonPressed(special.button, input, prev)) return;
    const at = motionMatchTick(f.motionHistory, special.motion);
    if (at < 0) return;
    const len = special.motion.length;
    if (len > bestLen || (len === bestLen && at > bestTick)) {
      best = index;
      bestLen = len;
      bestTick = at;
    }
  };
  if (hasAttack(def, 'special')) consider(-1, def.specialInput);
  def.extraSpecials?.forEach((extra, i) => consider(i, extra.input));
  return best;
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
      // Sin `specialInput` queda el atajo viejo L + I; con secuencia lo lee `motionSpecial`.
      return input.block && edge(input.kickHeavy, prev.kickHeavy);
  }
};

/** Ranura que pide el input de este tick, sin mirar si el luchador está libre (para el buffer). */
const pressedAttackSlot = (
  f: Fighter,
  def: FighterDefinition,
  input: InputFrame,
  prev: InputFrame,
): AttackSlot | null => {
  if (motionSpecial(f, def, input, prev) !== null) return 'special';
  const order = f.y > 0 ? AIR_ORDER : input.down ? CROUCH_ORDER : GROUND_ORDER;
  for (const slot of order) {
    if (slot === 'special' && def.specialInput) continue;
    if (hasAttack(def, slot) && pressedSlot(slot, input, prev)) return slot;
  }
  return null;
};

/** Ranuras a las que puede cancelar `slot`: la tabla del personaje o la default (S8). */
export const chainsFor = (def: FighterDefinition, slot: AttackSlot): readonly AttackSlot[] =>
  def.chains?.[slot] ?? DEFAULT_CHAINS[slot] ?? [];

/**
 * ¿Puede cancelar ahora a `next`? Solo si el ataque conectó (golpe o bloqueo), está en la fase
 * activa o en los primeros `CHAIN_CANCEL_RECOVERY_TICKS` de recovery, en el piso, y `next` está
 * en la tabla y no se usó en esta cadena.
 */
const canCancelInto = (f: Fighter, def: FighterDefinition, next: AttackSlot): boolean => {
  const attack = currentAttack(f, def);
  if (attack === null || f.attackSlot === null || !f.chainConfirmed || f.y > 0) return false;
  const { startup, active } = attack.frames;
  if (f.attackTick < startup || f.attackTick >= startup + active + CHAIN_CANCEL_RECOVERY_TICKS)
    return false;
  if (f.chainUsed.includes(next) || !hasAttack(def, next)) return false;
  return chainsFor(def, f.attackSlot).includes(next);
};

export const beginAttack = (f: Fighter, slot: AttackSlot, startTick = 0): void => {
  f.chainUsed = [slot];
  f.chainConfirmed = false;
  f.chainBuffer = null;
  f.inputBuffer = null;
  f.xrayPending = null;
  f.attackSlot = slot;
  f.attackTick = startTick;
  f.activeAttackId = slot;
  f.consumed.clear();
  f.consumedSegments = [];
  f.hitConfirmTicks = 0;
  f.grabTick = 0;
  f.blockstun = 0;
  // En el aire el golpe no frena el salto: sigue con el envión que traía.
  // Corriendo tampoco lo corta en seco: la fricción lo frena mientras pega.
  f.airAttack = f.y > 0;
  if (!f.airAttack && activeDash(f) !== 'run') f.vx = 0;
  f.dash = null;
  f.dashQueued = null;
  f.hitLanded = false;
  f.easyQueued = false;
  f.easy = null;
  f.safeTicks = 0;
  f.specialSignal = slot === 'special';
  f.extraSpecial = null;
  f.specialId = slot === 'special' ? 'special' : null;
  enterState(f, 'attack');
};

/** Arranca `slot`; si es `special` y salió un especial extra por secuencia, usa ese. */
const beginSlot = (
  f: Fighter,
  def: FighterDefinition,
  slot: AttackSlot,
  pick: number | null,
  startTick = 0,
): void => {
  beginAttack(f, slot, startTick);
  const extra = slot === 'special' && pick !== null && pick >= 0 ? def.extraSpecials?.[pick] : null;
  if (extra) {
    f.extraSpecial = pick;
    f.specialId = extra.id;
  }
};

const endAttack = (f: Fighter): void => {
  f.attackSlot = null;
  f.airAttack = false;
  f.extraSpecial = null;
  f.specialId = null;
  f.attackTick = 0;
  f.activeAttackId = null;
  f.grabTick = 0;
  f.recovery = 0;
  f.consumed.clear();
  f.consumedSegments = [];
  f.hitConfirmTicks = 0;
};

/**
 * Guarda el último golpe apretado mientras el luchador no puede pegar (atacando, aturdido,
 * bloqueando o levantándose). Tirado en el piso no: ahí los botones eligen cómo levantarse.
 */
const bufferInput = (
  f: Fighter,
  def: FighterDefinition,
  input: InputFrame,
  prev: InputFrame,
): void => {
  if (f.inputBuffer !== null) {
    f.inputBuffer.ticks -= 1;
    if (f.inputBuffer.ticks <= 0) f.inputBuffer = null;
  }
  const busy =
    f.attackSlot !== null ||
    f.blockstun > 0 ||
    f.state === 'hit' ||
    f.state === 'getup' ||
    activeDash(f) === 'back';
  if (!busy || f.grabbed) return;
  const slot = pressedAttackSlot(f, def, input, prev);
  if (slot === null || slot === 'grab') return;
  const pick = slot === 'special' ? motionSpecial(f, def, input, prev) : null;
  f.inputBuffer = { slot, pick, ticks: INPUT_BUFFER_TICKS };
};

/** Un tick de vida del luchador, sin interacción con el rival. */
export const advanceFighter = (
  f: Fighter,
  def: FighterDefinition,
  input: InputFrame,
  prev: InputFrame,
  arena: ArenaBounds,
  grabAction: GrabAction = 'none',
): void => {
  f.stateTicks += 1;
  if (f.line) input = readSide(f, input, prev);
  f.xrayRequest = false;
  f.specialSignal = false;
  f.getupSignal = false;
  f.propRequest = null;
  f.projectileSignal = null;
  f.motionHistory = pushMotion(f.motionHistory, relativeDirection(input, f.facing));
  f.guardIdleTicks += 1;
  if (f.guardIdleTicks >= GUARD_RESET_TICKS && !f.guard.broken) f.guard.value = f.guard.max;
  f.hitstun = Math.max(0, f.hitstun - 1);
  f.blockstun = Math.max(0, f.blockstun - 1);
  f.recovery = Math.max(0, f.recovery - 1);
  f.safeTicks = Math.max(0, f.safeTicks - 1);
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

  bufferInput(f, def, input, prev);
  if (f.state !== 'walk') f.dash = null;
  readDoubleTap(f, input, prev);
  shortenJump(f, input);

  if (f.state === 'hit' || f.state === 'knockdown' || f.state === 'getup' || f.state === 'ko') {
    // Un golpe corta el X-ray, la espera de K + I y el buffer de cadena.
    f.xrayTick = null;
    f.xrayPending = null;
    f.chainBuffer = null;
  }
  if (f.grabbed && f.state !== 'ko') {
    // Llave en curso: quieto hasta que se escape o lo tiren (lo resuelve `combat`).
    f.vx = 0;
    f.hitstun = Math.max(f.hitstun, 1);
    applyGravity(f, arena);
    return;
  }
  if (f.state === 'ko') {
    applyGravity(f, arena);
    return;
  }
  if (f.state === 'knockdown') {
    // La caída se frena con la misma fricción que el suelo, también en el aire del rebote: si no,
    // el rival se desliza hasta la pared y el viaje deja de ser ~1x `attack.pushback`.
    f.vx *= GROUND_FRICTION;
    if (Math.abs(f.vx) < 0.0005) f.vx = 0;
    applyGravity(f, arena);
    // S8: en los últimos ticks de la caída se elige cómo levantarse.
    if (f.getupChoice === null && f.stateTicks > KNOCKDOWN_TICKS - GETUP_CHOICE_TICKS) {
      const d = dir(input);
      if (input.punchLight || input.punchHeavy || input.kickLight || input.kickHeavy)
        f.getupChoice = 'attack';
      else if (d !== 0 || (f.line && sideDir(input) !== 0)) {
        f.getupChoice = 'roll';
        f.rollDir = d;
        f.rollSide = d === 0 ? sideDir(input) : 0;
      }
    }
    if (f.stateTicks >= KNOCKDOWN_TICKS) startGetup(f);
    return;
  }
  if (f.state === 'getup') {
    advanceGetup(f, arena);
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

  if (f.holding !== null) {
    // Tiene agarrado al rival: espera el escape o el tiro.
    f.vx = 0;
    applyGravity(f, arena);
    return;
  }

  if (f.xrayTick !== null) {
    f.xrayTick += 1;
    applyFriction(f);
    applyGravity(f, arena);
    // Solo corre en el X-ray fallido: durante la cinemática la pelea está congelada.
    if (f.xrayTick >= XRAY_WHIFF_RECOVERY) endXray(f);
    return;
  }

  const attack = currentAttack(f, def);
  if (attack !== null) {
    f.attackTick += 1;
    if (f.attackSlot === 'grab') f.grabTick += 1;
    const extra = f.extraSpecial === null ? undefined : def.extraSpecials?.[f.extraSpecial];
    const projectile = extra
      ? extra.projectile
      : f.attackSlot === 'special'
        ? def.specialProjectile
        : undefined;
    if (projectile && f.attackTick === (projectile.releaseTick ?? attack.frames.startup))
      f.projectileSignal = f.extraSpecial ?? -1;
    // Cadenas (S8): guardar el botón unos ticks y cancelar apenas se pueda.
    const pick = motionSpecial(f, def, input, prev);
    const pressed = pressedAttackSlot(f, def, input, prev);
    if (pressed !== null)
      f.chainBuffer = { slot: pressed, ticks: CHAIN_BUFFER_TICKS, pick: pick ?? undefined };
    const easy = easyNext(f, def, input, prev);
    if (easy !== null) f.chainBuffer = { slot: easy, ticks: CHAIN_BUFFER_TICKS, pick: -1 };
    const cancel = f.chainBuffer !== null && canCancelInto(f, def, f.chainBuffer.slot);
    if (!cancel && f.chainBuffer !== null && pressed === null) {
      f.chainBuffer.ticks -= 1;
      if (f.chainBuffer.ticks <= 0) f.chainBuffer = null;
    }
    if (cancel && f.chainBuffer !== null) {
      const next = f.chainBuffer.slot;
      const used = [...f.chainUsed, next];
      const nextPick = next === 'special' ? (pick ?? f.chainBuffer.pick ?? null) : null;
      const nextAttack =
        nextPick !== null && nextPick >= 0
          ? (def.extraSpecials?.[nextPick]?.attack ?? def.attacks[next])
          : def.attacks[next];
      const skip = Math.min(
        easy === null ? CHAIN_STARTUP_SKIP : EASY_STARTUP_SKIP,
        nextAttack.frames.startup,
      );
      const entro = f.hitLanded;
      const route =
        easy === null
          ? null
          : { from: f.easy?.from ?? f.attackSlot!, step: (f.easy?.step ?? 0) + 1 };
      endAttack(f);
      beginSlot(f, def, next, nextPick, skip);
      f.chainUsed = used;
      f.easy = route;
      if (entro) f.vx = f.facing * CHAIN_STEP;
      applyGravity(f, arena);
      return;
    }
    const phase = attackPhase(attack.frames, f.attackTick);
    const advancing = phase === 'startup' || phase === 'active';
    if (attack.advance && advancing && f.y === 0 && f.consumed.size === 0)
      f.vx = f.facing * attack.advance;
    else applyFriction(f);
    const enElAire = f.y > 0;
    applyGravity(f, arena);
    if (enElAire && f.y === 0) {
      // Cayó: el golpe en salto termina ahí y queda una recuperación corta.
      const { startup, active, recovery } = attack.frames;
      f.attackTick = startup + active + recovery - AIR_LANDING_TICKS;
      return;
    }
    if (phase === null) {
      endAttack(f);
      enterState(f, f.y > 0 ? 'jump' : 'idle');
    }
    return;
  }

  if (f.blockstun > 0) {
    f.xrayPending = null;
    // Sigue cubierto mientras dura, pero puede cambiar entre guardia alta y baja.
    if (f.state === 'block' || f.state === 'crouch') {
      enterState(f, input.down ? 'crouch' : 'block');
      f.crouchGuard = input.down;
      f.guard.crouching = input.down;
    }
    applyFriction(f);
    applyGravity(f, arena);
    if (f.blockstun === 0 && f.state === 'block' && !input.block) enterState(f, 'idle');
    return;
  }

  if (activeDash(f) === 'back') {
    // Esquive para atrás: hasta que termina no puede hacer otra cosa.
    const dash = f.dash!;
    dash.ticks += 1;
    if (dash.ticks < BACKDASH_TICKS) {
      f.vx = dash.dir * f.walkSpeed * BACKDASH_FACTOR;
      applyGravity(f, arena);
      return;
    }
    f.dash = null;
  }

  // X-ray (S11): K + I dentro de `XRAY_WINDOW_TICKS`, con la barra llena y en el piso.
  if (f.xrayPending !== null) {
    const pending = f.xrayPending;
    pending.ticks += 1;
    const other = pending.slot === 'punch_heavy' ? 'kick_heavy' : 'punch_heavy';
    if (pressedSlot(other, input, prev)) requestXray(f);
    else if (pending.ticks >= XRAY_WINDOW_TICKS - 1) beginAttack(f, pending.slot);
    else applyFriction(f);
    applyGravity(f, arena);
    return;
  }

  let slot = chooseAttackSlot(f, def, input, prev);
  if (slot === 'grab') {
    // H solo levanta o tira objetos; al rival no se lo agarra.
    if (grabAction !== 'none') f.propRequest = grabAction;
    slot = null;
  }
  // Lo que se apretó un instante antes de quedar libre sale ahora.
  let pick = slot === 'special' ? motionSpecial(f, def, input, prev) : null;
  if (slot === null && f.propRequest === null && f.inputBuffer !== null && f.y === 0) {
    slot = f.inputBuffer.slot;
    pick = f.inputBuffer.pick;
  }
  f.inputBuffer = null;
  const xrayReady = isMeterFull(f.meter) && f.y === 0;
  const bothHeavy =
    pressedSlot('punch_heavy', input, prev) && pressedSlot('kick_heavy', input, prev);
  if (xrayReady && bothHeavy) {
    requestXray(f);
  } else if (xrayReady && (slot === 'punch_heavy' || slot === 'kick_heavy')) {
    // Un solo fuerte con la barra llena: esperar el otro hasta el final de la ventana.
    f.xrayPending = { slot, ticks: 0 };
    f.vx = 0;
  } else if (slot !== null) {
    beginSlot(f, def, slot, pick);
  } else {
    applyMovement(f, input);
  }
  applyGravity(f, arena);
  if (f.attackSlot === null && f.hitstun === 0) f.guard.crouching = f.state === 'crouch';
};

/**
 * Dos toques de la misma dirección dentro de `DASH_TAP_TICKS`: piden correr o esquivar. El pedido se
 * guarda unos ticks, como los golpes, por si todavía no está libre. Agacharse, saltar o bloquear lo
 * cancela, así las secuencias de los especiales no disparan una corrida.
 */
const readDoubleTap = (f: Fighter, input: InputFrame, prev: InputFrame): void => {
  if (f.tap !== null) {
    f.tap.ticks += 1;
    if (f.tap.ticks > DASH_TAP_TICKS) f.tap = null;
  }
  if (f.dashQueued !== null) {
    f.dashQueued.ticks -= 1;
    if (f.dashQueued.ticks <= 0) f.dashQueued = null;
  }
  if (input.down || input.up || input.block) {
    f.tap = null;
    f.dashQueued = null;
    return;
  }
  const d = dir(input);
  if (d === 0 || d === dir(prev)) return;
  if (f.tap !== null && f.tap.dir === d) {
    f.dashQueued = { dir: d, ticks: INPUT_BUFFER_TICKS };
    f.tap = null;
  } else f.tap = { dir: d, ticks: 0 };
};

/** Salto corto: si soltó arriba antes de `HOP_TICKS`, le recorta el impulso (también pegando). */
const shortenJump = (f: Fighter, input: InputFrame): void => {
  if (f.y <= 0 || (f.state !== 'jump' && !f.airAttack)) return;
  f.jumpTicks += 1;
  if (f.jumpTicks > HOP_TICKS) return;
  if (!input.up) f.jumpHeld = false;
  if (f.jumpTicks === HOP_TICKS && !f.jumpHeld) {
    f.hop = true;
    f.vy = Math.min(f.vy, HOP_SPEED);
  }
};

/**
 * Combo fácil: repetir el liviano con el que se empezó encadena solo el paso siguiente de
 * `EASY_COMBO`. Se puede apretar antes de que pegue (queda guardado) y sale únicamente si el golpe
 * entró: contra una guardia, repetir el botón sigue siendo repetir ese golpe.
 */
const easyNext = (
  f: Fighter,
  def: FighterDefinition,
  input: InputFrame,
  prev: InputFrame,
): AttackSlot | null => {
  if (f.attackSlot === null || f.airAttack || f.attackTick === 0) return null;
  const from = f.easy?.from ?? f.attackSlot;
  const route = EASY_COMBO[from];
  if (route === undefined || input.down) return null;
  if (motionSpecial(f, def, input, prev) !== null) return null;
  if (pressedSlot(from, input, prev)) f.easyQueued = true;
  else if (pressedAttackSlot(f, def, input, prev) !== null) f.easyQueued = false;
  if (!f.easyQueued || !f.hitLanded) return null;
  const next = route[(f.easy?.step ?? 0) + 1];
  return next !== undefined && canCancelInto(f, def, next) ? next : null;
};

/** Fin de la caída (S8): normal, rodando o con ataque, según lo elegido. */
const startGetup = (f: Fighter): void => {
  f.slipped = false;
  f.getupKind = f.getupChoice ?? 'normal';
  f.getupChoice = null;
  f.getupSignal = true;
  f.attackTick = 0;
  f.consumed.clear();
  f.consumedSegments = [];
  f.vx = 0;
  enterState(f, 'getup');
};

const endGetup = (f: Fighter): void => {
  f.getupKind = null;
  f.attackTick = 0;
  f.consumed.clear();
  f.consumedSegments = [];
  f.vx = 0;
  f.comboCount = 0;
  enterState(f, 'idle');
};

const advanceGetup = (f: Fighter, arena: ArenaBounds): void => {
  if (f.getupKind === 'roll') {
    f.vx = (f.rollDir * ROLL_DISTANCE) / ROLL_TICKS;
    f.side = (f.rollSide * ROLL_DISTANCE) / ROLL_TICKS;
    applyGravity(f, arena);
    if (f.stateTicks >= ROLL_TICKS) endGetup(f);
    return;
  }
  if (f.getupKind === 'attack') {
    f.attackTick += 1;
    applyFriction(f);
    applyGravity(f, arena);
    if (attackPhase(GETUP_ATTACK.frames, f.attackTick) === null) endGetup(f);
    return;
  }
  applyGravity(f, arena);
  if (f.stateTicks >= GETUP_TICKS) endGetup(f);
};

/** Pide el X-ray: `combat.resolveXrayRequest` decide según el rival (D1, S7). */
const requestXray = (f: Fighter): void => {
  f.xrayRequest = true;
  f.xrayPending = null;
  f.chainBuffer = null;
  f.vx = 0;
};

/** Arranca el X-ray (cinemática o fallo): gasta toda la barra (S12). */
export const startXray = (f: Fighter): void => {
  f.meter = 0;
  f.xrayTick = 0;
  f.xrayRequest = false;
  f.xrayPending = null;
  f.chainBuffer = null;
  f.vx = 0;
  enterState(f, 'attack');
};

/** Termina el X-ray (fin de la cinemática o de la recuperación del fallo). */
export const endXray = (f: Fighter): void => {
  f.xrayTick = null;
  enterState(f, 'idle');
};

/** Corta el ataque en curso sin volver a idle (llaves y X-ray). */
export const interruptAttack = (f: Fighter): void => {
  endAttack(f);
  f.xrayPending = null;
  f.chainBuffer = null;
};

const applyFriction = (f: Fighter): void => {
  if (f.y > 0) return;
  f.vx *= GROUND_FRICTION;
  if (Math.abs(f.vx) < 0.0005) f.vx = 0;
};

/** Gravedad, piso y límites del escenario (X ∈ [-5, 5] menos la caja de empuje). */
const applyGravity = (f: Fighter, arena: ArenaBounds): void => {
  const gravity = f.gravity ?? arena.gravity;
  if (f.line && arena.depth) moveOnFloor(f, f.line, arena.depth);
  else f.x += f.vx;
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
  if (arena.depth) return; // `moveOnFloor` ya lo dejó adentro
  const limit = arena.halfWidth - f.pushBox.halfWidth;
  if (f.x < -limit) f.x = -limit;
  if (f.x > limit) f.x = limit;
};

/* ---------- Pelea 3D ---------- */

/** No se mueve por las suyas: lo lleva el golpe. */
const isReeling = (f: Fighter): boolean =>
  f.blockstun > 0 || f.state === 'hit' || f.state === 'knockdown' || f.state === 'ko';

/**
 * Mueve sobre el piso y frena contra lo que haya. Al que lo lleva un golpe no resbala: se queda ahí, y
 * si venía fuerte avisa del choque.
 */
const moveOnFloor = (f: Fighter, line: FloorVector, arena: DepthArena): void => {
  const dx = f.vx * line.x + f.side * line.z;
  const dz = f.vx * line.z - f.side * line.x;
  if (dx === 0 && dz === 0) return;
  if (isReeling(f)) {
    const bump = stagger(arena, f, dx, dz);
    if (!bump) return;
    crash(f, bump, dx, dz);
    f.vx = 0;
    f.side = 0;
    return;
  }
  const bump = slide(arena, f, dx, dz);
  if (bump === null || bump.id === null || f.dash?.kind !== 'run') return;
  // Corriendo de frente contra algo, se lo lleva puesto y ahí termina la corrida.
  if (-(dx * bump.normal.x + dz * bump.normal.z) < Math.abs(f.vx) * RAM_ANGLE) return;
  f.ramSignal = bump.id;
  f.dash = null;
};

const crash = (f: Fighter, bump: Bump, dx: number, dz: number): void => {
  const reeling = f.state === 'hit' || f.state === 'knockdown';
  const speed = -(dx * bump.normal.x + dz * bump.normal.z);
  if (!reeling || f.crashed || bump.name === undefined || speed < CRASH_SPEED) return;
  f.crashed = true;
  f.crashSignal = { id: bump.id, name: bump.name, vx: f.vx };
};

/** Costado pedido con los botones propios o, sin ellos, con arriba (al fondo) y abajo. */
const sideDir = (input: InputFrame): number =>
  (input.sideIn ? 1 : 0) - (input.sideOut ? 1 : 0) || (input.up ? 1 : 0) - (input.down ? 1 : 0);

const SIDE_CANCEL = [
  'block',
  'punchLight',
  'punchHeavy',
  'kickLight',
  'kickHeavy',
  'grab',
] as const;

/**
 * Pasos al costado: con los botones propios, o con un toque corto de arriba o abajo. Si después de un
 * paso vuelve a apretar para el mismo lado y mantiene, camina de costado; mientras tanto arriba y abajo
 * no saltan ni agachan, así que devuelve los controles sin ellos.
 */
const readSide = (f: Fighter, input: InputFrame, prev: InputFrame): InputFrame => {
  if (f.state !== 'hit' && f.state !== 'knockdown') f.crashed = false;
  // El envión de costado se frena solo al pegar; caminando lo pone `applyMovement` en cada tick.
  f.side = f.y === 0 && (f.state === 'attack' || f.state === 'walk') ? f.side * GROUND_FRICTION : 0;
  if (f.sideQueued !== null && --f.sideQueued.ticks <= 0) f.sideQueued = null;
  if (f.sideLast !== null && ++f.sideLast.ticks > SIDE_HOLD_TICKS) f.sideLast = null;

  const button = (input.sideIn ? 1 : 0) - (input.sideOut ? 1 : 0);
  const buttonBefore = (prev.sideIn ? 1 : 0) - (prev.sideOut ? 1 : 0);
  if (button !== 0 && button !== buttonBefore)
    f.sideQueued = { dir: button, ticks: INPUT_BUFFER_TICKS };

  const tap = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  const tapBefore = (prev.up ? 1 : 0) - (prev.down ? 1 : 0);
  const still = { ...input, up: false, down: false };
  if (f.sideHeld !== 0) {
    if (tap === f.sideHeld) return still;
    f.sideHeld = 0;
  }
  const busy = dir(input) !== 0 || SIDE_CANCEL.some((k) => input[k]);
  if (tap !== 0 && tap !== tapBefore) {
    if (f.sideLast?.dir === tap && !busy) {
      f.sideHeld = tap;
      f.sideTap = null;
      return still;
    }
    f.sideTap = busy ? null : { dir: tap, ticks: 0 };
  } else if (f.sideTap !== null) {
    f.sideTap.ticks += 1;
    if (tap === 0 && !busy && f.sideTap.ticks <= SIDE_TAP_TICKS)
      f.sideQueued = { dir: f.sideTap.dir, ticks: INPUT_BUFFER_TICKS };
    if (tap === 0 || busy || f.sideTap.ticks > SIDE_TAP_TICKS) f.sideTap = null;
  }
  return input;
};

/** Paso al costado y caminata de costado. `true` si se encargó del movimiento de este tick. */
const moveSideways = (f: Fighter, input: InputFrame, d: number): boolean => {
  if (f.sideQueued !== null) {
    f.dash = { kind: 'side', dir: f.sideQueued.dir, ticks: 0 };
    f.sideLast = { dir: f.sideQueued.dir, ticks: 0 };
    f.sideQueued = null;
    f.dashQueued = null;
    f.vx = 0;
    f.side = (f.dash.dir * SIDESTEP_DISTANCE) / SIDESTEP_TICKS;
    enterState(f, 'walk');
    return true;
  }
  if (activeDash(f) === 'side') {
    const dash = f.dash!;
    dash.ticks += 1;
    const covers = input.block && dash.ticks >= SIDESTEP_COMMIT_TICKS;
    if (dash.ticks < SIDESTEP_TICKS && !covers) {
      f.vx = 0;
      f.side = (dash.dir * SIDESTEP_DISTANCE) / SIDESTEP_TICKS;
      return true;
    }
    f.dash = null;
  }
  // Un toque corto de arriba es un paso al costado: para saltar en el lugar hay que mantener un poco.
  if (input.up && d === 0 && f.sideTap !== null) {
    f.vx = 0;
    enterState(f, 'idle');
    return true;
  }
  const held = (input.sideIn ? 1 : 0) - (input.sideOut ? 1 : 0) || f.sideHeld;
  if (held === 0 || input.up || input.down || input.block || f.dashQueued !== null) return false;
  // En diagonal reparte el paso entre los dos sentidos.
  f.dash = null;
  f.side = held * f.walkSpeed * SIDE_WALK_FACTOR;
  f.vx = d * f.walkSpeed * SIDE_WALK_FACTOR;
  enterState(f, 'walk');
  return true;
};

/** Caminar, correr, esquivar, agacharse, saltar y bloquear (S7). Direcciones absolutas de pantalla. */
const applyMovement = (f: Fighter, input: InputFrame): void => {
  if (f.y > 0) return; // sin control aéreo direccional: el impulso del salto se conserva
  if (f.hitstun > 0) return;
  const d = dir(input);
  f.side = 0;
  if (f.line && moveSideways(f, input, d)) return;
  if (f.dashQueued !== null) {
    const to = f.dashQueued.dir;
    const kind = to === f.facing ? 'run' : 'back';
    f.dashQueued = null;
    f.dash = { kind, dir: to, ticks: 0 };
    f.vx = to * f.walkSpeed * (kind === 'run' ? RUN_FACTOR : BACKDASH_FACTOR);
    enterState(f, 'walk');
    return;
  }
  if (activeDash(f) === 'run' && !input.up) {
    // Corre mientras mantenga la dirección; el arranque dura un mínimo aunque la suelte.
    const dash = f.dash!;
    dash.ticks += 1;
    const sigue = d === dash.dir && d === f.facing && !input.down && !input.block;
    if (sigue || dash.ticks < RUN_MIN_TICKS) {
      f.vx = dash.dir * f.walkSpeed * RUN_FACTOR;
      return;
    }
  }
  f.dash = null;
  if (input.down) {
    f.vx = 0;
    f.crouchGuard = input.block || d === -f.facing;
    enterState(f, 'crouch');
    return;
  }
  if (input.up) {
    f.vy = f.jumpSpeed;
    f.y = 0.0001;
    f.airborne = true;
    f.jumpTicks = 0;
    f.jumpHeld = true;
    f.hop = false;
    f.vx = d * f.walkSpeed * JUMP_FORWARD_FACTOR;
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
