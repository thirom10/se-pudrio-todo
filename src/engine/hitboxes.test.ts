/**
 * S8: hitboxes por frame, espejo por orientación y contacto único por ataque.
 * S9: daño escalado por fuerza, chip damage, scaling de combo y contraataque.
 */

import { describe, expect, it } from 'vitest';
import { createFighter, hitSegmentIndex, strengthScale } from './fighter';
import { CHIP_RATIO, COUNTER_MULT } from './constants';
import {
  FIXTURE,
  fixtureFighter,
  mkInput,
  runMatchWithEvents,
  withAttack,
} from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { EngineEvent, FighterDefinition, InputFrame, MatchOptions, MatchState } from './types';

type Pair = readonly [InputFrame, InputFrame];
type Defs = { readonly p1: FighterDefinition; readonly p2: FighterDefinition };

const NEUTRAL_PAIR: Pair = [NEUTRAL_INPUT, NEUTRAL_INPUT];
const idle = (n: number): Pair[] => Array.from({ length: n }, () => NEUTRAL_PAIR);

/** Estado final + todos los eventos del run (`all`), para aserciones observables. */
type Obs = MatchState & { readonly all: readonly EngineEvent[] };

const run = (pairs: readonly Pair[], defs: Defs, opts: MatchOptions = {}): Obs => {
  const r = runMatchWithEvents(pairs, defs, opts);
  return { ...r.state, all: r.all };
};

const ofType = (s: Obs, type: string) => s.all.filter((e) => e.type === type);
const hits = (s: Obs) => s.all.filter((e) => e.type === 'hit' && (e.damage ?? 0) > 0);

/** p1 presiona `button` una vez contra p2 (a `opts.startDistance` metros). */
const pressOnce = (
  defs: Defs,
  button: keyof InputFrame,
  opts: { ticks?: number; p2?: InputFrame; startDistance?: number; pressAt?: number } = {},
): Obs => {
  const ticks = opts.ticks ?? 30;
  const at = opts.pressAt ?? 1;
  const pairs: Pair[] = [];
  for (let t = 0; t < ticks; t++) {
    pairs.push([t === at ? mkInput({ [button]: true }) : NEUTRAL_INPUT, opts.p2 ?? NEUTRAL_INPUT]);
  }
  return run(pairs, defs, { startDistance: opts.startDistance ?? 1.2 });
};

describe('S8: timing de frames', () => {
  const punch = FIXTURE.attacks.punch_light;
  const total = punch.frames.startup + punch.frames.active + punch.frames.recovery;

  it('los frames de inicio no tienen hitbox activa', () => {
    for (let t = 0; t < punch.frames.startup; t++) {
      const f = createFighter(FIXTURE, 0, 1);
      f.state = 'attack';
      f.attackSlot = 'punch_light';
      f.attackTick = t;
      expect(hitSegmentIndex(f, FIXTURE)).toBe(-1);
    }
  });

  it('la hitbox está activa en su rango (from..to inclusive) y no en recuperación', () => {
    const firstActive = punch.frames.startup;
    const lastActive = punch.frames.startup + punch.frames.active - 1;
    for (let t = firstActive; t <= lastActive; t++) {
      const f = createFighter(FIXTURE, 0, 1);
      f.state = 'attack';
      f.attackSlot = 'punch_light';
      f.attackTick = t;
      expect(hitSegmentIndex(f, FIXTURE)).toBe(0);
    }
    const inRecovery = createFighter(FIXTURE, 0, 1);
    inRecovery.state = 'attack';
    inRecovery.attackSlot = 'punch_light';
    inRecovery.attackTick = lastActive + 1;
    expect(hitSegmentIndex(inRecovery, FIXTURE)).toBe(-1);
  });

  it('el contacto solo ocurre en los frames activos del ataque', () => {
    const s = pressOnce({ p1: FIXTURE, p2: FIXTURE }, 'punchLight');
    expect(ofType(s, 'hit')).toHaveLength(1);
    const ev = ofType(s, 'hit')[0]!;
    expect(ev.tick).toBeGreaterThanOrEqual(1 + punch.frames.startup);
    expect(ev.tick).toBeLessThanOrEqual(1 + lastActiveTick());
  });

  const lastActiveTick = () =>
    FIXTURE.attacks.punch_light.frames.startup + FIXTURE.attacks.punch_light.frames.active - 1;

  it('el ataque dura exactamente startup + active + recovery y vuelve a idle', () => {
    const pairs: Pair[] = [
      NEUTRAL_PAIR,
      [mkInput({ punchLight: true }), NEUTRAL_INPUT],
      ...idle(total + 3),
    ];
    const s = run(pairs, { p1: FIXTURE, p2: fixtureFighter() }, { startDistance: 6 });
    expect(s.p1.attackSlot).toBeNull();
    expect(s.p1.state).toBe('idle');
  });

  it('un ataque que no encuentra a nadie no emite golpe', () => {
    const s = pressOnce({ p1: FIXTURE, p2: FIXTURE }, 'punchLight', { startDistance: 6 });
    expect(ofType(s, 'hit')).toHaveLength(0);
    expect(s.p2.health).toBe(s.p1.maxHealth);
  });
});

