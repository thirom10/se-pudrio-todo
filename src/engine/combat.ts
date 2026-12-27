/**
 * Resolución de golpes (S8, S9): overlap de cajas, daño y scaling, chip damage, guardia rota,
 * hitstun/blockstun, pushback, knockdown, escapes de agarre y eventos del tick.
 *
 * Muta las copias internas de los luchadores que le pasa `step`; no toca definiciones ni estado global.
 */

import { AIR_LANDING_TICKS } from './aire';
import { anyOverlap } from './boxes';
import {
  CHIP_RATIO,
  CORNER_MAX_HITS,
  CORNER_RECOIL,
  COMBO_DAMAGE_FLOOR,
  COMBO_DAMAGE_STEP,
  COUNTER_MULT,
  EASY_COMBO_DAMAGE,
  GRAB_RANGE,
  GRAB_ESCAPE_WINDOW,
  GUARD_CHIP,
  GUARD_BREAK_STUN,
  PROP_BLOCKSTUN,
  PROP_DAMAGE,
  PROP_HITSTUN,
  PUNISH_BLOCK_DISADVANTAGE,
  PUSHBACK_IMPULSE,
  SIDE_REACH,
  THROW_DAMAGE,
  THROW_PUSHBACK,
  THROW_TECH_PUSHBACK,
  THROW_TECH_STUN,
  XRAY_CINEMATIC_TICKS,
  XRAY_DAMAGE_RATIO,
  XRAY_MAX_RANGE,
  clamp,
} from './constants';
import { FRONT_LINE, along, aside, distance, faceTo } from './depth';
import {
  activeHitboxesWorld,
  attackLevelOf,
  attackPhase,
  blockIsLow,
  canBeHit,
  canBlock,
  currentAttack,
  hitSegmentIndex,
  hurtboxesWorld,
  interruptAttack,
  startXray,
  markSegmentConsumed,
  resetHitConfirm,
  strengthScale,
  type Fighter,
} from './fighter';
import type {
  AttackData,
  AttackLevel,
  AttackSlot,
  EngineEvent,
  FighterDefinition,
  FloorVector,
  InputFrame,
} from './types';

/** Ticks de guardia rota: recibe golpes llenos y después se recupera sola (`GUARD_BREAK_STUN`). */
export const GUARD_BREAK_STUN_TICKS = GUARD_BREAK_STUN;

export interface CombatCtx {
  readonly tick: number;
  readonly round: number;
  /** Input del defensor en este tick: permite escapar del agarre en la ventana. */
  readonly defenderInput: InputFrame;
  /** Multiplica el desgaste de guardia (0 = guardia inagotable). */
  readonly guardPressure: number;
  /** Input del defensor en el tick anterior: el escape de la llave pide flanco de subida. */
  readonly defenderPrev?: InputFrame;
  /** Pelea 3D: la derecha de la pantalla. */
  readonly axis?: FloorVector | undefined;
}

/**
 * Ventaja del atacante cuando le bloquean el golpe, en ticks: `blockstun - recovery`.
 * Negativa = el atacante se recupera después que el que bloqueó (S7, issue #5).
 */
export const blockAdvantage = (attack: AttackData): number =>
  attack.blockstun - attack.frames.recovery;

/** Castigable en bloqueo: deja al atacante `PUNISH_BLOCK_DISADVANTAGE` ticks abajo o más. */
export const isPunishableOnBlock = (attack: AttackData): boolean =>
  blockAdvantage(attack) <= -PUNISH_BLOCK_DISADVANTAGE;

/** Si la guardia tapa el nivel del golpe: `high` y `overhead` solo de pie, `low` solo agachado (S13). */
export const blockMatchesLevel = (low: boolean, level: AttackLevel): boolean => {
  if (level === 'high' || level === 'overhead') return !low;
  if (level === 'low') return low;
  return true;
};

/** Reducción de daño recibido por `defense` (escala 1-10, 5 = 1x). */
export const defenseScale = (def: FighterDefinition): number =>
  clamp(1 - ((def.stats.defense ?? 5) - 5) * 0.04, 0.6, 1.4);

/**
 * Escala de daño del combo (issue #9, S7): golpe 1 = 100%, 2 = 90%, 3 = 80%… con piso 40%.
 * Igual para ligeros y fuertes (`heavy` queda por compatibilidad y no cambia nada).
 */
