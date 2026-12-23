/**
 * S7: máquina de estados del luchador, alimentada solo por `InputFrame`.
 */

import { describe, expect, it } from 'vitest';
import {
  advanceFighter,
  createFighter,
  defaultArena,
  GETUP_TICKS,
  KNOCKDOWN_TICKS,
  canBeHit,
  canBlock,
  updateFacing,
} from './fighter';
import { FIXTURE, fixtureFighter, mkInput, runFighter } from './testing/fixtures';
import { BASE_HEALTH, GUARD_PER_STAMINA, HEALTH_PER_STAMINA } from './constants';
import { NEUTRAL_INPUT } from './types';
import type { FighterDefinition, FighterState, InputFrame } from './types';
import type { Fighter } from './fighter';

const def = FIXTURE;

/** Harness que conserva el input anterior entre llamadas (los flancos importan). */
const sim = (d: FighterDefinition = def, x = 0, facing: -1 | 1 = 1) => {
  const f = createFighter(d, x, facing, defaultArena);
  let prev = NEUTRAL_INPUT;
  return {
    f,
    run(input: InputFrame, n = 1): Fighter {
      for (let i = 0; i < n; i++) {
        advanceFighter(f, d, input, prev, defaultArena);
        prev = input;
      }
      return f;
    },
  };
};