describe('S8: espejo y contacto único', () => {
  it('las cajas se espejean cuando el luchador mira a la izquierda', () => {
    // startDistance negativa: p1 queda a la derecha de p2 y mira hacia la izquierda.
    const s = pressOnce({ p1: FIXTURE, p2: FIXTURE }, 'punchLight', { startDistance: -1.2 });
    expect(s.p1.x).toBeGreaterThan(s.p2.x);
    expect(s.p1.facing).toBe(-1);
    expect(ofType(s, 'hit')).toHaveLength(1);
  });

  it('un ataque más largo alcanza una distancia a la que el corto fallaba', () => {
    const long = withAttack(FIXTURE, 'punch_light', {
      hitboxes: [{ from: 4, to: 6, box: { x: 0.35, y: 1.05, w: 2.6, h: 0.35 } }],
    });
    const s = run(
      [...idle(1), [mkInput({ punchLight: true }), mkInput({ punchLight: true })], ...idle(25)],
      { p1: FIXTURE, p2: long },
      { startDistance: 2.6 },
    );
    const landed = s.all.filter((e) => e.type === 'hit');
    expect(landed).toHaveLength(1);
    expect(landed[0]!.player).toBe(2);
    expect(s.p1.health).toBeLessThan(s.p1.maxHealth);
    expect(s.p2.health).toBe(s.p2.maxHealth);
  });

  it('un ataque toca una sola vez por contacto', () => {
    const fast = withAttack(FIXTURE, 'punch_light', {
      frames: { startup: 1, active: 3, recovery: 1 },
      hitboxes: [{ from: 1, to: 3, box: { x: 0.35, y: 1.05, w: 0.8, h: 0.35 } }],
      pushback: 0,
      hitstun: 1,
    });
    const defs = { p1: fast, p2: FIXTURE };
    const pairs: Pair[] = [];
    for (let i = 0; i < 4; i++) {
      pairs.push([mkInput({ punchLight: true }), NEUTRAL_INPUT]);
      for (let k = 0; k < 5; k++) pairs.push(NEUTRAL_PAIR);
    }
    const s = run(pairs, defs, { startDistance: 1.2 });
    // 4 ataques, exactamente un golpe por ataque (los 3 frames activos cuentan una vez).
    expect(ofType(s, 'hit')).toHaveLength(4);
  });

  it('dos tramos contiguos de hitbox siguen siendo el mismo golpe', () => {
    const two = withAttack(FIXTURE, 'punch_light', {
      frames: { startup: 4, active: 4, recovery: 9 },
      pushback: 0,
      hitboxes: [
        { from: 4, to: 5, box: { x: 0.35, y: 1.05, w: 0.8, h: 0.35 } },
        { from: 6, to: 7, box: { x: 0.35, y: 1.05, w: 0.9, h: 0.35 } },
      ],
    });
    const s = run(
      [...idle(1), [mkInput({ punchLight: true }), NEUTRAL_INPUT], ...idle(20)],
      { p1: two, p2: FIXTURE },
      { startDistance: 1.2 },
    );
    expect(ofType(s, 'hit')).toHaveLength(1);
  });

  it('un luchador noqueado ya no puede ser golpeado', () => {
    const dead = fixtureFighter({ stats: { speed: 5, strength: 5, stamina: 1 } });
    const killer = withAttack(FIXTURE, 'punch_light', { damage: 200, pushback: 0 });
    const s = run(
      [...idle(1), [mkInput({ punchLight: true }), NEUTRAL_INPUT], ...idle(30)],
      { p1: killer, p2: dead },
      { startDistance: 1.2 },
    );
    expect(s.p2.state).toBe('ko');
    expect(ofType(s, 'ko')).toHaveLength(1);
    expect(s.all.filter((e) => e.type === 'hit')).toHaveLength(1);
  });
});

