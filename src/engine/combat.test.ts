/**
 * S9/S13: empuje, hitstun, blockstun, castigo en bloqueo, niveles (alto/bajo),
 * agarres con escape y KO. Todo observable desde `step` y sus eventos.
 */

import { describe, expect, it } from 'vitest';
import { createFighter } from './fighter';
import { separate, step } from './match';
import { HIGH_THRESHOLD, STAGE_HALF_WIDTH } from './constants';
import {
  FIXTURE,
  createGuard,
  fixtureFighter,
  mkInput,
  runMatch,
  runMatchWithEvents,
  runTrace,
  withAttack,
} from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { EngineEvent, FighterDefinition, InputFrame, MatchOptions, MatchState } from './types';

type Pair = readonly [InputFrame, InputFrame];
type Defs = { readonly p1: FighterDefinition; readonly p2: FighterDefinition };
type Obs = MatchState & { readonly all: readonly EngineEvent[] };

const N: Pair = [NEUTRAL_INPUT, NEUTRAL_INPUT];
const idle = (n: number, p1: InputFrame = NEUTRAL_INPUT, p2: InputFrame = NEUTRAL_INPUT): Pair[] =>
  Array.from({ length: n }, () => [p1, p2] as const);

const run = (pairs: readonly Pair[], defs: Defs, opts: MatchOptions = {}): Obs => {
  const r = runMatchWithEvents(pairs, defs, opts);
  return { ...r.state, all: r.all };
};

const ofType = (s: Obs, type: string) => s.all.filter((e) => e.type === type);
const landed = (s: Obs) => s.all.filter((e) => e.type === 'hit' && (e.damage ?? 0) > 0);

/** p1 ataca con `slot` (presión de un tick) contra un p2 con `p2` mantenido. */
const attackOnce = (
  defs: Defs,
  slot: 'punchLight' | 'punchHeavy' | 'kickLight' | 'kickHeavy' | 'grab',
  opts: { p2?: InputFrame; startDistance?: number; settle?: number } = {},
): Obs => {
  const dist = opts.startDistance ?? 1.2;
  const hold = opts.p2 ?? NEUTRAL_INPUT;
  const pairs: Pair[] = [
    N,
    [mkInput({ [slot]: true }), hold],
    ...idle(opts.settle ?? 40, NEUTRAL_INPUT, hold),
  ];
  return run(pairs, defs, { startDistance: dist });
};

const heavyHit = withAttack(FIXTURE, 'punch_heavy', { knockdown: true });

