/**
 * Resolución de golpes (S8, S9): overlap de cajas, daño y scaling, chip damage, guardia rota,
 * hitstun/blockstun, pushback, knockdown, escapes de agarre y eventos del tick.
 *
 * Muta las copias internas de los luchadores que le pasa `step`; no toca definiciones ni estado global.
 */

import { anyOverlap, boxesInWorldFor } from './boxes';
import {
  CHIP_RATIO,
  COMBO_DAMAGE_FLOOR,
  COUNTER_MULT,
  GRAB_RANGE,
  GRAB_ESCAPE_WINDOW,
  GUARD_CHIP,
  GUARD_BREAK_STUN,
  PUNISH_BLOCK_DISADVANTAGE,
  PUSHBACK_IMPULSE,
  THROW_DAMAGE,
  THROW_PUSHBACK,
  XRAY_OPENING,
  clamp,
} from './constants';
import {
  activeHitboxesWorld,
  attackPhase,
  blockIsLow,
  canBeHit,
  canBlock,
  currentAttack,
  hitSegmentIndex,
  hurtboxesWorld,
  interruptAttack,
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

/** Si la guardia bloquea el nivel del golpe: `high` no se bloquea agachado, `low` sí (S13). */
export const blockMatchesLevel = (low: boolean, level: AttackLevel): boolean => {
  if (level === 'high') return !low;
  if (level === 'low') return low;
  return true;
};

/** Reducción de daño recibido por `defense` (escala 1-10, 5 = 1x). */
export const defenseScale = (def: FighterDefinition): number =>
  clamp(1 - ((def.stats.defense ?? 5) - 5) * 0.04, 0.6, 1.4);

/** Escala de daño del combo (S9): cada golpe siguiente pesa menos, con piso. */
export const comboScale = (comboCount: number, heavy: boolean): number => {
  if (comboCount <= 1) return 1;
  const step = heavy ? 0.1 : 0.08;
  return Math.max(heavy ? 0.5 : COMBO_DAMAGE_FLOOR, 1 - step * (comboCount - 1));
};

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

const pushback = (attacker: Fighter, defender: Fighter, amount: number): void => {
  if (amount <= 0) return;
  const away = defender.x >= attacker.x ? 1 : -1;
  defender.vx += away * amount * PUSHBACK_IMPULSE;
  attacker.vx -= away * amount * PUSHBACK_IMPULSE * 0.4;
};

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
    resolveGrab(attacker, attackerNum, attackerDef, defender, defenderDef, attack, ctx, events);
    return;
  }
  if (!canBeHit(defender)) return;

  const hitboxes = activeHitboxesWorld(attacker, attackerDef);
  if (hitboxes.length === 0) return;
  if (!anyOverlap(hitboxes, hurtboxesWorld(defender, defenderDef))) return;

  markSegmentConsumed(attacker, seg);

  // Un golpe alto pasa por encima del agachado: no encuentra a nadie (S13).
  if (attack.level === 'high' && blockIsLow(defender)) {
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

  const blocking = canBlock(defender) && blockMatchesLevel(blockIsLow(defender), attack.level);
  if (blocking) {
    applyBlock(attacker, attackerNum, attackerDef, defender, defenderDef, attack, ctx, events);
    return;
  }
  applyHit(attacker, attackerNum, attackerDef, defender, defenderDef, attack, ctx, events);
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
  if (blockIsLow(defender)) defender.guard.crouching = true;
  attacker.chainConfirmed = true;
  pushback(attacker, defender, attack.pushback * 0.5);
  // Ventaja del atacante al bloquear: un fuerte deja más recovery propio que un ligero.
  attacker.recovery = attack.frames.recovery;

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
  const raw = attack.damage * strengthScale(attackerDef);
  const scaled =
    raw * comboScale(defender.comboCount + 1, attack.heavy) * defenseScale(defenderDef);
  const damage = Math.max(1, Math.round(scaled * (counter ? COUNTER_MULT : 1)));

  defender.health = Math.max(0, defender.health - damage);
  defender.comboCount += 1;
  attacker.chainConfirmed = true;
  const quality = defender.comboCount > 1 ? 'combo' : counter ? 'counter' : 'hit';
  defender.guard.crouching = false;

  if (attack.knockdown || defender.health <= 0) {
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
  pushback(attacker, defender, attack.pushback);
  attacker.recovery = attack.frames.recovery;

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

const resolveGrab = (
  attacker: Fighter,
  attackerNum: 1 | 2,
  attackerDef: FighterDefinition,
  defender: Fighter,
  defenderDef: FighterDefinition,
  attack: AttackData,
  ctx: CombatCtx,
  events: EngineEvent[],
): void => {
  if (!canBeHit(defender)) return;
  const gap =
    defender.x >= attacker.x
      ? defender.x - defender.pushBox.halfWidth - (attacker.x + attacker.pushBox.halfWidth)
      : attacker.x - attacker.pushBox.halfWidth - (defender.x + defender.pushBox.halfWidth);
  const grabbed =
    gap <= GRAB_RANGE ||
    anyOverlap(activeHitboxesWorld(attacker, attackerDef), hurtboxesWorld(defender, defenderDef));
  if (!grabbed) return;
  const seg = hitSegmentIndex(attacker, attackerDef);
  if (seg >= 0) markSegmentConsumed(attacker, seg);
  const target: 1 | 2 = attackerNum === 1 ? 2 : 1;

  // Escape: dentro de la ventana, el defensor aprieta su botón de agarre y el throw se desconecta.
  if (ctx.defenderInput.grab && (attacker.grabTick ?? 0) <= GRAB_ESCAPE_WINDOW) {
    pushback(attacker, defender, THROW_PUSHBACK * 0.6);
    events.push({
      index: events.length,
      player: attackerNum,
      target,
      tick: ctx.tick,
      round: ctx.round,
      type: 'hit',
      quality: 'whiff',
      damage: 0,
      health: defender.health,
      slot: 'grab',
    });
    return;
  }

  const damage = Math.max(
    1,
    Math.round(
      (attack.damage || THROW_DAMAGE) * strengthScale(attackerDef) * defenseScale(defenderDef),
    ),
  );
  defender.health = Math.max(0, defender.health - damage);
  defender.state = 'knockdown';
  defender.stateTicks = 0;
  defender.hitstun = 0;
  defender.blockstun = 0;
  defender.comboCount = 0;
  defender.vy = 0.1;
  pushback(attacker, defender, attack.pushback || THROW_PUSHBACK);

  events.push({
    index: events.length,
    player: attackerNum,
    target,
    tick: ctx.tick,
    round: ctx.round,
    type: 'hit',
    quality: 'throw',
    damage,
    rawDamage: damage,
    health: defender.health,
    slot: 'grab',
  });

  if (defender.health <= 0) {
    defender.state = 'ko';
    defender.stateTicks = 0;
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

/**
 * Golpe de apertura del X-ray (S12): imbloqueable pero esquivable. Conecta si en su fase activa
 * la hitbox toca al rival y el rival está en el piso; si la fase activa pasa sin conectar, falla.
 * Devuelve `'hit'` o `'whiff'` el tick en que se decide, si no `null`.
 */
export const resolveXrayOpening = (
  attacker: Fighter,
  attackerNum: 1 | 2,
  defender: Fighter,
  defenderDef: FighterDefinition,
  ctx: Pick<CombatCtx, 'tick' | 'round'>,
  events: EngineEvent[],
): 'hit' | 'whiff' | null => {
  if (attacker.xrayTick === null || attacker.xrayResolved || attacker.state !== 'attack')
    return null;
  const target: 1 | 2 = attackerNum === 1 ? 2 : 1;
  const phase = attackPhase(XRAY_OPENING.frames, attacker.xrayTick);
  if (phase === 'startup') return null;
  if (phase === 'active') {
    if (!canBeHit(defender) || defender.y > 0) return null;
    const boxes = boxesInWorldFor(
      XRAY_OPENING.hitboxes,
      attacker.xrayTick,
      attacker.x,
      attacker.y,
      attacker.facing,
    );
    if (!anyOverlap(boxes, hurtboxesWorld(defender, defenderDef))) return null;
    attacker.xrayResolved = true;
    attacker.vx = 0;
    interruptAttack(defender);
    defender.state = 'hit';
    defender.stateTicks = 0;
    defender.vx = 0;
    defender.hitstun = 0;
    defender.blockstun = 0;
    defender.comboCount = 0;
    events.push({
      index: events.length,
      player: attackerNum,
      target,
      tick: ctx.tick,
      round: ctx.round,
      type: 'xray_hit',
      health: defender.health,
    });
    return 'hit';
  }
  attacker.xrayResolved = true;
  events.push({
    index: events.length,
    player: attackerNum,
    target,
    tick: ctx.tick,
    round: ctx.round,
    type: 'xray_whiff',
  });
  return 'whiff';
};
