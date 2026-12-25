/**
 * Rival de la CPU para el modo 1 jugador (S5).
 *
 * TypeScript puro y determinístico: el azar sale de un PRNG con semilla (mulberry32) y la
 * memoria vive en el closure. Misma semilla + misma secuencia de estados → mismos inputs.
 * Solo lee campos públicos de `MatchState`; `meter` y `cinematic` pueden faltar.
 */

import { HOP_TICKS } from './constants';
import { NEUTRAL_INPUT } from './types';
import type {
  FighterSnapshot,
  InputFrame,
  InputSource,
  MatchState,
  MotionDirection,
  SpecialInput,
} from './types';

export type AiDifficulty = 'facil' | 'normal' | 'dificil';

export interface AiOptions {
  readonly seed?: number;
  readonly difficulty?: AiDifficulty;
  /** Especiales del personaje y a qué distancia le conviene usarlos. Sin esto no los usa. */
  readonly specials?: readonly AiSpecial[];
  /** Agilidad (1-10): los rápidos entran, pegan y salen; los pesados se quedan encima. */
  readonly speed?: number;
  /** Pelea de lejos: usa mucho más los especiales, entra menos y sale después de pegar. */
  readonly zoner?: boolean;
}

export interface AiSpecial {
  readonly input: SpecialInput;
  /** Distancia entre centros (m) a la que lo usa. */
  readonly from: number;
  readonly to: number;
}

export interface AiProfile {
  /** Ticks que tarda en reaccionar a un ataque del rival. */
  readonly reactionTicks: number;
  /** Probabilidad de bloquear un ataque del rival en rango. */
  readonly blockChance: number;
  /** Probabilidad de agacharse para bloquear un golpe bajo. */
  readonly lowBlockChance: number;
  /** Probabilidad por decisión de atacar cuando está en rango. */
  readonly attackChance: number;
  /** Ticks entre decisiones de movimiento/ataque. */
  readonly thinkTicks: number;
  /** Probabilidad de usar el X-ray cuando puede. */
  readonly xrayChance: number;
  /** Probabilidad de seguir la cadena cuando un golpe conecta. */
  readonly comboChance: number;
  /** Probabilidad por decisión de tirar un especial a su distancia. */
  readonly specialChance: number;
  /** Probabilidad de castigar con un fuerte a un rival que quedó expuesto. */
  readonly punishChance: number;
  /** Probabilidad, por salto propio, de pegar en el aire. */
  readonly airChance: number;
  /** Probabilidad, por salto del rival, de bajarlo con un gancho. */
  readonly antiAirChance: number;
  /** Probabilidad de elegir el golpe que le entra a la guardia que ve (alta o baja). */
  readonly guardReadChance: number;
  /** Probabilidad de acercarse corriendo cuando está lejos. */
  readonly runChance: number;
  /** Probabilidad de esquivar para atrás en vez de bloquear, o al retirarse. */
  readonly backdashChance: number;
}

export const AI_PROFILES: Readonly<Record<AiDifficulty, AiProfile>> = {
  facil: {
    reactionTicks: 22,
    blockChance: 0.15,
    lowBlockChance: 0.1,
    attackChance: 0.35,
    thinkTicks: 18,
    xrayChance: 0.2,
    comboChance: 0.25,
    specialChance: 0.04,
    punishChance: 0.1,
    airChance: 0.3,
    antiAirChance: 0.05,
    guardReadChance: 0.15,
    runChance: 0.1,
    backdashChance: 0.03,
  },
  normal: {
    reactionTicks: 12,
    blockChance: 0.45,
    lowBlockChance: 0.35,
    attackChance: 0.55,
    thinkTicks: 10,
    xrayChance: 0.5,
    comboChance: 0.6,
    specialChance: 0.07,
    punishChance: 0.4,
    airChance: 0.6,
    antiAirChance: 0.2,
    guardReadChance: 0.4,
    runChance: 0.3,
    backdashChance: 0.1,
  },
  dificil: {
    reactionTicks: 5,
    blockChance: 0.8,
    lowBlockChance: 0.7,
    attackChance: 0.6,
    thinkTicks: 8,
    xrayChance: 0.9,
    comboChance: 0.85,
    specialChance: 0.1,
    punishChance: 0.8,
    airChance: 0.85,
    antiAirChance: 0.45,
    guardReadChance: 0.7,
    runChance: 0.5,
    backdashChance: 0.15,
  },
};

