/**
 * Match: máquina de rounds, timer, mejor de 3, reset por round, caja de empuje y eventos (S11).
 *
 * `createMatch` produce el estado; `step` es puro sobre ese estado: clona los luchadores,
 * avanza un tick y devuelve una copia nueva. El estado recibido nunca se modifica.
 */

import { resolveAttack } from './combat';
import { GRAVITY, ROUND_TICKS, ROUND_TRANSITION_TICKS, STAGE_HALF_WIDTH, clamp } from './constants';
import {
  advanceFighter,
  cloneFighter,
  createFighter,
  defaultArena,
  fighterSnapshot,
  updateFacing,
  type ArenaBounds,
  type Fighter,
} from './fighter';
import { NEUTRAL_INPUT } from './types';
import type {
  EngineEvent,
  EngineEvents,
  FighterDefinition,
  InputFrame,
  MatchOptions,
  MatchResult,
  MatchState,
  RoundOutcome,
} from './types';

/** Separación inicial de los luchadores, en metros desde el centro. */
const START_DISTANCE = 2;

interface Internals {
  readonly f1: Fighter;
  readonly f2: Fighter;
  readonly defs: { readonly p1: FighterDefinition; readonly p2: FighterDefinition };
  readonly prevInputs: { readonly p1: InputFrame; readonly p2: InputFrame };
  readonly arena: ArenaBounds;
  readonly roundOverTicks: number;
  readonly startDistance: number;
}

interface InternalState extends MatchState {
  readonly internals: Internals;
}

const internal = (state: MatchState): InternalState => {
  const s = state as InternalState;
  if (s.internals === undefined)
    throw new TypeError('step() espera un estado devuelto por createMatch() o step()');
  return s;
};

const withInternals = (state: MatchState, internals: Internals): InternalState => ({
  ...state,
  internals,
});

const emptyEvents: EngineEvents = [];

const secondsToTicks = (seconds: number): number => Math.max(1, Math.round(seconds * 60));

/** Estado inicial del match: mejor de 3, round de 99s, luchadores cara a cara. */
export const createMatch = (
  defs: { readonly p1: FighterDefinition; readonly p2: FighterDefinition },
  options: MatchOptions = {},
): MatchState => {
  const arena: ArenaBounds = {
    halfWidth: options.stageHalfWidth ?? STAGE_HALF_WIDTH,
    gravity: GRAVITY,
  };
  const startDistance = options.startDistance ?? START_DISTANCE;
  const f1 = createFighter(defs.p1, -startDistance / 2, 1, arena);
  const f2 = createFighter(defs.p2, startDistance / 2, -1, arena);
  return withInternals(
    {
      tick: 0,
      round: 1,
      roundTicks: 0,
      roundTicksLimit:
        options.roundSeconds === undefined ? ROUND_TICKS : secondsToTicks(options.roundSeconds),
      roundWins: [0, 0],
      roundsToWin: options.roundsToWin ?? 2,
      phase: 'fighting',
      winner: null,
      method: null,
      stageHalfWidth: arena.halfWidth,
      gravity: arena.gravity,
      guardPressure: options.guardPressure ?? 1,
      p1: fighterSnapshot(f1),
      p2: fighterSnapshot(f2),
      inputs: { p1: NEUTRAL_INPUT, p2: NEUTRAL_INPUT },
      events: emptyEvents,
    },
    {
      f1,
      f2,
      defs,
      prevInputs: { p1: NEUTRAL_INPUT, p2: NEUTRAL_INPUT },
      arena,
      roundOverTicks: 0,
      startDistance,
    },
  );
};

