/**
 * Rival de la CPU para el modo 1 jugador (S5).
 *
 * TypeScript puro y determinístico: el azar sale de un PRNG con semilla (mulberry32) y la
 * memoria vive en el closure. Misma semilla + misma secuencia de estados → mismos inputs.
 * Solo lee campos públicos de `MatchState`; `meter` y `cinematic` pueden faltar.
 */

import { NEUTRAL_INPUT } from './types';
import type { FighterSnapshot, InputFrame, InputSource, MatchState } from './types';

export type AiDifficulty = 'facil' | 'normal' | 'dificil';

export interface AiOptions {
  readonly seed?: number;
  readonly difficulty?: AiDifficulty;
}

export interface AiProfile {
  /** Ticks que tarda en reaccionar a un ataque del rival. */
  readonly reactionTicks: number;
  /** Probabilidad de bloquear un ataque del rival en rango. */
  readonly blockChance: number;
  /** Probabilidad de agacharse para bloquear un `crouch_kick`. */
  readonly lowBlockChance: number;
  /** Probabilidad por decisión de atacar cuando está en rango. */
  readonly attackChance: number;
  /** Ticks entre decisiones de movimiento/ataque. */
  readonly thinkTicks: number;
  /** Probabilidad de usar el X-ray cuando puede. */
  readonly xrayChance: number;
}

export const AI_PROFILES: Readonly<Record<AiDifficulty, AiProfile>> = {
  facil: {
    reactionTicks: 22,
    blockChance: 0.15,
    lowBlockChance: 0.1,
    attackChance: 0.35,
    thinkTicks: 18,
    xrayChance: 0.2,
  },
  normal: {
    reactionTicks: 12,
    blockChance: 0.45,
    lowBlockChance: 0.35,
    attackChance: 0.55,
    thinkTicks: 10,
    xrayChance: 0.5,
  },
  dificil: {
    reactionTicks: 5,
    blockChance: 0.8,
    lowBlockChance: 0.7,
    attackChance: 0.75,
    thinkTicks: 6,
    xrayChance: 0.9,
  },
};

/** Distancia entre centros desde la que intenta pegar. */
export const AI_ATTACK_RANGE = 1.3;
/** Distancia para usar el X-ray. */
export const AI_XRAY_RANGE = 1.4;

/** PRNG mulberry32: estado de 32 bits, salida en [0, 1). */
export const mulberry32 = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type Plan = 'approach' | 'retreat' | 'wait' | 'jump' | 'attack';
type Button = 'punchLight' | 'punchHeavy' | 'kickLight' | 'kickHeavy';

const BUTTONS: readonly Button[] = ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy'];
const ATTACK_KEYS = [...BUTTONS, 'grab'] as const;

const canAct = (f: FighterSnapshot): boolean =>
  f.state !== 'ko' &&
  f.state !== 'hit' &&
  f.state !== 'knockdown' &&
  f.state !== 'getup' &&
  f.state !== 'attack' &&
  f.hitstun === 0 &&
  !f.airborne;

