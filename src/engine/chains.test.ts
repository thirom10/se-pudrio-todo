/**
 * Issue #5 (S7, S8): golpe fuerte vs liviano y cadenas de combos con los 4 botones.
 * Todo se observa desde `step`: estados, `comboCount` y eventos.
 */

import { describe, expect, it } from 'vitest';
import { CHAIN_BUFFER_TICKS, DEFAULT_CHAINS } from './constants';
import { blockAdvantage, isPunishableOnBlock } from './combat';
import { FIXTURE, mkInput, runTrace } from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { AttackSlot, FighterDefinition, InputFrame } from './types';

type Pair = readonly [InputFrame, InputFrame];
const N = NEUTRAL_INPUT;

const pressFor: Record<AttackSlot, Partial<InputFrame>> = {
  punch_light: { punchLight: true },
  punch_heavy: { punchHeavy: true },
  kick_light: { kickLight: true },
  kick_heavy: { kickHeavy: true },
  crouch_punch: { down: true, punchLight: true },
  crouch_kick: { down: true, kickLight: true },
  grab: { grab: true },
  special: { block: true, kickHeavy: true },
};

/**
 * p1 tira `first`; apenas conecta (en el tick siguiente al golpe) aprieta `second`.
 * Devuelve los golpes de p1 y el `comboCount` de p2 en el tick del segundo golpe.
 */
const chain = (
  first: AttackSlot,
  second: AttackSlot,
  def: FighterDefinition = FIXTURE,
  p2: InputFrame = N,
  delay = 1,
) => {
  const a = def.attacks[first];
  const hitAt = 1 + a.frames.startup; // índice del step en que conecta el primero
  const pairs: Pair[] = Array.from({ length: 80 }, () => [N, p2] as const);
  pairs[1] = [mkInput(pressFor[first]), p2];
  // El agachado mantiene `down` hasta soltar para el segundo.
  if (first === 'crouch_punch' || first === 'crouch_kick') {
    for (let i = 2; i < hitAt + delay; i++) pairs[i] = [mkInput({ down: true }), p2];
  }
  pairs[hitAt + delay] = [mkInput(pressFor[second]), p2];
  const r = runTrace(pairs, { p1: def, p2: FIXTURE }, { startDistance: 0.9 });
  const hits = r.all.filter((e) => e.player === 1 && (e.type === 'hit' || e.type === 'block'));
  const second2 = hits[1];
  return {
    hits,
    comboAtSecond: second2 ? r.states[second2.tick + 1]!.p2.comboCount : 0,
    hitstunBefore: second2 ? r.states[second2.tick]!.p2.state : null,
  };
};

const listed = (): [AttackSlot, AttackSlot][] =>
  Object.entries(DEFAULT_CHAINS).flatMap(([from, tos]) =>
    (tos ?? []).map((to) => [from as AttackSlot, to] as [AttackSlot, AttackSlot]),
  );

describe('S7: el fuerte vs el liviano en la fixture', () => {
  const pairs = [
    ['punch_heavy', 'punch_light'],
    ['kick_heavy', 'kick_light'],
  ] as const;
  for (const [heavy, light] of pairs) {
    it(`${heavy} tiene más startup, daño, empuje y recovery que ${light}`, () => {
      const h = FIXTURE.attacks[heavy];
      const l = FIXTURE.attacks[light];
      expect(h.frames.startup).toBeGreaterThan(l.frames.startup);
      expect(h.damage).toBeGreaterThan(l.damage);
      expect(h.pushback).toBeGreaterThan(l.pushback);
      expect(h.frames.recovery).toBeGreaterThan(l.frames.recovery);
    });
    it(`${heavy} es castigable en bloqueo y ${light} no`, () => {
      expect(isPunishableOnBlock(FIXTURE.attacks[heavy])).toBe(true);
      expect(isPunishableOnBlock(FIXTURE.attacks[light])).toBe(false);
      expect(blockAdvantage(FIXTURE.attacks[heavy])).toBeLessThan(
        blockAdvantage(FIXTURE.attacks[light]),
      );
    });
  }
});