/** Distancia entre centros desde la que intenta pegar. */
export const AI_ATTACK_RANGE = 1.3;
/** Más lejos que esto, puede acercarse corriendo. */
const AI_RUN_RANGE = 2.2;
/** Hasta esta distancia, salta corto para acercarse. */
const AI_HOP_RANGE = 2.3;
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
/** En salto prefiere las patadas, que son las que más abajo llegan. */
const AIR_BUTTONS: readonly Button[] = ['kickHeavy', 'kickLight', 'kickHeavy', 'punchHeavy'];
/** Desde esta altura (m) para abajo larga el golpe en salto. */
const AIR_ATTACK_HEIGHT = 1.35;
const ATTACK_KEYS = [...BUTTONS, 'grab'] as const;

/** Un tick de una secuencia preparada; las direcciones son relativas al rival. */
interface Step {
  readonly dir?: MotionDirection;
  readonly button?: Button;
  readonly up?: boolean;
}

/** Dos toques hacia `dir`: soltar, tocar, soltar, tocar. */
const doubleTap = (dir: 'forward' | 'back'): Step[] => [{}, { dir }, {}, { dir }];
/** Arriba lo justo para un salto entero; con un solo tick saldría corto. */
const fullJump = (dir?: 'forward'): Step[] =>
  Array.from({ length: HOP_TICKS + 1 }, () => ({ up: true, dir }));

/** Cuántas veces más usa los especiales el que pelea de lejos. */
const ZONER_SPECIALS = 4;

/** Cada paso de la secuencia dura 2 ticks y el botón sale junto con el último. */
const motionSteps = (special: SpecialInput): Step[] => {
  const button: Button = special.button === 'kick' ? 'kickLight' : 'punchLight';
  const steps = special.motion.flatMap((dir): Step[] => [{ dir }, { dir }]);
  return [...steps, { dir: special.motion[special.motion.length - 1], button }];
};

