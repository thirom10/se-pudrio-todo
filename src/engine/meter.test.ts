/**
 * Issue #6 (S10): barra de X-ray de 0 a 1, carga más al recibir que al pegar, poco al bloquear,
 * se conserva entre rounds y se llena más o menos una vez por round.
 */

import { describe, expect, it } from 'vitest';
import { createMatch, step } from './match';
import { METER_DEAL_GAIN, METER_RECEIVE_GAIN, meterGainDealt, meterGainReceived } from './meter';
import { FIXTURE, mkInput, runMatchWithEvents } from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { EngineEvent, InputFrame, MatchState } from './types';

const N = NEUTRAL_INPUT;
type Pair = readonly [InputFrame, InputFrame];

describe('S10: funciones de carga', () => {
  it('recibir carga más que pegar, con el mismo daño', () => {
    expect(METER_RECEIVE_GAIN).toBeGreaterThan(METER_DEAL_GAIN);
    expect(meterGainReceived(10, 125)).toBeGreaterThan(meterGainDealt(10, 125));
  });

  it('sin daño no carga y nunca es negativa', () => {
    expect(meterGainReceived(0, 125)).toBe(0);
    expect(meterGainDealt(0, 125)).toBe(0);
    expect(meterGainDealt(-5, 125)).toBe(0);
  });
});

describe('S10: la barra en el match', () => {
  it('arranca vacía y siempre está en el snapshot', () => {
    const s = createMatch({ p1: FIXTURE, p2: FIXTURE });
    expect(s.p1.meter).toBe(0);
    expect(s.p2.meter).toBe(0);
    expect(s.cinematic).toBeNull();
  });

  it('un golpe carga más al que lo recibe que al que lo pega', () => {
    const pairs: Pair[] = [[N, N], [mkInput({ punchLight: true }), N], ...Array(20).fill([N, N])];
    const { state } = runMatchWithEvents(pairs, { p1: FIXTURE, p2: FIXTURE }, { startDistance: 1 });
    expect(state.p1.meter!).toBeGreaterThan(0);
    expect(state.p2.meter!).toBeGreaterThan(state.p1.meter!);
  });

  it('bloquear carga un poco (menos que recibir el golpe)', () => {
    const block = mkInput({ block: true });
    const pairs: Pair[] = [
      [N, block],
      [mkInput({ punchLight: true }), block],
      ...Array(20).fill([N, block]),
    ];
    const blocked = runMatchWithEvents(pairs, { p1: FIXTURE, p2: FIXTURE }, { startDistance: 1 });
    const hitPairs: Pair[] = [
      [N, N],
      [mkInput({ punchLight: true }), N],
      ...Array(20).fill([N, N]),
    ];
    const hit = runMatchWithEvents(hitPairs, { p1: FIXTURE, p2: FIXTURE }, { startDistance: 1 });
    expect(blocked.state.p2.meter!).toBeGreaterThan(0);
    expect(blocked.state.p2.meter!).toBeLessThan(hit.state.p2.meter!);
  });

  it('se conserva entre rounds', () => {
    let s = createMatch({ p1: FIXTURE, p2: FIXTURE }, { initialMeter: 0.5, roundSeconds: 1 });
    while (s.round === 1) s = step(s, N, N);
    expect(s.p1.meter).toBe(0.5);
    expect(s.p2.meter).toBe(0.5);
  });
});

/**
 * Round plausible: los dos se acercan y se turnan para pegar (a veces el otro bloquea)
 * hasta que uno cae. Las cargas se suman desde los eventos con las funciones del motor, sin
 * el tope de 1, para medir cuántas barras "se llenarían" en un round.
 */
describe('S10: se llena más o menos una vez por round', () => {
  const playRound = () => {
    let s: MatchState = createMatch({ p1: FIXTURE, p2: FIXTURE }, { startDistance: 1 });
    const all: EngineEvent[] = [];
    const buttons = ['punchLight', 'kickLight', 'punchHeavy', 'kickHeavy'] as const;
    let turn = 0;
    let firstFull: number | null = null;
    while (s.phase === 'fighting' && s.roundTicks < 99 * 60) {
      const attacker: 1 | 2 = turn % 2 === 0 ? 1 : 2;
      const button = buttons[Math.floor(turn / 2) % buttons.length]!;
      const defends = turn % 5 === 4;
      // Acercarse hasta estar a tiro.
      let guard = 0;
      while (Math.abs(s.p2.x - s.p1.x) > 1 && guard++ < 120) {
        s = step(s, mkInput({ right: true }), mkInput({ left: true }));
        all.push(...s.events);
      }
      const atk = mkInput({ [button]: true });
      const def = defends ? mkInput({ block: true }) : N;
      s = attacker === 1 ? step(s, atk, def) : step(s, def, atk);
      all.push(...s.events);
      for (let i = 0; i < 50 && s.phase === 'fighting'; i++) {
        s = attacker === 1 ? step(s, N, def) : step(s, def, N);
        all.push(...s.events);
        if (firstFull === null && (s.p1.meter === 1 || s.p2.meter === 1)) firstFull = s.roundTicks;
      }
      turn++;
    }
    return { s, all, firstFull };
  };

  it('cada jugador junta entre 0.7 y 1.5 barras en un round hasta el KO', () => {
    const { s, all } = playRound();
    expect(all.some((e) => e.type === 'ko')).toBe(true);
    const fills = { 1: 0, 2: 0 };
    for (const e of all) {
      if ((e.type !== 'hit' && e.type !== 'block') || !e.target) continue;
      const max = e.target === 1 ? s.p1.maxHealth : s.p2.maxHealth;
      fills[e.target] += meterGainReceived(e.damage ?? 0, max);
      fills[e.player] += meterGainDealt(e.damage ?? 0, max);
    }
    for (const p of [1, 2] as const) {
      expect(fills[p]).toBeGreaterThanOrEqual(0.7);
      expect(fills[p]).toBeLessThanOrEqual(1.5);
    }
    // El motor carga lo mismo que suman las funciones (con tope en 1).
    expect(s.p1.meter).toBeCloseTo(Math.min(1, fills[1]), 6);
    expect(s.p2.meter).toBeCloseTo(Math.min(1, fills[2]), 6);
  });
});
