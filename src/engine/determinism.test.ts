/**
 * Determinismo: mismo estado + mismos inputs -> mismo resultado. Sin reloj ni azar.
 */

import { describe, expect, it } from 'vitest';
import { createMatch, step } from './match';
import { FIXTURE, fixtureFighter, mkInput } from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { EngineEvent, InputFrame, MatchState } from './types';

type Pair = readonly [InputFrame, InputFrame];

const SCRIPT: Pair[] = Array.from({ length: 260 }, (_, i) => {
  const p1: InputFrame = mkInput({
    right: i % 7 < 3,
    down: i % 23 === 5,
    up: i % 31 === 9,
    block: i % 11 === 4,
    punchLight: i % 5 === 0,
    punchHeavy: i % 17 === 3,
    kickLight: i % 13 === 7,
    kickHeavy: i % 29 === 11,
    grab: i % 37 === 2,
  });
  const p2: InputFrame = mkInput({
    left: i % 6 < 2,
    down: i % 19 === 6,
    block: i % 9 === 2,
    punchHeavy: i % 8 === 1,
    kickLight: i % 12 === 5,
  });
  return [p1, p2] as Pair;
});

const play = (defs: {
  p1: ReturnType<typeof fixtureFighter>;
  p2: ReturnType<typeof fixtureFighter>;
}): MatchState => {
  let s = createMatch(defs, { startDistance: 1.3 });
  for (const [a, b] of SCRIPT) s = step(s, a, b);
  return s;
};

const playWithEvents = (defs: {
  p1: ReturnType<typeof fixtureFighter>;
  p2: ReturnType<typeof fixtureFighter>;
}): { state: MatchState; events: EngineEvent[] } => {
  let s = createMatch(defs, { startDistance: 1.3 });
  const events: EngineEvent[] = [];
  for (const [a, b] of SCRIPT) {
    s = step(s, a, b);
    events.push(...s.events);
  }
  return { state: s, events };
};

describe('determinismo del motor', () => {
  it('la misma secuencia de inputs produce exactamente el mismo estado', () => {
    const defs = { p1: FIXTURE, p2: FIXTURE };
    const a = play(defs);
    const b = play(defs);
    expect(a).toEqual(b);
    expect(a.tick).toBe(SCRIPT.length);
  });

  it('los eventos también son idénticos en el mismo orden', () => {
    const defs = {
      p1: fixtureFighter(),
      p2: fixtureFighter({ stats: { speed: 7, strength: 8, stamina: 3 } }),
    };
    const a = playWithEvents(defs);
    const b = playWithEvents(defs);
    expect(a.events).toEqual(b.events);
    expect(a.events.length).toBeGreaterThan(0);
  });

  it('un replay de la misma grabación devuelve el mismo snapshot final', () => {
    const first = playWithEvents({ p1: FIXTURE, p2: fixtureFighter() });
    const recording: Pair[] = SCRIPT.map(([x, y]) => [
      { ...NEUTRAL_INPUT, ...x },
      { ...NEUTRAL_INPUT, ...y },
    ]);
    let s = createMatch({ p1: FIXTURE, p2: fixtureFighter() }, { startDistance: 1.3 });
    for (const [a, b] of recording) s = step(s, a, b);
    expect(s.p1).toEqual(first.state.p1);
    expect(s.p2).toEqual(first.state.p2);
    expect(s.roundWins).toEqual(first.state.roundWins);
  });

  it('step no muta el estado que recibe', () => {
    const s0 = createMatch({ p1: FIXTURE, p2: FIXTURE });
    const snapshot = JSON.parse(JSON.stringify({ ...s0, internals: undefined }));
    const s1 = step(s0, mkInput({ right: true, punchLight: true }), mkInput({ left: true }));
    expect(JSON.parse(JSON.stringify({ ...s0, internals: undefined }))).toEqual(snapshot);
    expect(s1).not.toBe(s0);
    expect(s0.tick).toBe(0);
    expect(s1.tick).toBe(1);
  });

  it('el mismo tick produce el mismo estado dos veces seguidas (sin estado oculto)', () => {
    const s0 = createMatch({ p1: FIXTURE, p2: FIXTURE }, { startDistance: 1.2 });
    const a = mkInput({ punchHeavy: true, right: true });
    const b = mkInput({ block: true, left: true });
    const x = step(s0, a, b);
    const y = step(s0, a, b);
    expect(x).toEqual(y);
  });

  it('el motor nunca llama a Math.random, Date.now ni performance durante un match', () => {
    const random = Math.random;
    const now = Date.now;
    const perf = performance.now.bind(performance);
    let calls = 0;
    Math.random = () => {
      calls++;
      return 0.5;
    };
    Date.now = () => {
      calls++;
      return 0;
    };
    performance.now = () => {
      calls++;
      return 0;
    };
    try {
      const s = play({ p1: FIXTURE, p2: fixtureFighter() });
      expect(s.tick).toBe(SCRIPT.length);
    } finally {
      Math.random = random;
      Date.now = now;
      performance.now = perf;
    }
    expect(calls).toBe(0);
  });
});