const NEXT_IN_CHAIN: Readonly<Partial<Record<string, readonly Button[]>>> = {
  punch_light: ['kickLight', 'punchHeavy', 'kickHeavy'],
  kick_light: ['punchHeavy', 'kickHeavy', 'punchLight'],
  crouch_punch: ['punchHeavy', 'kickHeavy'],
};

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
  /** Ticks que el rival lleva en el aire, y agachado o cubriéndose de pie. */
  let seenAir = 0;
  let seenCrouch = 0;
  let seenBlock = 0;
  /** Ya decidió si pega en este salto, y si baja al rival en el suyo. */
  let airDecided = false;
  let antiAirDecided = false;
  /** Decisión de defensa tomada para el ataque actual del rival. */
  let defense: 'none' | 'high' | 'low' | null = null;
  let defenseHold = 0;
  /** Secuencia en curso (especiales): se juega entera salvo que le peguen. */
  let queue: Step[] = [];
  /** Ya decidió si sigue la cadena desde el ataque en curso. */
  let chainDecided: string | null = null;
  const specials = options.specials ?? [];
  const zoner = options.zoner === true;
  /** Los ágiles y los que pelean de lejos pegan y salen. */
  const agile = zoner || (options.speed ?? 5) >= 8;

  const out = (frame: InputFrame): InputFrame => {
    // Flanco de subida: si un botón de ataque quedó apretado, se suelta este tick.
    let clean = frame;
    for (const k of ATTACK_KEYS) {
      if (clean[k] && prev[k]) clean = { ...clean, [k]: false };
    }
    prev = clean;
    return clean;
  };

  return (state: MatchState, player: 1 | 2): InputFrame => {
    const me = player === 1 ? state.p1 : state.p2;
    const foe = player === 1 ? state.p2 : state.p1;
    if (state.cinematic || state.phase !== 'fighting' || me.state === 'ko') {
      seenAttack = 0;
      defense = null;
      queue = [];
      return out(NEUTRAL_INPUT);
    }

    const dx = foe.x - me.x;
    const dist = Math.abs(dx);
    const toward = dx >= 0 ? { right: true } : { left: true };
    const away = dx >= 0 ? { left: true } : { right: true };

    // --- Secuencia en curso ---
    if (me.state === 'hit' || me.state === 'knockdown') queue = [];
    const next = queue.shift();
    if (next) {
      const d = next.dir ?? '';
      return out({
        ...NEUTRAL_INPUT,
        up: next.up === true,
        down: d.includes('down'),
        ...(d.includes('forward') ? toward : d.includes('back') ? away : {}),
        ...(next.button ? { [next.button]: true } : {}),
      });
    }

    // --- Cadena: si el golpe conectó, sigue con otro ---
    if (me.state !== 'attack') chainDecided = null;
    else if (me.attackSlot !== null && chainDecided !== me.attackSlot) {
      const connected = foe.state === 'hit' || foe.blockstun > 0;
      if (connected && me.consumedSegments.length > 0) {
        chainDecided = me.attackSlot;
        // Contra una guardia la corta antes, para no regalarse.
        const chance = profile.comboChance * (foe.blockstun > 0 ? 0.4 : 1);
        if (rand() < chance) {
          const heavy = me.attackSlot === 'punch_heavy' || me.attackSlot === 'kick_heavy';
          const close = specials.find((s) => s.from <= dist && dist <= s.to + 0.4);
          if (heavy && close) queue = motionSteps(close.input);
          const chain = NEXT_IN_CHAIN[me.attackSlot];
          if (chain) {
            const r = rand();
            const button = chain[Math.floor(r * r * chain.length)]!;
            return out({ ...NEUTRAL_INPUT, [button]: true });
          }
        }
        // El ágil pega y sale.
        if (agile && rand() < 0.4) {
          plan = 'retreat';
          planTicks = 14;
        }
      }
    }

    // --- Defensa: el rival ataca en rango ---
    const foeAttacking = foe.state === 'attack' && foe.attackSlot !== null;
    seenAttack = foeAttacking ? seenAttack + 1 : 0;
    seenAir = foe.airborne ? seenAir + 1 : 0;
    seenCrouch = foe.state === 'crouch' ? seenCrouch + 1 : 0;
    seenBlock = foe.state === 'block' ? seenBlock + 1 : 0;
    if (seenAir === 0) antiAirDecided = false;
    if (!me.airborne) airDecided = false;
    // Un golpe en salto se ve venir desde que el rival despega.
    const seen = foe.airAttack && foe.airborne ? Math.max(seenAttack, seenAir) : seenAttack;
    if (!foeAttacking && defenseHold > 0) defenseHold -= 1;
    if (!foeAttacking && defenseHold === 0) defense = null;
    if (foeAttacking && dist < AI_ATTACK_RANGE + 0.6 && seen >= profile.reactionTicks) {
      if (defense === null) {
        const low = foe.attackLevel === 'low';
        if (low) defense = rand() < profile.lowBlockChance ? 'low' : 'none';
        else defense = rand() < profile.blockChance ? 'high' : 'none';
        defenseHold = 6;
        if (defense !== 'none' && rand() < profile.backdashChance) {
          defense = 'none';
          queue = doubleTap('back');
        }
      }
    }
    if (defense === 'high' && !me.airborne) return out({ ...NEUTRAL_INPUT, block: true });
    if (defense === 'low' && !me.airborne)
      return out({ ...NEUTRAL_INPUT, down: true, block: true });

    // --- En el aire: al bajar cerca del rival, larga un golpe ---
    if (me.state === 'jump' && me.vy < 0 && me.y < AIR_ATTACK_HEIGHT && !airDecided) {
      const delante = dx * me.facing > 0;
      if (dist < 1.6 && delante) {
        airDecided = true;
        if (rand() < profile.airChance) {
          const button = AIR_BUTTONS[Math.floor(rand() * AIR_BUTTONS.length)]!;
          return out({ ...NEUTRAL_INPUT, [button]: true });
        }
      }
    }

    if (!canAct(me)) return out(NEUTRAL_INPUT);

    // --- Antiaéreo: el rival viene cayendo encima ---
    if (
      foe.airborne &&
      foe.state !== 'hit' &&
      foe.vy < 0 &&
      dist < AI_ATTACK_RANGE &&
      seenAir >= profile.reactionTicks &&
      !antiAirDecided
    ) {
      antiAirDecided = true;
      if (rand() < profile.antiAirChance)
        return out({ ...NEUTRAL_INPUT, down: true, punchLight: true });
    }

    // --- X-ray: K + I en el mismo tick con la barra llena ---
    const meter = me.meter ?? 0;
    if (meter >= 1 && dist <= AI_XRAY_RANGE && !foe.airborne && foe.state !== 'ko') {
      if (rand() < profile.xrayChance) {
        return out({ ...NEUTRAL_INPUT, punchHeavy: true, kickHeavy: true });
      }
    }

    // --- Castigo: el rival quedó expuesto (falló un X-ray o le bloquearon un fuerte) ---
    const exposed = foe.recovery > 8 || (foe.xrayTick ?? null) !== null;
    if (exposed && dist <= AI_ATTACK_RANGE && plan !== 'attack') {
      if (rand() < profile.punishChance) {
        plan = 'retreat';
        planTicks = 4;
        return out({ ...NEUTRAL_INPUT, [rand() < 0.5 ? 'punchHeavy' : 'kickHeavy']: true });
      }
    }

    // --- Plan de movimiento / ataque ---
    if (planTicks <= 0) {
      const usable = specials.filter((s) => s.from <= dist && dist <= s.to);
      if (usable.length > 0 && rand() < profile.specialChance * (zoner ? ZONER_SPECIALS : 1)) {
        queue = motionSteps(usable[Math.floor(rand() * usable.length)]!.input);
        plan = 'wait';
        planTicks = profile.thinkTicks;
        return out(NEUTRAL_INPUT);
      }
      const r = rand();
      if (dist > AI_ATTACK_RANGE) {
        // El que tira cosas no tiene apuro por acercarse.
        plan = zoner
          ? r < 0.5
            ? 'approach'
            : r < 0.56
              ? 'jump'
              : r < 0.8
                ? 'wait'
                : 'retreat'
          : r < 0.75
            ? 'approach'
            : r < 0.85
              ? 'jump'
              : r < 0.93
                ? 'wait'
                : 'retreat';
        if (plan === 'approach' && dist > AI_RUN_RANGE && rand() < profile.runChance)
          queue = doubleTap('forward');
      } else {
        const a = profile.attackChance;
        plan = r < a ? 'attack' : r < a + 0.15 ? 'retreat' : r < a + 0.2 ? 'jump' : 'wait';
      }
      planTicks = profile.thinkTicks + Math.floor(rand() * profile.thinkTicks);
      if (plan === 'retreat' && rand() < profile.backdashChance) queue = doubleTap('back');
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
        // A media distancia entra con un salto corto; el entero le pasaría por encima.
        if (dist > AI_ATTACK_RANGE && dist < AI_HOP_RANGE)
          return out({ ...NEUTRAL_INPUT, up: true, ...toward });
        queue = fullJump(dist > AI_ATTACK_RANGE ? 'forward' : undefined);
        return out(NEUTRAL_INPUT);
      case 'attack': {
        if (dist > AI_ATTACK_RANGE) {
          plan = 'approach';
          return out({ ...NEUTRAL_INPUT, ...toward });
        }
        plan = 'wait';
        planTicks = Math.min(planTicks, 4);
        // Lee la guardia: al agachado le va por arriba o al medio; al que se cubre de pie, abajo.
        const crouched = seenCrouch >= profile.reactionTicks;
        const covered = seenBlock >= profile.reactionTicks;
        if ((crouched || covered) && rand() < profile.guardReadChance) {
          if (covered) return out({ ...NEUTRAL_INPUT, down: true, kickLight: true });
          if (foe.crouchGuard) {
            queue = fullJump();
            return out(NEUTRAL_INPUT);
          }
          return out(
            rand() < 0.5
              ? { ...NEUTRAL_INPUT, kickLight: true }
              : { ...NEUTRAL_INPUT, down: true, punchLight: true },
          );
        }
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
