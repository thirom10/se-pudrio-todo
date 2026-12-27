/**
 * La CPU en la pelea 3D: le suma los costados a la de siempre (`ai.ts`).
 *
 * Le muestra la pelea de costado (`flatten`), así decide como en la clásica, y encima de eso resuelve
 * lo que ahí no existe: esquivar golpes derechos, rodear, romper lo que le corta el paso, salir de
 * contra la pared y pegarle al que camina de costado. En la clásica devuelve lo mismo que la original, tick por tick.
 */

import { AI_ATTACK_RANGE, AI_PROFILES, mulberry32 } from './ai';
import type { AiDifficulty } from './ai';
import { HOP_TICKS, SIDE_TAP_TICKS } from './constants';
import { flatten, isFree, sweeps } from './depth';
import type {
  AttackSlot,
  DepthArena,
  FighterSnapshot,
  FloorVector,
  InputFrame,
  InputSource,
  MatchState,
} from './types';

/** Los que van derecho: se esquivan de costado. */
const STRAIGHT: ReadonlySet<AttackSlot> = new Set(['punch_light', 'punch_heavy', 'special']);
/** Arriba lo justo para un salto entero: el toque corto acá es un paso al costado. */
const JUMP_HOLD = SIDE_TAP_TICKS + HOP_TICKS + 3;
/** Ticks avanzando sin acercarse para darse cuenta de que algo lo frena. */
const STUCK_TICKS = 14;
/** Cuánto camina de costado para rodear o destrabarse. */
const CIRCLE_TICKS = 26;
/** Cuántas veces de cada una rompe lo que le corta el paso en vez de rodearlo. */
const SMASH_CHANCE = 0.6;
/** Hasta dónde mira si hay lugar a los costados. */
const LOOK_AROUND = [0.5, 1, 1.5];

const place = (f: FighterSnapshot): FloorVector => ({ x: f.x, z: f.depth?.z ?? 0 });

const isFreeToMove = (f: FighterSnapshot): boolean =>
  !f.airborne &&
  f.hitstun === 0 &&
  f.blockstun === 0 &&
  ['idle', 'walk', 'crouch'].includes(f.state);

export interface AiDepthOptions {
  readonly seed?: number;
  readonly difficulty?: AiDifficulty;
}

