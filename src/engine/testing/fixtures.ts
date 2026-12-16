/**
 * Fixture de `FighterDefinition` y utilidades de testeo del motor.
 *
 * Los timings son plausibles para un fighting 2D a 60 Hz (S12): los ligeros son rápidos y
 * castigables, los pesados lentos y más castigos, el `special` tira alto y el `crouch_kick` barre bajo.
 */

import { createMatch, step } from '../match';
import { advanceFighter, createFighter, defaultArena, type Fighter } from '../fighter';
import { NEUTRAL_INPUT } from '../types';
import type {
  AttackData,
  AttackSlot,
  EngineEvent,
  FighterDefinition,
  InputFrame,
  MatchState,
} from '../types';

/** Arma un `InputFrame` completo a partir de los campos nombrados. */
export const mkInput = (over: Partial<InputFrame> = {}): InputFrame => ({
  ...NEUTRAL_INPUT,
  ...over,
});

const mkAttack = (
  over: Partial<AttackData> & Pick<AttackData, 'frames' | 'hitboxes'>,
): AttackData => ({
  damage: 8,
  pushback: 0.5,
  hitstun: 15,
  blockstun: 10,
  level: 'mid',
  heavy: false,
  ...over,
});

export const FIXTURE_ATTACKS: Readonly<Record<AttackSlot, AttackData>> = {
  punch_light: mkAttack({
    frames: { startup: 4, active: 3, recovery: 9 },
    damage: 5,
    pushback: 0.3,
    hitstun: 12,
    blockstun: 8,
    hitboxes: [{ from: 4, to: 6, box: { x: 0.35, y: 1.05, w: 0.8, h: 0.35 } }],
  }),
  punch_heavy: mkAttack({
    frames: { startup: 9, active: 4, recovery: 20 },
    damage: 12,
    pushback: 0.8,
    hitstun: 20,
    blockstun: 14,
    heavy: true,
    hitboxes: [{ from: 9, to: 12, box: { x: 0.4, y: 1.0, w: 0.95, h: 0.45 } }],
  }),
  kick_light: mkAttack({
    frames: { startup: 6, active: 3, recovery: 12 },
    damage: 6,
    pushback: 0.4,
    hitstun: 14,
    blockstun: 9,
    hitboxes: [{ from: 6, to: 8, box: { x: 0.4, y: 0.75, w: 0.9, h: 0.35 } }],
  }),
  kick_heavy: mkAttack({
    frames: { startup: 12, active: 5, recovery: 26 },
    damage: 15,
    pushback: 1.0,
    hitstun: 22,
    blockstun: 16,
    heavy: true,
    hitboxes: [{ from: 12, to: 16, box: { x: 0.45, y: 0.7, w: 1.05, h: 0.45 } }],
  }),
  crouch_punch: mkAttack({
    frames: { startup: 5, active: 3, recovery: 10 },
    damage: 4,
    pushback: 0.2,
    hitstun: 12,
    blockstun: 8,
    level: 'low',
    hitboxes: [{ from: 5, to: 7, box: { x: 0.3, y: 0.25, w: 0.7, h: 0.3 } }],
  }),
  crouch_kick: mkAttack({
    frames: { startup: 7, active: 4, recovery: 15 },
    damage: 6,
    pushback: 0.35,
    hitstun: 15,
    blockstun: 10,
    level: 'low',
    hitboxes: [{ from: 7, to: 10, box: { x: 0.3, y: 0.05, w: 0.95, h: 0.35 } }],
  }),
  grab: mkAttack({
    frames: { startup: 2, active: 6, recovery: 24 },
    damage: 10,
    pushback: 0.6,
    hitstun: 30,
    blockstun: 0,
    knockdown: true,
    hitboxes: [{ from: 2, to: 7, box: { x: 0.2, y: 0.6, w: 0.55, h: 0.7 } }],
  }),
  special: mkAttack({
    frames: { startup: 10, active: 6, recovery: 30 },
    damage: 18,
    pushback: 1.4,
    hitstun: 26,
    blockstun: 18,
    level: 'high',
    heavy: true,
    hitboxes: [{ from: 10, to: 15, box: { x: 0.35, y: 1.15, w: 1.1, h: 0.5 } }],
  }),
};

/** Personaje de prueba: stats 5 en todo, los 8 slots cubiertos. */
export const FIXTURE: FighterDefinition = {
  id: 'fixture',
  stats: { speed: 5, strength: 5, stamina: 5 },
  attacks: FIXTURE_ATTACKS,
};