describe('S7: estados y transiciones', () => {
  it('arranca idle con vida y guardia derivadas de stamina', () => {
    const f = createFighter(def, 0, 1);
    expect(f.state).toBe('idle');
    expect(f.health).toBe(BASE_HEALTH + def.stats.stamina * HEALTH_PER_STAMINA);
    expect(f.guard.max).toBe(100 + def.stats.stamina * GUARD_PER_STAMINA);
    expect(f.guard.value).toBe(f.guard.max);
    expect(f.guard.broken).toBe(false);
    expect(f.attackSlot).toBeNull();
    expect(f.y).toBe(0);
  });

  it('más stamina, más vida y más guardia (S9)', () => {
    const tank = fixtureFighter({ stats: { speed: 5, strength: 5, stamina: 10 } });
    const f = createFighter(tank, 0, 1);
    expect(f.health).toBe(BASE_HEALTH + 10 * HEALTH_PER_STAMINA);
    expect(f.guard.max).toBe(150);
  });

  it('idle -> walk con una dirección, y vuelve a idle al soltarla', () => {
    const s = sim(def, 0, 1);
    expect(s.f.state).toBe('idle');
    s.run(mkInput({ right: true }));
    expect(s.f.state).toBe('walk');
    expect(s.f.x).toBeGreaterThan(0);
    s.run(mkInput());
    expect(s.f.state).toBe('idle');
  });

  it('caminar hacia atrás es más lento que caminar hacia adelante', () => {
    const fwd = runFighter(
      def,
      Array.from({ length: 5 }, () => mkInput({ right: true })),
      -2,
      1,
    );
    const back = runFighter(
      def,
      Array.from({ length: 5 }, () => mkInput({ left: true })),
      -2,
      1,
    );
    expect(fwd.x - -2).toBeGreaterThan(back.x - -2);
  });

  it('down lleva a crouch', () => {
    const s = sim(def, 0, 1);
    s.run(mkInput({ down: true }));
    expect(s.f.state).toBe('crouch');
    expect(s.f.y).toBe(0);
  });

  it('up salta: sube, cae y vuelve a idle (gravedad determinística)', () => {
    const s = sim(def, 0, 1);
    s.run(mkInput({ up: true }));
    expect(s.f.state).toBe('jump');
    expect(s.f.y).toBeGreaterThan(0);
    expect(s.f.airborne).toBe(true);
    s.run(mkInput(), 10);
    expect(s.f.y).toBeGreaterThan(0);
    s.run(mkInput(), 40);
    expect(s.f.y).toBe(0);
    expect(s.f.state).toBe('idle');
    expect(s.f.airborne).toBe(false);
  });

  it('block lleva a block sin moverse', () => {
    const s = sim(def, 0, 1);
    const x0 = s.f.x;
    s.run(mkInput({ block: true }), 3);
    expect(s.f.state).toBe('block');
    expect(s.f.x).toBeCloseTo(x0, 10);
  });

  it('un botón de ataque lleva a attack y termina tras startup+active+recovery', () => {
    const s = sim(def, 0, 1);
    const atk = def.attacks.punch_light;
    const total = atk.frames.startup + atk.frames.active + atk.frames.recovery;
    s.run(mkInput({ punchLight: true }));
    expect(s.f.state).toBe('attack');
    expect(s.f.attackSlot).toBe('punch_light');
    expect(s.f.attackTick).toBe(0);
    s.run(mkInput({ punchLight: true }), total - 2);
    expect(s.f.state).toBe('attack');
    s.run(mkInput(), 3);
    expect(s.f.state).toBe('idle');
    expect(s.f.attackSlot).toBeNull();
    expect(s.f.attackTick).toBe(0);
  });

  it('mantener el botón no repite el ataque: hace falta soltar y volver a presionar', () => {
    const s = sim(def, 0, 1);
    s.run(mkInput({ punchLight: true }), 20);
    expect(s.f.attackSlot).toBeNull();
    s.run(mkInput({ punchLight: true }), 1);
    expect(s.f.state).toBe('idle');
    s.run(mkInput(), 1);
    s.run(mkInput({ punchLight: true }), 1);
    expect(s.f.state).toBe('attack');
  });

  it('hit vuelve a idle al pasar el hitstun y corta el combo', () => {
    const s = sim(def, 0, 1);
    s.f.state = 'hit';
    s.f.stateTicks = 0;
    s.f.hitstun = 15;
    s.f.comboCount = 3;
    s.run(mkInput(), 14);
    expect(s.f.state).toBe('hit');
    s.run(mkInput(), 2);
    expect(s.f.state).toBe('idle');
    expect(s.f.hitstun).toBe(0);
    expect(s.f.comboCount).toBe(0);
  });

  it('knockdown -> getup -> idle con sus duraciones', () => {
    const s = sim(def, 0, 1);
    s.f.state = 'knockdown';
    s.f.stateTicks = 0;
    s.run(mkInput(), KNOCKDOWN_TICKS - 1);
    expect(s.f.state).toBe('knockdown');
    s.run(mkInput(), 1);
    expect(s.f.state).toBe('getup');
    s.run(mkInput(), GETUP_TICKS - 1);
    expect(s.f.state).toBe('getup');
    s.run(mkInput(), 1);
    expect(s.f.state).toBe('idle');
  });

  it('ko es terminal', () => {
    const s = sim(def, 0, 1);
    s.f.state = 'ko';
    s.f.stateTicks = 0;
    s.f.health = 0;
    s.run(mkInput({ punchLight: true, right: true, up: true }), 40);
    expect(s.f.state).toBe('ko');
    expect(s.f.health).toBe(0);
  });

  it('los inputs neutrales no mueven al luchador ni cambian su estado', () => {
    const s = sim(def, 1.25, -1);
    const before = {
      x: s.f.x,
      y: s.f.y,
      vx: s.f.vx,
      state: s.f.state,
      health: s.f.health,
      guard: s.f.guard.value,
    };
    s.run(NEUTRAL_INPUT, 20);
    const after = {
      x: s.f.x,
      y: s.f.y,
      vx: s.f.vx,
      state: s.f.state,
      health: s.f.health,
      guard: s.f.guard.value,
    };
    expect(after).toEqual(before);
    expect(s.f.stateTicks).toBe(20);
  });

  it('solo los estados de suelo pueden recibir golpes (S8)', () => {
    const f = createFighter(def, 0, 1);
    expect(canBeHit(f)).toBe(true);
    for (const state of ['knockdown', 'getup', 'ko'] as FighterState[]) {
      f.state = state;
      expect(canBeHit(f)).toBe(false);
    }
    f.state = 'crouch';
    expect(canBeHit(f)).toBe(true);
  });

  it('se bloquea parado, o agachado cubriéndose; no en el aire, atacando ni con la guardia rota', () => {
    const f = createFighter(def, 0, 1);
    f.state = 'block';
    expect(canBlock(f)).toBe(true);
    f.state = 'crouch';
    expect(canBlock(f)).toBe(false);
    f.crouchGuard = true;
    expect(canBlock(f)).toBe(true);
    for (const state of ['idle', 'walk', 'jump', 'attack', 'hit'] as FighterState[]) {
      f.state = state;
      expect(canBlock(f)).toBe(false);
    }
    f.state = 'block';
    f.guardBreakTicks = 10;
    expect(canBlock(f)).toBe(false);
    f.guardBreakTicks = 0;
    f.guard.broken = true;
    expect(canBlock(f)).toBe(false);
  });

  it('el luchador mira siempre al rival, salvo en el aire o atacando', () => {
    const right = createFighter(def, -1, 1);
    updateFacing(right, 1);
    expect(right.facing).toBe(1);
    updateFacing(right, -3);
    expect(right.facing).toBe(-1);
    right.y = 0.5;
    updateFacing(right, 2);
    expect(right.facing).toBe(-1);
    right.y = 0;
    right.attackSlot = 'punch_light';
    updateFacing(right, 2);
    expect(right.facing).toBe(-1);
  });

  it('la FSM es determinística: la misma secuencia produce el mismo estado', () => {
    const seq: InputFrame[] = [
      mkInput({ right: true }),
      mkInput({ right: true, punchLight: true }),
      mkInput({ right: true }),
      mkInput({ down: true }),
      mkInput({ up: true }),
      mkInput({ block: true, right: true }),
      mkInput({ kickHeavy: true }),
      mkInput(),
    ];
    const a = runFighter(def, seq, 0, 1);
    const b = runFighter(def, seq, 0, 1);
    expect(a).toEqual(b);
  });
});
