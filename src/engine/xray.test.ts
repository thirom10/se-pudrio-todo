/**
 * Issue #6 (S11-S13): X-ray con K + I juntos y la barra llena; golpe de apertura imbloqueable
 * pero esquivable, cinemática que congela la pelea y daño fijo del 30% de la vida máxima.
 */

import { describe, expect, it } from 'vitest';
import {
  XRAY_CINEMATIC_TICKS,
  XRAY_DAMAGE_RATIO,
  XRAY_OPENING,
  XRAY_WHIFF_RECOVERY,
  XRAY_WINDOW_TICKS,
} from './constants';
import { createMatch, step } from './match';
import { FIXTURE, fixtureFighter, mkInput, withAttack } from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { EngineEvent, FighterDefinition, InputFrame, MatchOptions, MatchState } from './types';

const N = NEUTRAL_INPUT;
const KI = mkInput({ punchHeavy: true, kickHeavy: true });
const K = mkInput({ punchHeavy: true });
const I = mkInput({ kickHeavy: true });

interface Run {
  s: MatchState;
  all: EngineEvent[];
  states: MatchState[];
}

const start = (opts: MatchOptions = {}, defs = { p1: FIXTURE, p2: FIXTURE }): Run => {
  const s = createMatch(defs, { startDistance: 1, initialMeter: 1, ...opts });
  return { s, all: [], states: [s] };
};
const go = (r: Run, p1: InputFrame, p2: InputFrame = N, n = 1): Run => {
  for (let i = 0; i < n; i++) {
    r.s = step(r.s, p1, p2);
    r.all.push(...r.s.events);
    r.states.push(r.s);
  }
  return r;
};
const types = (r: Run) => r.all.map((e) => e.type).filter((t) => t.startsWith('xray'));
const untilCinematicEnds = (r: Run, p2: InputFrame = N): Run => {
  let guard = 0;
  while (guard++ < 600 && !r.all.some((e) => e.type === 'xray_end' || e.type === 'xray_whiff'))
    go(r, N, p2);
  return r;
};

describe('S11: activación', () => {
  it('K + I en el mismo tick con la barra llena arranca el X-ray y gasta la barra', () => {
    const r = go(start(), KI);
    expect(types(r)).toEqual(['xray_start']);
    expect(r.s.p1.meter).toBe(0);
    expect(r.s.p1.xrayTick).toBe(0);
  });

  for (const [a, b, name] of [
    [K, I, 'K y después I'],
    [I, K, 'I y después K'],
  ] as const) {
    it(`${name} dentro de la ventana también lo activa`, () => {
      const r = go(start(), a);
      go(r, N, N, XRAY_WINDOW_TICKS - 2);
      go(r, b);
      expect(types(r)).toEqual(['xray_start']);
      expect(r.states.some((s) => s.p1.attackSlot === 'punch_heavy')).toBe(false);
    });
  }

  it('K solo (barra llena) sale el puño fuerte normal, con demora menor o igual a la ventana', () => {
    const r = go(start(), K);
    go(r, N, N, XRAY_WINDOW_TICKS + 2);
    expect(types(r)).toEqual([]);
    const first = r.states.findIndex((s) => s.p1.attackSlot === 'punch_heavy');
    expect(first).toBeGreaterThan(0);
    expect(first - 1).toBeLessThanOrEqual(XRAY_WINDOW_TICKS);
    expect(r.s.p1.meter).toBe(1);
  });

  it('I solo (barra llena) sale la patada fuerte normal', () => {
    const r = go(start(), I);
    go(r, N, N, XRAY_WINDOW_TICKS + 2);
    expect(r.states.some((s) => s.p1.attackSlot === 'kick_heavy')).toBe(true);
    expect(types(r)).toEqual([]);
  });

  it('K e I separados por más de la ventana no activan', () => {
    const r = go(start(), K);
    go(r, N, N, XRAY_WINDOW_TICKS + 1);
    go(r, I);
    expect(types(r)).toEqual([]);
  });

  it('sin la barra llena K + I hace un golpe fuerte normal y sin demora', () => {
    const r = go(start({ initialMeter: 0.99 }), KI);
    expect(types(r)).toEqual([]);
    expect(r.s.p1.attackSlot).toBe('punch_heavy');
  });

  it('no sale en el aire', () => {
    const r = go(start(), mkInput({ up: true }));
    go(r, N, N, 5);
    expect(r.s.p1.airborne).toBe(true);
    go(r, KI);
    expect(types(r)).toEqual([]);
  });

  it('no sale en hitstun', () => {
    const r = go(start({ initialMeter: 1 }), N, mkInput({ punchLight: true }));
    go(r, N, N, FIXTURE.attacks.punch_light.frames.startup);
    expect(r.s.p1.state).toBe('hit');
    go(r, KI);
    expect(types(r)).toEqual([]);
  });

  it('no sale en blockstun', () => {
    const block = mkInput({ block: true });
    const r = go(start(), block, mkInput({ punchLight: true }));
    go(r, block, N, FIXTURE.attacks.punch_light.frames.startup);
    expect(r.s.p1.blockstun).toBeGreaterThan(0);
    go(r, KI);
    expect(types(r)).toEqual([]);
  });

  it('no sale en knockdown', () => {
    const derriba = withAttack(FIXTURE, 'punch_heavy', { knockdown: true });
    const r = go(start({}, { p1: FIXTURE, p2: derriba }), N, mkInput({ punchHeavy: true }));
    for (let i = 0; i < 60 && r.s.p1.state !== 'knockdown'; i++) go(r, N, N);
    expect(r.s.p1.state).toBe('knockdown');
    go(r, KI);
    expect(types(r)).toEqual([]);
  });
});