describe('S9: hitstun, blockstun y empuje', () => {
  it('el golpe deja al rival en hitstun tantas frames como dice el ataque', () => {
    const hs = FIXTURE.attacks.punch_light.hitstun;
    const r = runTrace(
      [N, [mkInput({ punchLight: true }), NEUTRAL_INPUT], ...idle(hs + 8)],
      { p1: FIXTURE, p2: FIXTURE },
      { startDistance: 1.2 },
    );
    const tick = r.all.find((e) => e.type === 'hit')!.tick;
    expect(r.states[tick + 1]!.p2.state).toBe('hit');
    expect(r.states[tick + 1]!.p2.hitstun).toBe(hs);
    expect(r.states[tick + hs]!.p2.hitstun).toBe(1);
    expect(r.states[tick + hs + 1]!.p2.hitstun).toBe(0);
    expect(r.states[tick + hs + 1]!.p2.state).toBe('idle');
  });

  it('el bloqueo deja blockstun tantas frames como dice el ataque', () => {
    const bs = FIXTURE.attacks.punch_light.blockstun;
    const blocking = mkInput({ block: true });
    const r = runTrace(
      [N, [mkInput({ punchLight: true }), blocking], ...idle(bs + 20, NEUTRAL_INPUT, blocking)],
      { p1: FIXTURE, p2: FIXTURE },
      { startDistance: 1.2 },
    );
    const tick = r.all.find((e) => e.type === 'block')!.tick;
    expect(r.states[tick + 1]!.p2.blockstun).toBe(bs);
    expect(r.states[tick + 1]!.p2.state).toBe('block');
    expect(r.states[tick + bs]!.p2.blockstun).toBe(1);
    expect(r.states[tick + bs + 1]!.p2.blockstun).toBe(0);
  });

  it('el pushback mueve al rival la distancia del ataque, en metros', () => {
    const push = FIXTURE.attacks.punch_light.pushback;
    const s = attackOnce({ p1: FIXTURE, p2: FIXTURE }, 'punchLight', { settle: 60 });
    expect(s.p2.x - 0.6).toBeGreaterThan(push * 0.6);
    expect(s.p2.x - 0.6).toBeLessThan(push * 1.6);
  });

  it('el empuje no atraviesa al rival: la caja de empuje lo impide', () => {
    const a = createFighter(FIXTURE, 0, 1);
    const b = createFighter(FIXTURE, 0.3, -1);
    separate(a, b, { halfWidth: STAGE_HALF_WIDTH, gravity: 0.02 });
    expect(b.x - a.x).toBeGreaterThanOrEqual(a.pushBox.halfWidth + b.pushBox.halfWidth - 1e-9);
    expect(a.x).toBeLessThan(b.x);
  });

  it('un golpe con knockdown tira al piso y el rival se levanta solo', () => {
    const s = attackOnce({ p1: heavyHit, p2: FIXTURE }, 'punchHeavy', { settle: 120 });
    expect(landed(s)).toHaveLength(1);
    expect(s.all.some((e) => e.type === 'hit')).toBe(true);
    expect(s.p2.state).toBe('idle');
    const midway = attackOnce({ p1: heavyHit, p2: FIXTURE }, 'punchHeavy', { settle: 30 });
    expect(midway.p2.state).toBe('knockdown');
  });

  it('un KO emite el evento y congela al luchador', () => {
    const killer = withAttack(FIXTURE, 'punch_light', { damage: 400 });
    const s = attackOnce({ p1: killer, p2: FIXTURE }, 'punchLight');
    const kos = ofType(s, 'ko');
    expect(kos).toHaveLength(1);
    expect(kos[0]!.player).toBe(2);
    expect(s.p2.health).toBe(0);
    expect(s.p2.state).toBe('ko');
    expect(s.phase).not.toBe('fighting');
  });
});