describe('S8: cadenas de combos', () => {
  it('la tabla default encadena liviano → liviano (otro miembro) → fuerte y fuerte → especial', () => {
    expect(DEFAULT_CHAINS.punch_light).toEqual(
      expect.arrayContaining(['kick_light', 'punch_heavy', 'kick_heavy']),
    );
    expect(DEFAULT_CHAINS.kick_light).toEqual(
      expect.arrayContaining(['punch_light', 'punch_heavy', 'kick_heavy']),
    );
    expect(DEFAULT_CHAINS.crouch_punch).toEqual(
      expect.arrayContaining(['punch_heavy', 'kick_heavy']),
    );
    expect(DEFAULT_CHAINS.punch_heavy).toEqual(['special']);
    expect(DEFAULT_CHAINS.kick_heavy).toEqual(['special']);
  });

  for (const [first, second] of listed()) {
    it(`${first} → ${second} combea (el segundo entra en hitstun)`, () => {
      const r = chain(first, second);
      expect(r.hits).toHaveLength(2);
      expect(r.hits[1]!.slot).toBe(second);
      expect(r.hits[1]!.quality).toBe('combo');
      expect(r.hitstunBefore).toBe('hit');
      expect(r.comboAtSecond).toBe(2);
    });
  }

  it('punch_light → kick_light → punch_heavy es un combo de 3', () => {
    const pairs: Pair[] = Array.from({ length: 90 }, () => [N, N] as const);
    pairs[1] = [mkInput({ punchLight: true }), N];
    pairs[6] = [mkInput({ kickLight: true }), N];
    pairs[14] = [mkInput({ punchHeavy: true }), N];
    const r = runTrace(pairs, { p1: FIXTURE, p2: FIXTURE }, { startDistance: 0.9 });
    const hits = r.all.filter((e) => e.type === 'hit' && e.player === 1);
    expect(hits.map((h) => h.slot)).toEqual(['punch_light', 'kick_light', 'punch_heavy']);
    expect(hits.map((h) => h.quality)).toEqual(['hit', 'combo', 'combo']);
    expect(r.states[hits[2]!.tick + 1]!.p2.comboCount).toBe(3);
  });

  it('cancela también si el primero fue bloqueado', () => {
    const r = chain('punch_light', 'punch_heavy', FIXTURE, mkInput({ block: true }));
    expect(r.hits.map((h) => h.type)).toEqual(['block', 'block']);
    expect(r.hits[1]!.slot).toBe('punch_heavy');
  });

  it('el buffer guarda el botón apretado unos ticks antes de conectar', () => {
    const a = FIXTURE.attacks.punch_light;
    const pairs: Pair[] = Array.from({ length: 80 }, () => [N, N] as const);
    pairs[1] = [mkInput({ punchLight: true }), N];
    pairs[1 + a.frames.startup - (CHAIN_BUFFER_TICKS - 1)] = [mkInput({ kickLight: true }), N];
    const r = runTrace(pairs, { p1: FIXTURE, p2: FIXTURE }, { startDistance: 0.9 });
    const hits = r.all.filter((e) => e.type === 'hit' && e.player === 1);
    expect(hits.map((h) => h.quality)).toEqual(['hit', 'combo']);
  });

  it('una cadena no listada no cancela: fuerte → liviano', () => {
    const r = chain('punch_heavy', 'punch_light');
    expect(r.hits).toHaveLength(1);
  });

  it('un fuerte repetido no cancela', () => {
    expect(chain('punch_heavy', 'punch_heavy').hits).toHaveLength(1);
    expect(chain('kick_heavy', 'kick_heavy').hits).toHaveLength(1);
  });

  it('sin conectar (golpe al aire) no hay cancelación', () => {
    const pairs: Pair[] = Array.from({ length: 40 }, () => [N, N] as const);
    pairs[1] = [mkInput({ punchLight: true }), N];
    pairs[6] = [mkInput({ kickLight: true }), N];
    const r = runTrace(pairs, { p1: FIXTURE, p2: FIXTURE }, { startDistance: 3 });
    expect(r.states[7]!.p1.attackSlot).toBe('punch_light');
  });

  it('el personaje puede cambiar la tabla con `chains`', () => {
    const custom: FighterDefinition = { ...FIXTURE, chains: { punch_heavy: ['punch_light'] } };
    expect(chain('punch_heavy', 'punch_light', custom).hits).toHaveLength(2);
    // Lo no sobrescrito sigue con la tabla default.
    expect(chain('punch_light', 'kick_light', custom).hits).toHaveLength(2);
  });
});
