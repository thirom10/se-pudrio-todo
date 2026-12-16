/**
 * S11: rounds, timer, mejor de 3, empates y reset por round.
 */

import { describe, expect, it } from 'vitest';
import { ROUND_TRANSITION_TICKS } from './constants';
import { NEUTRAL_INPUT, TICKS_PER_SECOND } from './types';
import { createMatch, isOver, roundWinner, step } from './match';
import type { AttackData, AttackSlot, Box, FrameBox, InputFrame, MatchState } from './types';
import type { FighterDefinition } from './types';
import {
  FIXTURE,
  fixtureFighter,
  mkInput,
  runMatch,
  runMatchWithEvents,
  withAttack,
} from './testing/fixtures';

const N: InputFrame = mkInput();
const PUNCH: InputFrame = mkInput({ punchLight: true });
const walk = mkInput({ right: true });
const back = mkInput({ left: true });

type Pair = readonly [InputFrame, InputFrame];

const hold = (n: number, p1: InputFrame = N, p2: InputFrame = N): Pair[] =>
  Array.from({ length: n }, () => [p1, p2] as Pair);

/**
 * Secuencia continua que presiona un golpe cada `period` ticks.
 * Como los rounds cortos y la pausa desalinean cualquier bloque fijo, los tests pelean
 * con esta ráfaga y leen los eventos que salgan.
 */
const pressing = (ticks: number, period = 8, offset = 1, player: 1 | 2 = 1): Pair[] =>
  Array.from({ length: ticks }, (_, i) =>
    i % period === offset
      ? ([player === 1 ? PUNCH : N, player === 2 ? PUNCH : N] as Pair)
      : ([N, N] as Pair),
  );

/** p1 noquea de un golpe. */
const killer = withAttack(FIXTURE, 'punch_light', { damage: 400 });
/** Luchador que no hace daño: el reloj decide el round. */
const harmless = (base = FIXTURE) =>
  fixtureFighter({
    id: base.id,
    stats: base.stats,
    attacks: Object.fromEntries(
      Object.entries(base.attacks).map(([slot, a]) => [slot, { ...a, damage: 0 }]),
    ) as typeof base.attacks,
  });

const fastRounds = { roundSeconds: 0.2, startDistance: 1.2 } as const;

describe('S11: reloj y rounds', () => {
  it('el timer baja un tick por paso y arranca en 99 segundos', () => {
    const s0 = createMatch({ p1: FIXTURE, p2: FIXTURE });
    expect(s0.roundTicksLimit).toBe(99 * TICKS_PER_SECOND);
    expect(s0.roundTicks).toBe(0);
    expect(s0.round).toBe(1);
    const s = step(s0, N, N);
    expect(s.roundTicks).toBe(1);
    expect(s.tick).toBe(1);
  });

  it('el round termina cuando se agota el reloj', () => {
    const defs = { p1: harmless(), p2: harmless() };
    const r = runMatchWithEvents(hold(12), defs, fastRounds);
    expect(r.state.roundTicks).toBe(12);
    expect(r.state.phase).toBe('round_over');
    const roundEnds = r.all.filter((e) => e.type === 'round_end');
    expect(roundEnds).toHaveLength(1);
    expect(roundEnds[0]!.reason).toBe('draw');
    expect(roundEnds[0]!.winner).toBe(0);
  });

  it('tras el round hay pausa y después arranca el round siguiente', () => {
    const defs = { p1: harmless(), p2: harmless() };
    let s: MatchState = runMatch(hold(12), defs, fastRounds);
    expect(s.phase).toBe('round_over');
    for (let i = 0; i < ROUND_TRANSITION_TICKS - 1; i++) s = step(s, N, N);
    expect(s.round).toBe(1);
    s = step(s, N, N);
    expect(s.round).toBe(2);
    expect(s.phase).toBe('fighting');
    expect(s.roundTicks).toBe(0);
  });

  it('el reset de round devuelve posiciones, vida, guardia y estados iniciales', () => {
    const defs = { p1: killer, p2: harmless() };
    let s: MatchState = runMatch(pressing(6), defs, fastRounds);
    expect(s.p2.health).toBe(0);
    const start = createMatch(defs, fastRounds);
    for (let i = 0; i < ROUND_TRANSITION_TICKS + 3; i++) s = step(s, N, N);
    expect(s.round).toBe(2);
    expect(s.p1.health).toBe(start.p1.health);
    expect(s.p2.health).toBe(start.p2.health);
    expect(s.p1.x).toBeCloseTo(start.p1.x, 10);
    expect(s.p2.x).toBeCloseTo(start.p2.x, 10);
    expect(s.p1.guard.value).toBe(s.p1.guard.max);
    expect(s.p1.state).toBe('idle');
    expect(s.p2.state).toBe('idle');
    expect(s.roundWins).toEqual([1, 0]);
  });

  it('gana el round por tiempo quien tiene más vida', () => {
    const defs = {
      p1: fixtureFighter({ stats: { speed: 5, strength: 5, stamina: 5 } }),
      p2: harmless(),
    };
    const r = runMatchWithEvents(pressing(30, 8), defs, { roundSeconds: 0.4, startDistance: 1.2 });
    const ends = r.all.filter((e) => e.type === 'round_end');
    expect(ends.length).toBeGreaterThan(0);
    expect(ends[0]!.reason).toBe('time');
    expect(ends[0]!.winner).toBe(1);
    expect(r.state.p1.health).toBeGreaterThan(r.state.p2.health);
  });

  it('un empate de vida no suma round para nadie', () => {
    const defs = { p1: harmless(), p2: harmless() };
    const r = runMatchWithEvents(hold(12), defs, fastRounds);
    expect(r.all.filter((e) => e.type === 'round_end')[0]!.winner).toBe(0);
    expect(r.state.roundWins).toEqual([0, 0]);
    let s = r.state;
    for (let i = 0; i < ROUND_TRANSITION_TICKS; i++) s = step(s, N, N);
    expect(s.round).toBe(2);
    expect(isOver(s)).toBe(false);
  });
});