/** Avanza un tick con los inputs de cada jugador y devuelve el estado nuevo. */
export const step = (state: MatchState, input1: InputFrame, input2: InputFrame): MatchState => {
  const s = internal(state);
  const { arena, defs } = s.internals;

  if (s.phase === 'match_over') {
    return withInternals({ ...s, events: emptyEvents }, s.internals);
  }

  const f1 = cloneFighter(s.internals.f1);
  const f2 = cloneFighter(s.internals.f2);

  // Pausa entre rounds: solo corre el reloj de transición, la pelea está congelada.
  if (s.phase === 'round_over') {
    const roundOverTicks = Math.max(0, s.internals.roundOverTicks - 1);
    if (roundOverTicks === 0) return nextRound(s, arena);
    return withInternals(
      { ...s, tick: s.tick + 1, events: emptyEvents },
      { ...s.internals, f1, f2, roundOverTicks },
    );
  }

  const events: EngineEvent[] = [];

  updateFacing(f1, f2.x);
  updateFacing(f2, f1.x);
  advanceFighter(f1, defs.p1, input1, s.internals.prevInputs.p1, arena);
  advanceFighter(f2, defs.p2, input2, s.internals.prevInputs.p2, arena);

  resolveAttack(
    f1,
    1,
    defs.p1,
    f2,
    defs.p2,
    { tick: s.tick, round: s.round, defenderInput: input2, guardPressure: s.guardPressure },
    events,
  );
  resolveAttack(
    f2,
    2,
    defs.p2,
    f1,
    defs.p1,
    { tick: s.tick, round: s.round, defenderInput: input1, guardPressure: s.guardPressure },
    events,
  );

  separate(f1, f2, arena);
  updateFacing(f1, f2.x);
  updateFacing(f2, f1.x);

  const roundTicks = s.roundTicks + 1;
  let phase: MatchState['phase'] = 'fighting';
  let winner: 1 | 2 | 0 | null = s.winner;
  let method: MatchResult | null = s.method;
  let roundWins: [number, number] = s.roundWins;
  let roundOverTicks = 0;

  const outcome = roundOutcome(f1, f2, roundTicks, s.roundTicksLimit);
  if (outcome !== null) {
    winner =
      f1.state === 'ko'
        ? 2
        : f2.state === 'ko'
          ? 1
          : f1.health > f2.health
            ? 1
            : f1.health < f2.health
              ? 2
              : 0;
    phase = 'round_over';
    roundOverTicks = ROUND_TRANSITION_TICKS;
    roundWins = [s.roundWins[0], s.roundWins[1]];
    if (winner === 1) roundWins[0] += 1;
    else if (winner === 2) roundWins[1] += 1;
    events.push({
      index: events.length,
      player: winner === 0 ? 1 : winner,
      target: winner === 0 ? undefined : winner === 1 ? 2 : 1,
      tick: s.tick,
      round: s.round,
      type: 'round_end',
      winner,
      reason: outcome,
      rounds: roundWins,
    });
    if (roundWins[0] >= s.roundsToWin || roundWins[1] >= s.roundsToWin) {
      phase = 'match_over';
      method = winner === 0 ? 'draw' : outcome === 'ko' ? 'ko' : 'time';
      events.push({
        index: events.length,
        player: winner === 0 ? 1 : winner,
        target: winner === 0 ? undefined : winner,
        tick: s.tick,
        round: s.round,
        type: 'match_end',
        winner,
        method,
        rounds: roundWins,
      });
    }
  }

  return withInternals(
    {
      ...s,
      tick: s.tick + 1,
      roundTicks,
      roundWins,
      phase,
      winner,
      method,
      p1: fighterSnapshot(f1),
      p2: fighterSnapshot(f2),
      inputs: { p1: input1, p2: input2 },
      events: events.map((e, i) => ({ ...e, index: i })),
    },
    {
      f1,
      f2,
      defs,
      prevInputs: { p1: input1, p2: input2 },
      arena,
      roundOverTicks,
      startDistance: s.internals.startDistance,
    },
  );
};

/** KO o timer agotado; null si el round sigue vivo (S11). */
const roundOutcome = (
  f1: Fighter,
  f2: Fighter,
  roundTicks: number,
  limit: number,
): RoundOutcome | null => {
  if (f1.state === 'ko' || f2.state === 'ko') return 'ko';
  if (roundTicks >= limit) return f1.health === f2.health ? 'draw' : 'time';
  return null;
};

/** Reset de posiciones, vida y timer para el round siguiente (S11). */
const nextRound = (s: InternalState, arena: ArenaBounds): MatchState => {
  const { defs, startDistance } = s.internals;
  const f1 = createFighter(defs.p1, -startDistance / 2, 1, arena);
  const f2 = createFighter(defs.p2, startDistance / 2, -1, arena);
  return withInternals(
    {
      ...s,
      round: s.round + 1,
      roundTicks: 0,
      phase: 'fighting',
      winner: null,
      method: null,
      p1: fighterSnapshot(f1),
      p2: fighterSnapshot(f2),
      inputs: { p1: NEUTRAL_INPUT, p2: NEUTRAL_INPUT },
      events: emptyEvents,
    },
    {
      f1,
      f2,
      defs,
      prevInputs: { p1: NEUTRAL_INPUT, p2: NEUTRAL_INPUT },
      arena,
      roundOverTicks: 0,
      startDistance,
    },
  );
};

/** Los luchadores no se atraviesan: se separa la caja de empuje y se ajusta al escenario (S11). */
export const separate = (a: Fighter, b: Fighter, arena: ArenaBounds): void => {
  const minGap = a.pushBox.halfWidth + b.pushBox.halfWidth;
  const limitA = arena.halfWidth - a.pushBox.halfWidth;
  const limitB = arena.halfWidth - b.pushBox.halfWidth;
  let delta = b.x - a.x;
  if (Math.abs(delta) >= minGap) return;
  const sign = delta === 0 ? (a.x <= b.x ? 1 : -1) : delta > 0 ? 1 : -1;
  const clampBoth = (): void => {
    a.x = clamp(a.x, -limitA, limitA);
    b.x = clamp(b.x, -limitB, limitB);
  };
  a.x -= (sign * (minGap - Math.abs(delta))) / 2;
  b.x += (sign * (minGap - Math.abs(delta))) / 2;
  clampBoth();
  // Si la pared bloqueó a uno, el resto de la superposición la carga el otro.
  delta = b.x - a.x;
  if (Math.abs(delta) < minGap) {
    const rest = minGap - Math.abs(delta);
    const stuck = (f: Fighter, limit: number): boolean =>
      f.x <= -limit + 1e-9 || f.x >= limit - 1e-9;
    const aStuck = stuck(a, limitA);
    const bStuck = stuck(b, limitB);
    if (aStuck && !bStuck) b.x = clamp(b.x + sign * rest, -limitB, limitB);
    else if (bStuck && !aStuck) a.x = clamp(a.x - sign * rest, -limitA, limitA);
    else {
      a.x = clamp(a.x - sign * rest * 0.5, -limitA, limitA);
      b.x = clamp(b.x + sign * rest * 0.5, -limitB, limitB);
    }
  }
};

/* ---------- Helpers de lectura (UI, tests, replay) ---------- */

/** True si el match terminó. */
export const isOver = (state: MatchState): boolean => state.phase === 'match_over';

/** Ganador del round (0 = empate, null si sigue). */
export const roundWinner = (state: MatchState): 1 | 2 | 0 | null => state.winner;

export { defaultArena };