describe('S9: números de daño', () => {
  it('la escala de fuerza es 1x en 5, 1.5x en 10 y 0.6x en 1', () => {
    expect(strengthScale(FIXTURE)).toBeCloseTo(1, 10);
    expect(
      strengthScale(fixtureFighter({ stats: { speed: 5, strength: 10, stamina: 5 } })),
    ).toBeCloseTo(1.5, 10);
    expect(
      strengthScale(fixtureFighter({ stats: { speed: 5, strength: 1, stamina: 5 } })),
    ).toBeCloseTo(0.6, 10);
  });

  it('con stats 5 el puño ligero hace exactamente su daño base', () => {
    const s = pressOnce({ p1: FIXTURE, p2: FIXTURE }, 'punchLight');
    expect(hits(s)[0]!.damage).toBe(FIXTURE.attacks.punch_light.damage);
    expect(s.p2.health).toBe(s.p2.maxHealth - FIXTURE.attacks.punch_light.damage);
  });

  it('un luchador más fuerte hace más daño con el mismo ataque', () => {
    const strong = fixtureFighter({ stats: { speed: 5, strength: 10, stamina: 5 } });
    const base = hits(pressOnce({ p1: FIXTURE, p2: FIXTURE }, 'punchLight'))[0]!.damage!;
    const boosted = hits(pressOnce({ p1: strong, p2: FIXTURE }, 'punchLight'))[0]!.damage!;
    expect(boosted).toBe(Math.round(base * 1.5));
  });

  it('un luchador débil hace menos daño', () => {
    const weak = fixtureFighter({ stats: { speed: 5, strength: 1, stamina: 5 } });
    const d = hits(pressOnce({ p1: weak, p2: FIXTURE }, 'punchLight'))[0]!.damage!;
    expect(d).toBe(Math.round(FIXTURE.attacks.punch_light.damage * 0.6));
  });

  it('bloquear siempre cuesta chip damage de ~25%', () => {
    const s = pressOnce({ p1: FIXTURE, p2: FIXTURE }, 'punchLight', {
      p2: mkInput({ block: true }),
    });
    const blocked = ofType(s, 'block');
    expect(blocked).toHaveLength(1);
    const damage = FIXTURE.attacks.punch_light.damage;
    expect(blocked[0]!.damage).toBe(Math.max(1, Math.round(damage * CHIP_RATIO)));
    expect(ofType(s, 'hit')).toHaveLength(0);
    expect(s.p2.health).toBe(s.p2.maxHealth - Math.round(damage * CHIP_RATIO));
  });

  it('el combo escala el daño hacia abajo (S9)', () => {
    const rapid = withAttack(FIXTURE, 'punch_light', {
      frames: { startup: 1, active: 1, recovery: 2 },
      hitboxes: [{ from: 1, to: 1, box: { x: 0.35, y: 1.05, w: 0.8, h: 0.35 } }],
      damage: 12,
      hitstun: 40,
      pushback: 0,
    });
    const pairs: Pair[] = [];
    for (let i = 0; i < 5; i++) {
      pairs.push([mkInput({ punchLight: true }), NEUTRAL_INPUT]);
      for (let k = 0; k < 5; k++) pairs.push(NEUTRAL_PAIR);
    }
    const s = run(pairs, { p1: rapid, p2: FIXTURE }, { startDistance: 1.2 });
    const landed = s.all.filter((e) => e.type === 'hit');
    expect(landed.length).toBeGreaterThanOrEqual(3);
    const damages = landed.map((e) => e.damage!);
    for (let i = 1; i < damages.length; i++)
      expect(damages[i]!).toBeLessThanOrEqual(damages[i - 1]!);
    expect(damages[damages.length - 1]!).toBeLessThan(damages[0]!);
    expect(damages[0]!).toBe(12);
  });

  it('castigar frames de inicio cuenta como contraataque (+25%)', () => {
    const slow = withAttack(FIXTURE, 'punch_heavy', { damage: 12 });
    const pairs: Pair[] = [
      NEUTRAL_PAIR,
      [mkInput({ punchLight: true }), mkInput({ punchHeavy: true })],
      ...idle(25),
    ];
    const s = run(pairs, { p1: FIXTURE, p2: slow }, { startDistance: 1.2 });
    const hit = s.all.find((e) => e.type === 'hit' && e.player === 1)!;
    expect(hit.quality).toBe('counter');
    expect(hit.damage).toBe(Math.round(FIXTURE.attacks.punch_light.damage * COUNTER_MULT));
  });
});