export const createAi = (options: AiOptions = {}): InputSource => {
  const profile = AI_PROFILES[options.difficulty ?? 'normal'];
  const rand = mulberry32(options.seed ?? 1);
  let prev: InputFrame = NEUTRAL_INPUT;
  let plan: Plan = 'wait';
  let planTicks = 0;
  /** Ticks que el rival lleva atacando (0 = no ataca). */
  let seenAttack = 0;
  /** Decisión de defensa tomada para el ataque actual del rival. */
  let defense: 'none' | 'high' | 'low' | null = null;
  let defenseHold = 0;

  const out = (frame: InputFrame): InputFrame => {
    // Flanco de subida: si un botón de ataque quedó apretado, se suelta este tick.
    let next = frame;
    for (const k of ATTACK_KEYS) {
      if (next[k] && prev[k]) next = { ...next, [k]: false };
    }
    prev = next;
    return next;
  };

  return (state: MatchState, player: 1 | 2): InputFrame => {
    const me = player === 1 ? state.p1 : state.p2;
    const foe = player === 1 ? state.p2 : state.p1;
    if (state.cinematic || state.phase !== 'fighting' || me.state === 'ko') {
      seenAttack = 0;
      defense = null;
      return out(NEUTRAL_INPUT);
    }

    const dx = foe.x - me.x;
    const dist = Math.abs(dx);
    const toward = dx >= 0 ? { right: true } : { left: true };
    const away = dx >= 0 ? { left: true } : { right: true };

    // --- Defensa: el rival ataca en rango ---
    const foeAttacking = foe.state === 'attack' && foe.attackSlot !== null;
    seenAttack = foeAttacking ? seenAttack + 1 : 0;
    if (!foeAttacking && defenseHold > 0) defenseHold -= 1;
    if (!foeAttacking && defenseHold === 0) defense = null;
    if (foeAttacking && dist < AI_ATTACK_RANGE + 0.6 && seenAttack >= profile.reactionTicks) {
      if (defense === null) {
        const low = foe.attackSlot === 'crouch_kick' || foe.attackSlot === 'crouch_punch';
        if (low) defense = rand() < profile.lowBlockChance ? 'low' : 'none';
        else defense = rand() < profile.blockChance ? 'high' : 'none';
        defenseHold = 6;
      }
    }
    if (defense === 'high' && !me.airborne) return out({ ...NEUTRAL_INPUT, block: true });
    if (defense === 'low' && !me.airborne) return out({ ...NEUTRAL_INPUT, down: true });

    if (!canAct(me)) return out(NEUTRAL_INPUT);

    // --- X-ray: K + I en el mismo tick con la barra llena ---
    const meter = me.meter ?? 0;
    if (meter >= 1 && dist <= AI_XRAY_RANGE && !foe.airborne && foe.state !== 'ko') {
      if (rand() < profile.xrayChance) {
        return out({ ...NEUTRAL_INPUT, punchHeavy: true, kickHeavy: true });
      }
    }

    // --- Plan de movimiento / ataque ---
    if (planTicks <= 0) {
      const r = rand();
      if (dist > AI_ATTACK_RANGE) {
        plan = r < 0.75 ? 'approach' : r < 0.85 ? 'jump' : r < 0.93 ? 'wait' : 'retreat';
      } else {
        const a = profile.attackChance;
        plan = r < a ? 'attack' : r < a + 0.15 ? 'retreat' : r < a + 0.2 ? 'jump' : 'wait';
      }
      planTicks = profile.thinkTicks + Math.floor(rand() * profile.thinkTicks);
    }
    planTicks -= 1;

    switch (plan) {
      case 'approach':
        if (dist <= AI_ATTACK_RANGE * 0.8) {
          planTicks = 0;
          return out(NEUTRAL_INPUT);
        }
        return out({ ...NEUTRAL_INPUT, ...toward });
      case 'retreat':
        return out({ ...NEUTRAL_INPUT, ...away });
      case 'jump':
        plan = 'wait';
        return out({ ...NEUTRAL_INPUT, up: true, ...(dist > AI_ATTACK_RANGE ? toward : {}) });
      case 'attack': {
        if (dist > AI_ATTACK_RANGE) {
          plan = 'approach';
          return out({ ...NEUTRAL_INPUT, ...toward });
        }
        plan = 'wait';
        planTicks = Math.min(planTicks, 4);
        const r = rand();
        if (r < 0.2) {
          return out({
            ...NEUTRAL_INPUT,
            down: true,
            [r < 0.1 ? 'punchLight' : 'kickLight']: true,
          });
        }
        const button = BUTTONS[Math.floor(rand() * BUTTONS.length)] ?? 'punchLight';
        return out({ ...NEUTRAL_INPUT, [button]: true });
      }
      case 'wait':
        return out(NEUTRAL_INPUT);
    }
  };
};
