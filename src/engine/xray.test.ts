/**
 * Issues #6 y #30 (S11-S13, S5-S7, D1, D2): X-ray con K + I juntos y la barra llena; imbloqueable
 * pero esquivable saltando, guion con golpes repartidos y daño fijo del 30% de la vida máxima.
 */

import { describe, expect, it } from 'vitest';
import {
  XRAY_CINEMATIC_TICKS,
  XRAY_DAMAGE_RATIO,
  XRAY_MAX_RANGE,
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
    // D1: cerca arranca enseguida; `xray_hit` sale en el mismo tick por compatibilidad.
    const r = go(start(), KI);
    expect(types(r)).toEqual(['xray_start', 'xray_hit']);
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
      expect(types(r)).toEqual(['xray_start', 'xray_hit']);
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

describe('S12 / D1 / S6-S7: activación según el rival', () => {
  it('cerca arranca la cinemática enseguida (xray_start + xray_hit) y congela la pelea', () => {
    const r = go(start(), KI);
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
    const r = go(start(), N, block, 3);
    untilCinematicEnds(go(r, KI, block), block);
    expect(types(r)).toEqual(['xray_start', 'xray_hit', 'xray_strike', 'xray_end']);
  });

  it('a 2,5 m justos arranca', () => {
    const r = go(start({ startDistance: XRAY_MAX_RANGE }), KI);
    expect(types(r)).toEqual(['xray_start', 'xray_hit']);
  });

  it('si el rival salta, falla: xray_whiff, barra gastada y queda castigable', () => {
    const r = go(start(), N, mkInput({ up: true }), 3);
    expect(r.s.p2.airborne).toBe(true);
    go(r, KI);
    expect(types(r)).toEqual(['xray_whiff']);
    expect(r.s.p1.meter).toBe(0);
    expect(r.s.cinematic).toBeNull();
    expect(r.s.p2.health).toBe(r.s.p2.maxHealth);
    const whiffAt = r.states.length - 1;
    go(r, N, N, XRAY_WHIFF_RECOVERY - 1);
    for (const s of r.states.slice(whiffAt)) expect(s.p1.xrayTick).not.toBeNull();
    go(r, N, N, 2);
    expect(r.s.p1.xrayTick).toBeNull();
  });

  it('si el rival está lejos (> 2,5 m): xray_denied, no gasta la barra ni ataca', () => {
    const r = go(start({ startDistance: 2.6 }), KI);
    go(r, N, N, 10);
    expect(types(r)).toEqual(['xray_denied']);
    expect(r.s.p1.meter).toBe(1);
    expect(r.s.cinematic).toBeNull();
    expect(r.states.every((s) => s.p1.attackSlot === null && s.p1.xrayTick == null)).toBe(true);
  });

  it('si el rival está en el piso: xray_denied y no gasta la barra', () => {
    const derriba = withAttack(FIXTURE, 'punch_heavy', { knockdown: true });
    const r = go(start({}, { p1: derriba, p2: FIXTURE }), K);
    for (let i = 0; i < 60 && r.s.p2.state !== 'knockdown'; i++) go(r, N, N);
    expect(r.s.p2.state).toBe('knockdown');
    expect(r.s.p1.meter).toBe(1);
    while (r.s.p1.attackSlot !== null) go(r, N, N);
    expect(r.s.p2.state).toBe('knockdown');
    r.all = [];
    go(r, KI);
    expect(types(r)).toEqual(['xray_denied']);
    expect(r.s.p1.meter).toBe(1);
    expect(r.s.p1.attackSlot).toBeNull();
  });
});

const weightsDef = (hits: { tick: number; weight: number }[], length = 60): FighterDefinition =>
  fixtureFighter({ xray: { length, hits } });

const strikes = (r: Run) => r.all.filter((e) => e.type === 'xray_strike');

/** Baja la vida de p2 con patadas ligeras hasta `limit` (la barra de p1 queda llena). */
const weaken = (r: Run, limit: number): Run => {
  let guard = 0;
  while (r.s.p2.health > limit && guard++ < 60) {
    while (Math.abs(r.s.p2.x - r.s.p1.x) > 1) go(r, mkInput({ right: true }));
    go(r, mkInput({ kickLight: true }));
    go(r, N, N, 60);
  }
  go(r, N);
  r.all = [];
  return r;
};

describe('D2 / S5: guion con golpes repartidos', () => {
  for (const weights of [
    [8, 8, 14],
    [13, 17],
  ]) {
    it(`pesos ${weights.join(' + ')}: xray_strike en los ticks exactos y suma el 30%`, () => {
      const hits = weights.map((weight, i) => ({ tick: 10 + i * 15, weight }));
      const def = weightsDef(hits);
      const r = go(start({}, { p1: def, p2: FIXTURE }), KI);
      const max = r.s.p2.maxHealth;
      const total = Math.round(max * XRAY_DAMAGE_RATIO);
      // Antes de cada golpe la vida no baja; el golpe del tick t sale en el paso que
      // arranca con `cinematic.tick === t`.
      const seen: number[] = [];
      while (r.s.cinematic) {
        const t = r.s.cinematic.tick;
        const before = r.all.length;
        go(r, N);
        const ev = r.all.slice(before).find((e) => e.type === 'xray_strike');
        if (ev) seen.push(t);
      }
      expect(seen).toEqual(hits.map((h) => h.tick));
      const ss = strikes(r);
      expect(ss.map((e) => e.strike)).toEqual(weights.map((_, i) => i));
      expect(ss.every((e) => e.player === 1 && e.target === 2)).toBe(true);
      const dmg = ss.map((e) => e.damage!);
      expect(dmg.reduce((a, b) => a + b, 0)).toBe(total);
      const sum = weights.reduce((a, b) => a + b, 0);
      dmg.forEach((d, i) => expect(Math.abs(d - (total * weights[i]!) / sum)).toBeLessThan(1));
      let h = max;
      ss.forEach((e) => {
        h -= e.damage!;
        expect(e.health).toBe(h);
      });
      expect(r.s.p2.health).toBe(max - total);
      expect(r.s.p2.state).toBe('knockdown');
    });
  }

  it('la vida baja golpe a golpe en el estado durante la cinemática', () => {
    const def = weightsDef([
      { tick: 5, weight: 1 },
      { tick: 20, weight: 1 },
    ]);
    const r = go(start({}, { p1: def, p2: FIXTURE }), KI);
    const max = r.s.p2.maxHealth;
    const total = Math.round(max * XRAY_DAMAGE_RATIO);
    go(r, N, N, 5);
    expect(r.s.p2.health).toBe(max);
    go(r, N, N, 1);
    expect(r.s.p2.health).toBe(max - Math.floor(total / 2));
    expect(r.s.cinematic!.tick).toBe(6);
    go(r, N, N, 15);
    expect(r.s.p2.health).toBe(max - total);
    expect(r.s.cinematic).not.toBeNull();
  });

  it('la duración sale del guion y los ticks fuera de rango van al último', () => {
    const def = weightsDef([{ tick: 99, weight: 1 }], 30);
    const r = go(start({}, { p1: def, p2: FIXTURE }), KI);
    expect(r.s.cinematic!.length).toBe(30);
    untilCinematicEnds(r);
    expect(types(r)).toEqual(['xray_start', 'xray_hit', 'xray_strike', 'xray_end']);
    expect(r.s.p2.health).toBe(r.s.p2.maxHealth - Math.round(r.s.p2.maxHealth * XRAY_DAMAGE_RATIO));
  });

  it('un guion inválido (largo 0, pesos <= 0) usa valores seguros sin romper', () => {
    const def = weightsDef(
      [
        { tick: 3, weight: 0 },
        { tick: 4, weight: -1 },
      ],
      0,
    );
    const r = untilCinematicEnds(go(start({}, { p1: def, p2: FIXTURE }), KI));
    expect(strikes(r)).toHaveLength(1);
    expect(r.s.p2.health).toBe(r.s.p2.maxHealth - Math.round(r.s.p2.maxHealth * XRAY_DAMAGE_RATIO));
  });

  it('sin guion: un golpe al final con el 30%', () => {
    const r = untilCinematicEnds(go(start(), KI));
    const total = Math.round(r.s.p2.maxHealth * XRAY_DAMAGE_RATIO);
    expect(strikes(r)).toMatchObject([
      { strike: 0, damage: total, health: r.s.p2.maxHealth - total },
    ]);
    const at = r.states.findIndex((s) => s.events.some((e) => e.type === 'xray_strike'));
    expect(r.states[at]!.events.map((e) => e.type)).toEqual(['xray_strike', 'xray_end']);
  });

  it('K.O. recién al terminar la cinemática; la vida no baja de 0', () => {
    const def = weightsDef([
      { tick: 2, weight: 8 },
      { tick: 4, weight: 8 },
      { tick: 6, weight: 14 },
    ]);
    const r = weaken(start({}, { p1: def, p2: FIXTURE }), 15);
    while (Math.abs(r.s.p2.x - r.s.p1.x) > 1) go(r, mkInput({ right: true }));
    go(r, KI);
    expect(r.s.cinematic).not.toBeNull();
    go(r, N, N, 7);
    expect(r.s.p2.health).toBe(0);
    expect(r.all.some((e) => e.type === 'ko')).toBe(false);
    expect(r.s.p2.state).not.toBe('ko');
    untilCinematicEnds(r);
    expect(r.s.p2.state).toBe('ko');
    expect(r.all.map((e) => e.type)).toEqual(
      expect.arrayContaining(['xray_end', 'ko', 'round_end']),
    );
    expect(strikes(r).every((e) => e.health! >= 0)).toBe(true);
  });

  it('en práctica nunca noquea', () => {
    const r = weaken(start({ practice: true }), 15);
    while (Math.abs(r.s.p2.x - r.s.p1.x) > 1) go(r, mkInput({ right: true }));
    go(r, KI);
    untilCinematicEnds(r);
    expect(r.s.p2.health).toBeGreaterThanOrEqual(1);
    expect(r.s.p2.state).toBe('knockdown');
    expect(r.all.some((e) => e.type === 'ko' || e.type === 'round_end')).toBe(false);
  });

  it('es determinista', () => {
    const def = weightsDef([
      { tick: 3, weight: 13 },
      { tick: 9, weight: 17 },
    ]);
    const a = untilCinematicEnds(go(start({}, { p1: def, p2: FIXTURE }), KI));
    const b = untilCinematicEnds(go(start({}, { p1: def, p2: FIXTURE }), KI));
    expect(a.all).toEqual(b.all);
    expect(a.s.p2).toEqual(b.s.p2);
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