/** Copia editable de la fixture (`variant` parcha stats o campos de definición). */
export const fixtureFighter = (variant: Partial<FighterDefinition> = {}): FighterDefinition => ({
  ...FIXTURE,
  ...variant,
});

/** Parcha un slot del definition (para probar levels, knockdown, etc.). */
export const withAttack = (
  base: FighterDefinition,
  slot: AttackSlot,
  over: Partial<AttackData>,
): FighterDefinition => ({
  ...base,
  attacks: { ...base.attacks, [slot]: { ...base.attacks[slot], ...over } },
});

/** Guardia máxima que da un definition (S9: stamina manda en la guardia). */
export const createGuard = (def: FighterDefinition): number => createFighter(def, 0, 1).guard.max;

/** Luchador del fixture a una distancia dada, mirando a `facing`. */
export const makeFighter = (def: FighterDefinition = FIXTURE, x = 0, facing: -1 | 1 = 1): Fighter =>
  createFighter(def, x, facing, defaultArena);

/** Corre `steps` sobre un pair de luchadores independientes (S12: tests de estados y cajas). */
export const runFighter = (
  def: FighterDefinition,
  inputs: readonly InputFrame[],
  x = 0,
  facing: -1 | 1 = 1,
): Fighter => {
  const f = createFighter(def, x, facing, defaultArena);
  let prev = NEUTRAL_INPUT;
  for (const input of inputs) {
    advanceFighter(f, def, input, prev, defaultArena);
    prev = input;
  }
  return f;
};

/** Corre un match completo desde inputs por tick (S12). */
export const runMatch = (
  pairs: readonly (readonly [InputFrame, InputFrame])[],
  defs: { readonly p1: FighterDefinition; readonly p2: FighterDefinition } = {
    p1: FIXTURE,
    p2: FIXTURE,
  },
  options: Parameters<typeof createMatch>[1] = {},
): MatchState => {
  let state = createMatch(defs, options);
  for (const [a, b] of pairs) state = step(state, a, b);
  return state;
};

/** Como `runMatch` pero acumulando los eventos de todos los ticks. */
export const runMatchWithEvents = (
  pairs: readonly (readonly [InputFrame, InputFrame])[],
  defs: { readonly p1: FighterDefinition; readonly p2: FighterDefinition } = {
    p1: FIXTURE,
    p2: FIXTURE,
  },
  options: Parameters<typeof createMatch>[1] = {},
): { state: MatchState; all: EngineEvent[] } => {
  let state = createMatch(defs, options);
  const all: EngineEvent[] = [];
  for (const [a, b] of pairs) {
    state = step(state, a, b);
    all.push(...state.events);
  }
  return { state, all };
};

/** Corre el match guardando el estado de cada tick (para aserciones de timing). */
export const runTrace = (
  pairs: readonly (readonly [InputFrame, InputFrame])[],
  defs: { readonly p1: FighterDefinition; readonly p2: FighterDefinition } = {
    p1: FIXTURE,
    p2: FIXTURE,
  },
  options: Parameters<typeof createMatch>[1] = {},
): { states: MatchState[]; all: EngineEvent[] } => {
  let state = createMatch(defs, options);
  const states: MatchState[] = [state];
  const all: EngineEvent[] = [];
  for (const [a, b] of pairs) {
    state = step(state, a, b);
    states.push(state);
    all.push(...state.events);
  }
  return { states, all };
};

/** Secuencia de inputs: `[[tick, input], ...]` sobre una base neutral de `length` ticks. */
export const sequence = (
  length: number,
  marks: ReadonlyArray<readonly [number, Partial<InputFrame>]>,
): InputFrame[] => {
  const out: InputFrame[] = Array.from({ length }, () => mkInput());
  for (const [tick, input] of marks) {
    if (tick >= 0 && tick < length) out[tick] = mkInput({ ...out[tick], ...input });
  }
  return out;
};

/** Mantiene un botón apretado desde `from` hasta `to` (inclusive). */
export const hold = (
  from: number,
  to: number,
  over: Partial<InputFrame>,
): readonly [number, Partial<InputFrame>][] => {
  const marks: [number, Partial<InputFrame>][] = [];
  for (let t = from; t <= to; t++) marks.push([t, over]);
  return marks;
};