describe('S11: KO y mejor de 3', () => {
  it('un KO termina el round, suma el round y noquea al luchador', () => {
    const defs = { p1: killer, p2: harmless() };
    const r = runMatchWithEvents(pressing(8), defs, fastRounds);
    const kos = r.all.filter((e) => e.type === 'ko');
    expect(kos).toHaveLength(1);
    expect(kos[0]!.player).toBe(2);
    const ends = r.all.filter((e) => e.type === 'round_end');
    expect(ends).toHaveLength(1);
    expect(ends[0]!.winner).toBe(1);
    expect(ends[0]!.reason).toBe('ko');
    expect(r.state.roundWins).toEqual([1, 0]);
    expect(r.state.phase).toBe('round_over');
    expect(r.state.p2.health).toBe(0);
    expect(r.state.p2.state).toBe('ko');
    expect(r.state.p1.health).toBe(r.state.p1.maxHealth);
  });

  it('el match termina al ganar 2 rounds (mejor de 3)', () => {
    const defs = { p1: killer, p2: harmless() };
    const r = runMatchWithEvents(pressing(400), defs, fastRounds);
    expect(isOver(r.state)).toBe(true);
    expect(r.state.roundWins).toEqual([2, 0]);
    expect(r.state.winner).toBe(1);
    expect(r.state.method).toBe('ko');
    expect(r.state.phase).toBe('match_over');
    expect(r.state.round).toBe(2);
  });

  it('puede ganar el jugador 2 y el match queda 0-2', () => {
    const defs = { p1: harmless(), p2: killer };
    const r = runMatchWithEvents(pressing(400, 8, 1, 2), defs, fastRounds);
    expect(isOver(r.state)).toBe(true);
    expect(r.state.roundWins).toEqual([0, 2]);
    expect(r.state.winner).toBe(2);
    expect(r.state.method).toBe('ko');
    expect(r.all.filter((e) => e.type === 'match_end')).toHaveLength(1);
    expect(r.all.filter((e) => e.type === 'round_end')).toHaveLength(2);
  });

  it('un match ya terminado no sigue corriendo', () => {
    const defs = { p1: killer, p2: harmless() };
    let s: MatchState = runMatch(pressing(400), defs, fastRounds);
    expect(isOver(s)).toBe(true);
    const frozen = { tick: s.tick, round: s.round, x: s.p1.x, health: s.p1.health };
    for (let i = 0; i < 60; i++) s = step(s, walk, back);
    expect(s.tick).toBe(frozen.tick);
    expect(s.p1.x).toBe(frozen.x);
    expect(s.p1.health).toBe(frozen.health);
    expect(s.events).toHaveLength(0);
  });

  it('los eventos de fin de round y de match solo se emiten una vez', () => {
    const defs = { p1: killer, p2: harmless() };
    const r = runMatchWithEvents(pressing(600), defs, fastRounds);
    expect(r.all.filter((e) => e.type === 'ko')).toHaveLength(2);
    expect(r.all.filter((e) => e.type === 'round_end')).toHaveLength(2);
    expect(r.all.filter((e) => e.type === 'match_end')).toHaveLength(1);
  });

  it('roundsToWin se puede configurar (round único)', () => {
    const defs = { p1: killer, p2: harmless() };
    const r = runMatchWithEvents(pressing(40), defs, {
      roundSeconds: 5,
      roundsToWin: 1,
      startDistance: 1.2,
    });
    expect(r.state.phase).toBe('match_over');
    expect(r.state.winner).toBe(1);
    expect(roundWinner(r.state)).toBe(1);
  });
});

describe('contrato compartido con la rama de fichas', () => {
  it('los valores del contrato base siguen exportados (sin renombrar ni quitar)', async () => {
    const types = await import('./types');
    expect(types.TICKS_PER_SECOND).toBe(60);
    expect(Object.keys(types.NEUTRAL_INPUT)).toHaveLength(10);
    expect(Object.isFrozen(types.NEUTRAL_INPUT)).toBe(true);
  });

  it('un FighterDefinition armado con los nombres base compila y mueve el motor', () => {
    // Si la rama de fichas renombrara algo de AttackData/FrameBox/FighterStats, esto no compilaría.
    const def: FighterDefinition = {
      id: 'contrato',
      stats: { speed: 5, strength: 5, stamina: 5 },
      attacks: FIXTURE.attacks,
    };
    const hurtbox: Box = { x: -0.3, y: 0, w: 0.6, h: 1.6 };
    const frame: FrameBox = { from: 4, to: 6, box: hurtbox };
    const attack: AttackData = { ...FIXTURE.attacks.punch_light, hitboxes: [frame] };
    const slot: AttackSlot = 'punch_light';
    const input: InputFrame = { ...NEUTRAL_INPUT, left: true };
    const s = step(createMatch({ p1: def, p2: def }, { startDistance: 1.2 }), input, input);
    expect(s.tick).toBe(1);
    expect(s.p1.state).toBe('walk'); // el input del contrato mueve la máquina de estados
    expect(attack).toBeDefined();
    expect(slot).toBe('punch_light');
  });
});