export const comboScale = (comboCount: number, heavy = false): number => {
  void heavy;
  if (comboCount <= 1) return 1;
  const scale = Math.round((1 - COMBO_DAMAGE_STEP * (comboCount - 1)) * 100) / 100;
  return Math.max(COMBO_DAMAGE_FLOOR, scale);
};

/**
 * Bloqueo manteniendo atrás (issue #8, S5): en el piso, libre (parado, caminando o agachado) y
 * con la dirección que se aleja del rival. Agachado + atrás bloquea los bajos.
 */
export const holdingBack = (f: Fighter, input: InputFrame): boolean => {
  const d = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  return (
    d === -f.facing &&
    f.y === 0 &&
    f.attackSlot === null &&
    f.xrayTick === null &&
    f.hitstun === 0 &&
    !f.grabbed &&
    f.guardBreakTicks <= 0 &&
    !f.guard.broken &&
    f.dash === null &&
    // Caminando de costado no se cubre: o esquiva o bloquea.
    f.side === 0 &&
    (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch')
  );
};

/** Guardia levantada este tick: bloqueando (parado o agachado) o manteniendo atrás. */
export const isGuarding = (f: Fighter, input: InputFrame): boolean =>
  canBlock(f) || holdingBack(f, input);

/** Desgaste de guardia al bloquear: depende del daño, la fuerza y de defensa/stamina del que bloquea. */
export const guardDamage = (
  attack: AttackData,
  attackerDef: FighterDefinition,
  defenderDef: FighterDefinition,
  pressure: number,
): number => {
  if (pressure <= 0) return 0;
  const base = GUARD_CHIP * (attack.damage / 8) * strengthScale(attackerDef);
  const resist = defenseScale(defenderDef) * (1 - ((defenderDef.stats.stamina ?? 5) - 5) * 0.03);
  return Math.max(1, Math.round(base * clamp(resist, 0.4, 1.6) * pressure));
};

const slotOf = (f: Fighter): AttackSlot | undefined => f.attackSlot ?? undefined;

/** Ticks que le faltan para tocar el piso al que está en el aire (mínimo 1). */
const ticksHastaCaer = (f: Fighter): number =>
  Math.max(1, (f.vy + Math.sqrt(f.vy * f.vy + 2 * f.gravity * f.y)) / f.gravity);

/** De qué lado de `attacker` quedó el otro: 1 a la derecha, -1 a la izquierda. */
const sideAway = (attacker: Fighter, defender: Fighter): 1 | -1 =>
  along(attacker, defender) >= 0 ? 1 : -1;

/**
 * En la pelea 3D un golpe los deja mirándose: el empuje sale derecho para atrás y lo que sigue del combo
 * va para el mismo lado, aunque haya entrado de costado.
 */
const squareUp = (a: Fighter, b: Fighter, axis: FloorVector = FRONT_LINE): void => {
  if (a.line === null) return;
  faceTo(a, b, axis);
  faceTo(b, a, axis);
};

const pushback = (attacker: Fighter, defender: Fighter, amount: number): void => {
  if (amount <= 0) return;
  const away = sideAway(attacker, defender);
  defender.vx += away * amount * PUSHBACK_IMPULSE;
  // El que pega en salto no le pasa por encima al rival: si estaban encimados, se va separando lo
  // justo para caer pegado a él y poder seguir el combo.
  if (attacker.y > 0) {
    const encimados = attacker.pushBox.halfWidth + defender.pushBox.halfWidth;
    const falta = encimados - distance(attacker, defender) - amount;
    attacker.vx = (-away * Math.max(0, falta)) / ticksHastaCaer(attacker);
  } else {
    // El acorralado no retrocede: parte de ese lugar lo hace el que pega, y así no lo tiene para siempre.
    const recoil = 0.4 + (defender.cornered ? CORNER_RECOIL : 0);
    attacker.vx -= away * amount * PUSHBACK_IMPULSE * recoil;
  }
};

/** Recuperación que le espera al que pegó: en salto, la de la caída. */
const recoveryOf = (attacker: Fighter, attack: AttackData): number =>
  attacker.airAttack ? AIR_LANDING_TICKS : attack.frames.recovery;

/** ¿El defensor está en frames de inicio de su propio ataque? Entonces el golpe es contraataque. */
const isPunishable = (defender: Fighter, defenderDef: FighterDefinition): boolean => {
  const attack = currentAttack(defender, defenderDef);
  if (attack === null) return false;
  return attackPhase(attack.frames, defender.attackTick) === 'startup';
};

/**
 * Resuelve el ataque de `attacker` sobre `defender` para este tick.
 * Llamado una vez por luchador y por tick desde `step`.
 */
export const resolveAttack = (
  attacker: Fighter,
  attackerNum: 1 | 2,
  attackerDef: FighterDefinition,
  defender: Fighter,
  defenderDef: FighterDefinition,
  ctx: CombatCtx,
  events: EngineEvent[],
): void => {
  const attack = currentAttack(attacker, attackerDef);
  if (attack === null) {
    resetHitConfirm(attacker);
    return;
  }
  const seg = hitSegmentIndex(attacker, attackerDef);
  if (seg < 0) return;

  if (attacker.attackSlot === 'grab') {
    if (attacker.holding === null) resolveGrab(attacker, attackerDef, defender, defenderDef);
    return;
  }
  const otg = isOtg(defender, attacker, attack);
  if (!canBeHit(defender) && !otg) return;

  if (!reaches(attacker, attackerDef, defender, defenderDef)) return;

  markSegmentConsumed(attacker, seg);

  // Un golpe alto pasa por encima del agachado: no encuentra a nadie (S13).
  const level = attackLevelOf(attacker, attack);
  if (level === 'high' && blockIsLow(defender)) {
    events.push({
      index: events.length,
      player: attackerNum,
      target: attackerNum === 1 ? 2 : 1,
      tick: ctx.tick,
      round: ctx.round,
      type: 'hit',
      quality: 'whiff',
      damage: 0,
      rawDamage: 0,
      health: defender.health,
      slot: slotOf(attacker),
    });
    return;
  }

  const blocking =
    isGuarding(defender, ctx.defenderInput) && blockMatchesLevel(blockIsLow(defender), level);
  if (blocking) {
    applyBlock(attacker, attackerNum, attackerDef, defender, defenderDef, attack, ctx, events);
    return;
  }
  applyHit(attacker, attackerNum, attackerDef, defender, defenderDef, attack, ctx, events);
};

/** ¿Alguna caja del golpe toca al otro? En la 3D, sobre la línea del que pega y si no se corrió. */
const reaches = (
  attacker: Fighter,
  attackerDef: FighterDefinition,
  defender: Fighter,
  defenderDef: FighterDefinition,
): boolean => {
  if (attacker.line === null)
    return anyOverlap(
      activeHitboxesWorld(attacker, attackerDef),
      hurtboxesWorld(defender, defenderDef),
    );
  // El golpe al levantarse no tiene ranura: barre como la patada común.
  const width = SIDE_REACH[attacker.attackSlot ?? 'kick_light'];
  return (
    Math.abs(aside(attacker, defender)) <= width &&
    anyOverlap(
      activeHitboxesWorld(attacker, attackerDef, 0),
      hurtboxesWorld(defender, defenderDef, along(attacker, defender)),
    )
  );
};

const applyBlock = (
  attacker: Fighter,
  attackerNum: 1 | 2,
  attackerDef: FighterDefinition,
  defender: Fighter,
  defenderDef: FighterDefinition,
  attack: AttackData,
  ctx: CombatCtx,
  events: EngineEvent[],
): void => {
  const target: 1 | 2 = attackerNum === 1 ? 2 : 1;
  const raw = attack.damage * strengthScale(attackerDef);
  const scaled = raw * comboScale(defender.comboCount + 1, attack.heavy);
  // Bloquear siempre cuesta daño: ~25% del golpe (S13).
  const chip = Math.max(1, Math.round(scaled * CHIP_RATIO));
  defender.health = Math.max(0, defender.health - chip);
  defender.blockstun = Math.max(defender.blockstun, attack.blockstun);
  defender.hitstun = 0;
  defender.comboCount = 0;
  defender.guardIdleTicks = 0;
  if (blockIsLow(defender)) defender.guard.crouching = true;
  raiseGuard(defender);
  attacker.chainConfirmed = true;
  squareUp(attacker, defender, ctx.axis);
  pushback(attacker, defender, attack.pushback * 0.5);
  // Ventaja del atacante al bloquear: un fuerte deja más recovery propio que un ligero.
  attacker.recovery = recoveryOf(attacker, attack);

  events.push({
    index: events.length,
    player: attackerNum,
    target,
    tick: ctx.tick,
    round: ctx.round,
    type: 'block',
    quality: 'blocked',
    damage: chip,
    rawDamage: Math.round(raw),
    health: defender.health,
    slot: slotOf(attacker),
  });

  const wear = guardDamage(attack, attackerDef, defenderDef, ctx.guardPressure);
  if (defender.guard.broken) return;
  const willBreak = defender.guard.value - wear <= defender.guard.breakThreshold;
  defender.guard.value = Math.max(0, defender.guard.value - wear);
  if (willBreak) {
    defender.guard.broken = true;
    defender.guard.value = 0;
    defender.guardBreakTicks = GUARD_BREAK_STUN_TICKS;
    defender.state = 'hit';
    defender.stateTicks = 0;
    defender.hitstun = GUARD_BREAK_STUN_TICKS;
    events.push({
      index: events.length,
      player: attackerNum,
      target,
      tick: ctx.tick,
      round: ctx.round,
      type: 'guard_break',
      quality: 'guard_break',
      damage: 0,
      health: defender.health,
      slot: slotOf(attacker),
    });
  }
};

/**
 * Golpe en el piso (OTG): solo a un luchador que se cayó por resbalarse en una mancha (`slipped`),
 * mientras sigue tirado, y solo con golpes bajos (`level: 'low'` o las ranuras agachadas). Una caída
 * por golpe sigue siendo invulnerable. Entra un solo golpe por resbalón (ver `applyHit`).
 */
export const isOtg = (defender: Fighter, attacker: Fighter, attack: AttackData): boolean =>
  defender.slipped &&
  defender.state === 'knockdown' &&
  (attack.level === 'low' ||
    attacker.attackSlot === 'crouch_punch' ||
    attacker.attackSlot === 'crouch_kick');

const applyHit = (
  attacker: Fighter,
  attackerNum: 1 | 2,
  attackerDef: FighterDefinition,
  defender: Fighter,
  defenderDef: FighterDefinition,
  attack: AttackData,
  ctx: CombatCtx,
  events: EngineEvent[],
): void => {
  const target: 1 | 2 = attackerNum === 1 ? 2 : 1;
  const counter = isPunishable(defender, defenderDef);
  const raw =
    attack.damage * strengthScale(attackerDef) * (attacker.easy === null ? 1 : EASY_COMBO_DAMAGE);
  const scaled =
    raw * comboScale(defender.comboCount + 1, attack.heavy) * defenseScale(defenderDef);
  const damage = Math.max(1, Math.round(scaled * (counter ? COUNTER_MULT : 1)));

  defender.health = Math.max(0, defender.health - damage);
  defender.comboCount += 1;
  attacker.chainConfirmed = true;
  attacker.hitLanded = true;
  const quality = defender.comboCount > 1 ? 'combo' : counter ? 'counter' : 'hit';
  defender.guard.crouching = false;

  if (defender.slipped && defender.state === 'knockdown' && defender.health > 0) {
    // OTG: sigue tirado (no se reinicia la caída) y no se le puede volver a pegar en este resbalón.
    defender.slipped = false;
  } else if (
    attack.knockdown ||
    defender.health <= 0 ||
    (defender.cornered && defender.comboCount >= CORNER_MAX_HITS)
  ) {
    defender.state = 'knockdown';
    defender.stateTicks = 0;
    defender.hitstun = 0;
    defender.blockstun = 0;
    defender.vy = 0.12;
  } else {
    defender.state = 'hit';
    defender.stateTicks = 0;
    defender.hitstun = attack.hitstun;
    defender.blockstun = 0;
    if (defender.y > 0) defender.vy = Math.max(defender.vy, 0.05);
  }
  squareUp(attacker, defender, ctx.axis);
  pushback(attacker, defender, attack.pushback);
  attacker.recovery = recoveryOf(attacker, attack);

  events.push({
    index: events.length,
    player: attackerNum,
    target,
    tick: ctx.tick,
    round: ctx.round,
    type: 'hit',
    quality,
    damage,
    rawDamage: Math.round(scaled),
    health: defender.health,
    slot: slotOf(attacker),
  });

  if (defender.health <= 0) {
    defender.state = 'ko';
    defender.stateTicks = 0;
    defender.hitstun = 0;
    defender.blockstun = 0;
    events.push({
      index: events.length,
      player: target,
      target: attackerNum,
      tick: ctx.tick,
      round: ctx.round,
      type: 'ko',
      quality: 'ko',
      damage: 0,
      health: 0,
    });
  }
};

/** Pone en pose de guardia al que bloqueó caminando hacia atrás (S5). */
const raiseGuard = (f: Fighter): void => {
  if (f.state === 'block' || f.state === 'crouch') return;
  f.state = 'block';
  f.stateTicks = 0;
  f.vx = 0;
  f.guard.crouching = false;
};

/** Se puede agarrar: en el piso, sin aturdir, sin estar en el piso ni ya agarrado (S3). */
const grabbable = (f: Fighter): boolean =>
  canBeHit(f) &&
  f.y === 0 &&
  f.hitstun === 0 &&
  f.state !== 'hit' &&
  !f.grabbed &&
  f.holding === null;

/** Hueco entre las cajas de empuje de los dos, en metros. */
export const pushboxGap = (a: Fighter, b: Fighter): number =>
  distance(a, b) - a.pushBox.halfWidth - b.pushBox.halfWidth;

/**
 * Llave (issue #8, S3): no se bloquea. Si en la fase activa el rival está a `GRAB_RANGE` y se
 * puede agarrar, queda `grabbed` y el atacante lo sostiene; `resolveThrowHold` decide el escape
 * o el tiro. Si no, la llave falla y el atacante paga el recovery.
 */
const resolveGrab = (
  attacker: Fighter,
  attackerDef: FighterDefinition,
  defender: Fighter,
  defenderDef: FighterDefinition,
): void => {
  if (!grabbable(defender)) return;
  const inRange =
    pushboxGap(attacker, defender) <= GRAB_RANGE ||
    reaches(attacker, attackerDef, defender, defenderDef);
  if (!inRange) return;
  const seg = hitSegmentIndex(attacker, attackerDef);
  if (seg >= 0) markSegmentConsumed(attacker, seg);
  interruptAttack(defender);
  defender.xrayTick = null;
  defender.grabbed = true;
  defender.state = 'hit';
  defender.stateTicks = 0;
  defender.hitstun = 1;
  defender.blockstun = 0;
  defender.vx = 0;
  attacker.holding = 0;
  attacker.vx = 0;
};

/**
 * Llave en curso: si el agarrado aprieta H (flanco de subida) dentro de `GRAB_ESCAPE_WINDOW`
 * ticks escapa (`throw_tech`, sin daño, los dos se separan); si no, lo tira (`throw`): daño,
 * al piso y lo manda hacia adelante.
 */
export const resolveThrowHold = (
  attacker: Fighter,
  attackerNum: 1 | 2,
  attackerDef: FighterDefinition,
  defender: Fighter,
  defenderDef: FighterDefinition,
  ctx: CombatCtx,
  events: EngineEvent[],
): void => {
  if (attacker.holding === null) return;
  const target: 1 | 2 = attackerNum === 1 ? 2 : 1;
  const attack = currentAttack(attacker, attackerDef);
  if (attack === null || attacker.attackSlot !== 'grab' || attacker.state !== 'attack') {
    attacker.holding = null;
    defender.grabbed = false;
    return;
  }
  attacker.holding += 1;
  const prev = ctx.defenderPrev;
  const away = sideAway(attacker, defender);
  if (ctx.defenderInput.grab && prev !== undefined && !prev.grab) {
    attacker.holding = null;
    defender.grabbed = false;
    defender.hitstun = 0;
    defender.state = 'idle';
    defender.stateTicks = 0;
    interruptAttack(attacker);
    attacker.state = 'idle';
    attacker.stateTicks = 0;
    // Los dos se separan; un blockstun corto (estado idle) deja correr el empuje.
    defender.vx = away * THROW_TECH_PUSHBACK * PUSHBACK_IMPULSE;
    attacker.vx = -away * THROW_TECH_PUSHBACK * PUSHBACK_IMPULSE;
    defender.blockstun = THROW_TECH_STUN;
    attacker.blockstun = THROW_TECH_STUN;
    events.push({
      index: events.length,
      player: target,
      target: attackerNum,
      tick: ctx.tick,
      round: ctx.round,
      type: 'throw_tech',
      damage: 0,
      health: defender.health,
      slot: 'grab',
    });
    return;
  }
  if (attacker.holding <= GRAB_ESCAPE_WINDOW) return;

  const damage = Math.max(
    1,
    Math.round(
      (attack.damage || THROW_DAMAGE) * strengthScale(attackerDef) * defenseScale(defenderDef),
    ),
  );
  attacker.holding = null;
  attacker.attackTick = attack.frames.startup + attack.frames.active;
  attacker.recovery = attack.frames.recovery;
  defender.grabbed = false;
  defender.health = Math.max(0, defender.health - damage);
  defender.state = 'knockdown';
  defender.stateTicks = 0;
  defender.hitstun = 0;
  defender.blockstun = 0;
  defender.comboCount = 0;
  defender.vy = 0.1;
  defender.vx = away * THROW_PUSHBACK * PUSHBACK_IMPULSE;
  events.push({
    index: events.length,
    player: attackerNum,
    target,
    tick: ctx.tick,
    round: ctx.round,
    type: 'throw',
    quality: 'throw',
    damage,
    rawDamage: damage,
    health: defender.health,
    slot: 'grab',
  });
  if (defender.health <= 0) pushKo(defender, target, attackerNum, ctx, events);
};

const pushKo = (
  defender: Fighter,
  target: 1 | 2,
  attackerNum: 1 | 2,
  ctx: Pick<CombatCtx, 'tick' | 'round'>,
  events: EngineEvent[],
): void => {
  defender.state = 'ko';
  defender.stateTicks = 0;
  defender.hitstun = 0;
  defender.blockstun = 0;
  events.push({
    index: events.length,
    player: target,
    target: attackerNum,
    tick: ctx.tick,
    round: ctx.round,
    type: 'ko',
    quality: 'ko',
    damage: 0,
    health: 0,
  });
};

/**
 * Un objeto tirado toca al rival (issue #8, S4): `rawDamage` y hitstun, o chip y blockstun si
 * lo bloquea mirando al objeto. Emite `prop_hit` con `quality` `hit` o `blocked`. De `propVx` solo
 * cuenta el signo: hacia qué lado va sobre la línea del que lo recibe.
 */
export const applyPropHit = (
  throwerNum: 1 | 2,
  defender: Fighter,
  propId: string,
  propVx: number,
  ctx: Pick<CombatCtx, 'tick' | 'round' | 'defenderInput'>,
  events: EngineEvent[],
  rawDamage: number = PROP_DAMAGE,
): void => {
  const target: 1 | 2 = throwerNum === 1 ? 2 : 1;
  const dir = propVx >= 0 ? 1 : -1;
  const blocked = dir === -defender.facing && isGuarding(defender, ctx.defenderInput);
  const damage = blocked ? Math.max(1, Math.round(rawDamage * CHIP_RATIO)) : rawDamage;
  defender.health = Math.max(0, defender.health - damage);
  if (blocked) {
    defender.blockstun = Math.max(defender.blockstun, PROP_BLOCKSTUN);
    defender.guardIdleTicks = 0;
    raiseGuard(defender);
  } else {
    interruptAttack(defender);
    defender.xrayTick = null;
    defender.state = 'hit';
    defender.stateTicks = 0;
    defender.hitstun = PROP_HITSTUN;
    defender.blockstun = 0;
  }
  defender.vx += dir * (blocked ? 0.3 : 0.6) * PUSHBACK_IMPULSE;
  events.push({
    index: events.length,
    player: throwerNum,
    target,
    tick: ctx.tick,
    round: ctx.round,
    type: 'prop_hit',
    quality: blocked ? 'blocked' : 'hit',
    damage,
    rawDamage,
    health: defender.health,
    prop: propId,
  });
  if (defender.health <= 0) pushKo(defender, target, throwerNum, ctx, events);
};

/**
 * Decide un X-ray pedido este tick (D1, S6, S7). Lejos (> `XRAY_MAX_RANGE` entre las `x`) o con
 * el rival en el piso (`knockdown`, `getup`, `ko`): `xray_denied`, no gasta la barra. Rival en el
 * aire: `xray_whiff`, gasta la barra y el atacante queda `XRAY_WHIFF_RECOVERY` ticks clavado. Si
 * no: `xray_start` + `xray_hit` (compatibilidad) y devuelve `'start'` para abrir la cinemática;
 * no se puede bloquear.
 */
export const resolveXrayRequest = (
  attacker: Fighter,
  attackerNum: 1 | 2,
  defender: Fighter,
  ctx: Pick<CombatCtx, 'tick' | 'round'>,
  events: EngineEvent[],
): 'start' | 'whiff' | 'denied' | null => {
  if (!attacker.xrayRequest) return null;
  attacker.xrayRequest = false;
  if (attacker.state === 'hit' || attacker.state === 'knockdown' || attacker.state === 'ko')
    return null;
  const target: 1 | 2 = attackerNum === 1 ? 2 : 1;
  const base = { player: attackerNum, target, tick: ctx.tick, round: ctx.round };
  const push = (type: EngineEvent['type'], extra: Partial<EngineEvent> = {}): void => {
    events.push({ index: events.length, ...base, type, ...extra });
  };
  // El que recién entró por un relevo cuenta como en el piso: no se gasta la barra en vano.
  const down =
    defender.state === 'knockdown' ||
    defender.state === 'getup' ||
    defender.state === 'ko' ||
    defender.safeTicks > 0;
  if (down || distance(attacker, defender) > XRAY_MAX_RANGE) {
    push('xray_denied');
    return 'denied';
  }
  startXray(attacker);
  if (defender.y > 0) {
    push('xray_whiff');
    return 'whiff';
  }
  interruptAttack(defender);
  defender.grabbed = false;
  defender.state = 'hit';
  defender.stateTicks = 0;
  defender.vx = 0;
  defender.hitstun = 0;
  defender.blockstun = 0;
  defender.comboCount = 0;
  push('xray_start', { target: undefined });
  push('xray_hit', { health: defender.health });
  return 'start';
};

/** Golpe del X-ray ya repartido: en qué tick de la cinemática y cuánto daño. */
export interface XrayStrikePlan {
  readonly tick: number;
  readonly damage: number;
}

/**
 * Guion del X-ray (D2): `length` de la ficha (mínimo 1, si no `XRAY_CINEMATIC_TICKS`) y el 30%
 * de la vida máxima repartido según los pesos. Se ignoran golpes con peso <= 0 o tick inválido;
 * ticks >= `length` van al último. Si no queda ningún golpe, uno solo al final. Redondeo hacia
 * abajo y el último golpe (en orden de tick) absorbe el resto: la suma es exacta.
 */
export const xrayPlan = (
  def: FighterDefinition,
  defenderMaxHealth: number,
): { length: number; strikes: XrayStrikePlan[] } => {
  const script = def.xray;
  const rawLength = script?.length;
  const length =
    typeof rawLength === 'number' && Number.isFinite(rawLength) && rawLength >= 1
      ? Math.floor(rawLength)
      : XRAY_CINEMATIC_TICKS;
  const valid = (script?.hits ?? [])
    .filter(
      (h) => Number.isFinite(h.weight) && h.weight > 0 && Number.isFinite(h.tick) && h.tick >= 0,
    )
    .map((h) => ({ tick: Math.min(Math.floor(h.tick), length - 1), weight: h.weight }));
  const hits = valid.length > 0 ? valid : [{ tick: length - 1, weight: 1 }];
  hits.sort((a, b) => a.tick - b.tick);
  const total = Math.round(defenderMaxHealth * XRAY_DAMAGE_RATIO);
  const sum = hits.reduce((acc, h) => acc + h.weight, 0);
  let given = 0;
  const strikes = hits.map((h, i) => {
    const damage = i === hits.length - 1 ? total - given : Math.floor((total * h.weight) / sum);
    given += damage;
    return { tick: h.tick, damage };
  });
  return { length, strikes };
};