describe('S12: imbloqueable pero esquivable', () => {
  it('si conecta arranca la cinemática y congela la pelea', () => {
    const r = go(start(), KI);
    go(r, N, N, XRAY_OPENING.frames.startup);
    expect(types(r)).toEqual(['xray_start', 'xray_hit']);
    const frozen = r.s;
    expect(frozen.cinematic).toEqual({
      kind: 'xray',
      attacker: 1,
      tick: 0,
      length: XRAY_CINEMATIC_TICKS,
    });
    // Durante la cinemática solo avanza `cinematic.tick`; los inputs se ignoran.
    go(r, mkInput({ right: true, punchLight: true }), mkInput({ left: true, kickLight: true }), 10);
    expect(r.s.cinematic!.tick).toBe(10);
    expect(r.s.p1).toEqual(frozen.p1);
    expect(r.s.p2).toEqual(frozen.p2);
    expect(r.s.roundTicks).toBe(frozen.roundTicks);
    expect(r.s.tick).toBe(frozen.tick);
  });

  it('al terminar aplica el daño, emite xray_end y tira al rival al piso', () => {
    const r = untilCinematicEnds(go(start(), KI));
    const end = r.all.find((e) => e.type === 'xray_end')!;
    const dmg = Math.round(r.s.p2.maxHealth * XRAY_DAMAGE_RATIO);
    expect(end).toMatchObject({ player: 1, target: 2, damage: dmg });
    expect(r.s.p2.health).toBe(r.s.p2.maxHealth - dmg);
    expect(r.s.p2.state).toBe('knockdown');
    expect(r.s.cinematic).toBeNull();
    const hitIdx = r.states.findIndex((s) => s.cinematic);
    expect(r.states.length - 1 - hitIdx).toBe(XRAY_CINEMATIC_TICKS);
  });

  it('el rival bloqueando lo recibe igual (imbloqueable)', () => {
    const block = mkInput({ block: true });
    const r = untilCinematicEnds(go(start(), KI, block), block);
    expect(types(r)).toEqual(['xray_start', 'xray_hit', 'xray_end']);
  });

  it('si el rival salta, falla: xray_whiff, barra gastada y queda castigable', () => {
    const r = go(start(), KI, mkInput({ up: true }));
    untilCinematicEnds(r);
    expect(types(r)).toEqual(['xray_start', 'xray_whiff']);
    expect(r.s.p1.meter).toBe(0);
    expect(r.s.p2.health).toBe(r.s.p2.maxHealth);
    // Sigue clavado en el X-ray fallido al menos la recuperación larga.
    const whiffAt = r.states.length - 1;
    go(r, N, N, XRAY_WHIFF_RECOVERY - 1);
    for (const s of r.states.slice(whiffAt)) expect(s.p1.xrayTick).not.toBeNull();
    expect(XRAY_WHIFF_RECOVERY).toBeGreaterThan(FIXTURE.attacks.kick_heavy.frames.recovery);
  });

  it('si el rival está lejos, falla', () => {
    const r = untilCinematicEnds(go(start({ startDistance: 3 }), KI));
    expect(types(r)).toEqual(['xray_start', 'xray_whiff']);
    expect(r.s.cinematic).toBeNull();
  });
});

describe('S13: daño del 30% igual para todos', () => {
  const dmgWith = (p1: FighterDefinition, p2: FighterDefinition): [number, number] => {
    const r = untilCinematicEnds(go(start({}, { p1, p2 }), KI));
    return [r.s.p2.maxHealth - r.s.p2.health, r.s.p2.maxHealth];
  };

  it('no lo cambian fuerza ni defensa', () => {
    const strong = fixtureFighter({ stats: { speed: 5, strength: 10, stamina: 5 } });
    const tank = fixtureFighter({ stats: { speed: 5, strength: 5, stamina: 5, defense: 10 } });
    const [a, max] = dmgWith(FIXTURE, FIXTURE);
    expect(a).toBe(Math.round(max * XRAY_DAMAGE_RATIO));
    expect(dmgWith(strong, FIXTURE)[0]).toBe(a);
    expect(dmgWith(FIXTURE, tank)[0]).toBe(a);
  });

  it('es el 30% de la vida máxima del que lo recibe', () => {
    const big = fixtureFighter({ stats: { speed: 5, strength: 5, stamina: 10 } });
    const [d, max] = dmgWith(FIXTURE, big);
    expect(max).toBe(150);
    expect(d).toBe(45);
  });

  it('puede noquear', () => {
    let r = start();
    // Bajar a p2 por debajo del 30% con golpes fuertes (la barra queda llena desde el inicio).
    let guard = 0;
    while (r.s.p2.health > r.s.p2.maxHealth * 0.25 && guard++ < 40) {
      while (Math.abs(r.s.p2.x - r.s.p1.x) > 1) go(r, mkInput({ right: true }));
      go(r, mkInput({ kickLight: true }));
      go(r, N, N, 60);
    }
    r = { ...r, all: [] };
    go(r, mkInput({ right: true }), N, 1);
    while (Math.abs(r.s.p2.x - r.s.p1.x) > 1) go(r, mkInput({ right: true }));
    go(r, N);
    go(r, KI);
    untilCinematicEnds(r);
    expect(r.s.p2.health).toBe(0);
    expect(r.all.map((e) => e.type)).toEqual(
      expect.arrayContaining(['xray_end', 'ko', 'round_end']),
    );
  });
});