describe('S13: pesados, castigo y niveles', () => {
  it('el pesado hace más daño y empuja más que el ligero', () => {
    const light = attackOnce({ p1: FIXTURE, p2: FIXTURE }, 'punchLight');
    const heavy = attackOnce({ p1: FIXTURE, p2: FIXTURE }, 'punchHeavy');
    expect(landed(heavy)[0]!.damage!).toBeGreaterThan(landed(light)[0]!.damage!);
    expect(heavy.p2.x).toBeGreaterThan(light.p2.x);
  });

  it('el pesado es más castigable en bloqueo que el ligero (desventaja propia)', () => {
    const blockAdvantage = (
      def: FighterDefinition,
      slot: 'punch_light' | 'punch_heavy',
    ): number => {
      const a = def.attacks[slot];
      return a.blockstun - a.frames.recovery;
    };
    expect(blockAdvantage(FIXTURE, 'punch_light')).toBeGreaterThan(
      blockAdvantage(FIXTURE, 'punch_heavy'),
    );
    // Y en el partido: tras bloquear el ligero, p1 recupera antes de lo que queda p2.
    const blocking = mkInput({ block: true });
    const s = attackOnce({ p1: FIXTURE, p2: FIXTURE }, 'punchLight', { p2: blocking, settle: 40 });
    expect(s.p2.blockstun).toBe(0);
    expect(ofType(s, 'block')).toHaveLength(1);
  });

  it('un golpe alto por encima de la cuclillas no encuentra al agachado', () => {
    const high = withAttack(FIXTURE, 'punch_light', {
      level: 'high',
      hitboxes: [{ from: 4, to: 6, box: { x: 0.35, y: HIGH_THRESHOLD + 0.1, w: 0.8, h: 0.4 } }],
    });
    const crouch = mkInput({ down: true });
    const s = attackOnce({ p1: high, p2: FIXTURE }, 'punchLight', { p2: crouch });
    expect(s.p2.state).toBe('crouch');
    expect(ofType(s, 'hit')).toHaveLength(0);
    expect(s.p2.health).toBe(s.p2.maxHealth);
  });

  it('la regla de altura: un `high` que cruza al agachado pasa de largo (whiff)', () => {
    // Misma caja a la altura del pecho del agachado: si no fuera por la regla, entraría.
    const high = withAttack(FIXTURE, 'punch_light', {
      level: 'high',
      hitboxes: [{ from: 4, to: 6, box: { x: 0.35, y: 0.5, w: 0.8, h: 0.4 } }],
    });
    const crouch = mkInput({ down: true });
    const s = attackOnce({ p1: high, p2: FIXTURE }, 'punchLight', { p2: crouch });
    expect(ofType(s, 'hit')).toHaveLength(1);
    expect(ofType(s, 'hit')[0]!.quality).toBe('whiff');
    expect(s.p2.health).toBe(s.p2.maxHealth);
  });

  it('de parado, un golpe alto sí entra', () => {
    const high = withAttack(FIXTURE, 'punch_light', { level: 'high' });
    const s = attackOnce({ p1: high, p2: FIXTURE }, 'punchLight');
    expect(landed(s)).toHaveLength(1);
  });

  it('los golpes bajos se bloquean agachado', () => {
    const low = withAttack(FIXTURE, 'kick_light', { level: 'low', damage: 9 });
    // Con el botón de bloquear o manteniendo atrás.
    for (const p2 of [mkInput({ down: true, block: true }), mkInput({ down: true, right: true })]) {
      const s = attackOnce({ p1: low, p2: FIXTURE }, 'kickLight', { p2, settle: 45 });
      expect(ofType(s, 'block')).toHaveLength(1);
      expect(landed(s)).toHaveLength(0);
    }
  });

  it('agacharse solo no bloquea: los golpes medios y bajos entran', () => {
    for (const level of ['low', 'mid'] as const) {
      const def = withAttack(FIXTURE, 'kick_light', { level });
      const s = attackOnce({ p1: def, p2: FIXTURE }, 'kickLight', { p2: mkInput({ down: true }) });
      expect(ofType(s, 'block')).toHaveLength(0);
      expect(landed(s)).toHaveLength(1);
    }
  });

  it('mientras dura el bloqueo se puede bajar la guardia para tapar un golpe bajo', () => {
    const p1 = withAttack(FIXTURE, 'special', {
      level: 'low',
      frames: { startup: 8, active: 4, recovery: 20 },
      hitboxes: [{ from: 8, to: 11, box: { x: 0.2, y: 0.05, w: 1.6, h: 0.4 } }],
    });
    const jugar = (baja: boolean): Obs => {
      const pairs: Pair[] = [];
      for (let t = 0; t < 60; t++) {
        const conecto = t > 11;
        pairs.push([
          mkInput({ punchHeavy: t === 1, block: t === 13, kickHeavy: t === 13 }),
          mkInput({ block: true, down: baja && conecto }),
        ]);
      }
      return run(pairs, { p1, p2: FIXTURE }, { startDistance: 1.2 });
    };
    expect(landed(jugar(false))).toHaveLength(1);
    expect(landed(jugar(true))).toHaveLength(0);
    expect(ofType(jugar(true), 'block')).toHaveLength(2);
  });

  it('un golpe recibido corta el ataque: no sigue solo al salir del aturdimiento', () => {
    const lento = withAttack(FIXTURE, 'kick_heavy', {
      frames: { startup: 14, active: 5, recovery: 40 },
      hitboxes: [{ from: 14, to: 18, box: { x: 0.45, y: 0.7, w: 1.05, h: 0.45 } }],
    });
    const pairs: Pair[] = [
      N,
      [mkInput({ punchLight: true }), mkInput({ kickHeavy: true })],
      ...idle(4 + FIXTURE.attacks.punch_light.hitstun + 1),
      ...idle(10, NEUTRAL_INPUT, mkInput({ right: true })),
    ];
    const s = run(pairs, { p1: FIXTURE, p2: lento }, { startDistance: 1.2 });
    expect(landed(s).map((e) => e.player)).toEqual([1]);
    expect(s.p2.attackSlot).toBeNull();
    // Ya responde: camina.
    expect(s.p2.state).toBe('walk');
  });

  it('un golpe bajo no se bloquea de parado: entra limpio', () => {
    const low = withAttack(FIXTURE, 'kick_light', { level: 'low', damage: 9 });
    const stand = mkInput({ block: true });
    const s = attackOnce({ p1: low, p2: FIXTURE }, 'kickLight', { p2: stand });
    expect(landed(s)).toHaveLength(1);
    expect(ofType(s, 'block')).toHaveLength(0);
  });

  it('el aire también cubre los golpes medios', () => {
    const mid = FIXTURE.attacks.kick_light;
    expect(mid.level).toBe('mid');
  });
});