export const withDepth = (base: InputSource, options: AiDepthOptions = {}): InputSource => {
  const profile = AI_PROFILES[options.difficulty ?? 'normal'];
  const rand = mulberry32((options.seed ?? 1) ^ 0x3d3d3d);
  /** Costado hacia el que camina (1 al fondo) y por cuánto. */
  let side = 0;
  let sideTicks = 0;
  let jumpTicks = 0;
  let stuck = 0;
  let lastDistance = 0;
  let seenAttack = 0;
  let seenProp = 0;
  let dodged = false;
  let think = 0;
  let pressed = false;

  /** Cuánto lugar tiene caminando para ese costado. */
  const room = (arena: DepthArena, at: FloorVector, axis: FloorVector, way: number): number =>
    LOOK_AROUND.filter((d) =>
      isFree(arena, { x: at.x + way * axis.z * d, z: at.z - way * axis.x * d }),
    ).length;

  const openSide = (arena: DepthArena, at: FloorVector, axis: FloorVector): number => {
    const [back, front] = [room(arena, at, axis, 1), room(arena, at, axis, -1)];
    return back === front ? (rand() < 0.5 ? 1 : -1) : back > front ? 1 : -1;
  };

  const step = (input: InputFrame, way: number): InputFrame => {
    pressed = true;
    return { ...input, up: false, down: false, sideIn: way > 0, sideOut: way < 0 };
  };

  return (state: MatchState, player: 1 | 2): InputFrame => {
    const { depth } = state;
    const flat = flatten(state);
    const input = base(flat, player);
    if (!depth || state.phase !== 'fighting' || state.cinematic) {
      side = sideTicks = jumpTicks = stuck = seenAttack = seenProp = 0;
      return input;
    }
    const me = player === 1 ? flat.p1 : flat.p2;
    const foe = player === 1 ? flat.p2 : flat.p1;
    const at = place(player === 1 ? state.p1 : state.p2);
    const dist = Math.abs(foe.x - me.x);
    const { arena, axis } = depth;
    const wasPressed = pressed;
    pressed = false;

    // --- Salto en el lugar: mantiene arriba hasta despegar ---
    if (jumpTicks > 0) {
      jumpTicks -= 1;
      if (me.state !== 'hit' && me.state !== 'knockdown')
        return { ...input, up: true, down: false };
      jumpTicks = 0;
    }
    if (input.up && !input.left && !input.right && isFreeToMove(me)) {
      jumpTicks = JUMP_HOLD;
      return input;
    }

    const attacking =
      input.punchLight || input.punchHeavy || input.kickLight || input.kickHeavy || input.grab;

    // --- Esquivar un golpe derecho o algo que le tiraron ---
    const straight = foe.state === 'attack' && STRAIGHT.has(foe.attackSlot ?? 'kick_light');
    seenAttack = straight ? seenAttack + 1 : 0;
    const coming = (state.props ?? []).some(
      (p) =>
        p.state === 'flying' &&
        p.holder !== player &&
        (p.vx ?? 0) * (at.x - p.x) + (p.vz ?? 0) * (at.z - (p.z ?? 0)) > 0,
    );
    seenProp = coming ? seenProp + 1 : 0;
    if (!straight && !coming) dodged = false;
    if (
      !dodged &&
      !attacking &&
      !wasPressed &&
      isFreeToMove(me) &&
      Math.max(dist < AI_ATTACK_RANGE + 0.8 ? seenAttack : 0, seenProp) >= profile.reactionTicks
    ) {
      dodged = true;
      if (rand() < profile.blockChance * 0.6) {
        side = 0;
        return step({ ...input, block: false }, openSide(arena, at, axis));
      }
    }

    if (!isFreeToMove(me)) {
      stuck = 0;
      side = 0;
      return input;
    }

    // --- Al que camina de costado, patada: el puño le pasa por al lado ---
    if (attacking) {
      side = 0;
      const both = input.punchHeavy && input.kickHeavy;
      const dodging = (foe.depth?.side ?? 0) !== 0;
      if (both || !dodging || rand() >= profile.guardReadChance) return input;
      if (input.punchLight) return { ...input, punchLight: false, kickLight: true };
      if (input.punchHeavy) return { ...input, punchHeavy: false, kickHeavy: true };
      return input;
    }

    // --- Algo lo frena: camina para el lado que tenga más lugar ---
    const forward = foe.x > me.x ? input.right : input.left;
    stuck = forward && dist > AI_ATTACK_RANGE && dist > lastDistance - 0.004 ? stuck + 1 : 0;
    lastDistance = dist;
    if (stuck > STUCK_TICKS && side === 0) {
      stuck = 0;
      // Si lo que está adelante se rompe, a veces prefiere romperlo.
      const look = me.depth!.look;
      const front = { ...at, facing: 1 as const, line: look };
      if (
        rand() < SMASH_CHANCE &&
        arena.obstacles.some((o) => o.toughness !== undefined && sweeps(o, front, 0, 0.8, 0.3))
      )
        return { ...input, left: false, right: false, kickHeavy: true };
      side = openSide(arena, at, axis);
      sideTicks = CIRCLE_TICKS;
    }

    // --- Rodear: de vez en cuando, y más si quedó arrinconado ---
    if (side === 0 && --think <= 0) {
      think = profile.thinkTicks * 3;
      const back = foe.x > me.x ? -1 : 1;
      const cornered =
        me.depth!.cornered ||
        !isFree(arena, { x: at.x + back * axis.x * 0.5, z: at.z + back * axis.z * 0.5 });
      if (dist < 3 && rand() < (cornered ? 0.6 : 0.12)) {
        side = openSide(arena, at, axis);
        sideTicks = CIRCLE_TICKS;
      }
    }
    if (side !== 0 && !input.block && !input.down) {
      if (--sideTicks <= 0) side = 0;
      else return step(input, side);
    }
    return input;
  };
};