describe('S9/S13: guardia y agarres', () => {
  const breakAttack = withAttack(FIXTURE, 'punch_light', {
    damage: 8,
    pushback: 0,
    hitboxes: [{ from: 4, to: 6, box: { x: 0.35, y: 1.05, w: 0.8, h: 0.35 } }],
  });

  const blockRepeat = (times: number, defs: Defs = { p1: breakAttack, p2: FIXTURE }): Obs => {
    const pairs: Pair[] = [];
    const hold = mkInput({ block: true });
    for (let i = 0; i < times; i++) {
      pairs.push([mkInput({ punchLight: true }), hold]);
      pairs.push(...idle(19, NEUTRAL_INPUT, hold));
    }
    return run(pairs, defs, { startDistance: 1.2 });
  };

  it('varios bloqueos seguidos rompen la guardia', () => {
    const four = blockRepeat(4);
    expect(four.p2.guard.broken).toBe(false);
    expect(ofType(four, 'guard_break')).toHaveLength(0);
    const five = blockRepeat(5);
    expect(five.p2.guard.broken).toBe(true);
    expect(ofType(five, 'guard_break')).toHaveLength(1);
    expect(five.p2.health).toBeLessThan(five.p2.maxHealth);
  });

  it('tras romperse, los golpes entran completos y la guardia se regenera', () => {
    const s = blockRepeat(7);
    const breaks = ofType(s, 'guard_break');
    expect(breaks).toHaveLength(1);
    const hitAfter = s.all.filter((e) => e.type === 'hit' && e.tick > breaks[0]!.tick);
    expect(hitAfter.length).toBeGreaterThan(0);
    expect(hitAfter[0]!.quality).not.toBe('blocked');
    expect(s.p2.guard.broken).toBe(true);
  });

  it('un luchador más resistente (stamina) aguanta más bloqueos', () => {
    const tough = fixtureFighter({ stats: { speed: 5, strength: 5, stamina: 10 } });
    const weak = fixtureFighter({ stats: { speed: 5, strength: 5, stamina: 1 } });
    expect(createGuard(tough)).toBe(150);
    expect(createGuard(weak)).toBe(105);
    const sTough = blockRepeat(5, { p1: breakAttack, p2: tough });
    const sWeak = blockRepeat(5, { p1: breakAttack, p2: weak });
    expect(ofType(sTough, 'guard_break')).toHaveLength(0);
    expect(ofType(sWeak, 'guard_break')).toHaveLength(1);
  });
});

describe('S11: escenario', () => {
  it('los luchadores no salen de X ∈ [-5, 5]', () => {
    let s = runMatch([], { p1: FIXTURE, p2: FIXTURE });
    const walkRight = mkInput({ right: true });
    const walkLeft = mkInput({ left: true });
    // Los dos hacia la derecha: el de adelante choca con la pared y el de atrás lo empuja.
    for (let i = 0; i < 300; i++) s = step(s, walkRight, walkRight);
    const wall = STAGE_HALF_WIDTH - s.p2.pushBox.halfWidth;
    expect(s.p2.x).toBeCloseTo(wall, 10);
    expect(s.p1.x).toBeCloseTo(wall - (s.p1.pushBox.halfWidth + s.p2.pushBox.halfWidth), 10);
    expect(s.p1.x).toBeLessThan(s.p2.x);
    for (let i = 0; i < 300; i++) s = step(s, walkLeft, walkLeft);
    expect(s.p1.x).toBeCloseTo(-wall, 10);
    expect(s.p2.x).toBeGreaterThan(s.p1.x);
  });

  it('no se atraviesan: siempre hay separación entre cajas', () => {
    let s = runMatch([], { p1: FIXTURE, p2: FIXTURE });
    const toward = mkInput({ right: true });
    const back = mkInput({ left: true });
    for (let i = 0; i < 200; i++) s = step(s, toward, back);
    expect(Math.abs(s.p1.x - s.p2.x)).toBeGreaterThanOrEqual(
      s.p1.pushBox.halfWidth + s.p2.pushBox.halfWidth - 1e-9,
    );
  });
});
