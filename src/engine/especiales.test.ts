/**
 * Issues #7, #8, #9 y práctica: especial por secuencia, llave con escape, objetos tirables,
 * bloqueo hacia atrás, escalado de combo, formas de levantarse, guard break y modo práctica.
 * Todo por la API pública: `createMatch`/`step`, estado y eventos.
 */
import { describe, expect, it } from 'vitest';
import { comboScale, isPunishableOnBlock } from './combat';
import {
  GETUP_ATTACK,
  GETUP_CHOICE_TICKS,
  GRAB_ESCAPE_WINDOW,
  GUARD_RESET_TICKS,
  PRACTICE_REFILL_TICKS,
  PROP_DAMAGE,
  ROLL_DISTANCE,
} from './constants';
import { KNOCKDOWN_TICKS } from './fighter';
import { createMatch, step } from './match';
import { FIXTURE, fixtureFighter, mkInput, withAttack } from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { EngineEvent, FighterDefinition, InputFrame, MatchOptions, MatchState } from './types';

const N = NEUTRAL_INPUT;
type Defs = { p1: FighterDefinition; p2: FighterDefinition };

/** Corre un match con inputs por tick (función de índice) y junta todos los eventos. */
const play = (
  ticks: number,
  in1: (t: number) => InputFrame,
  in2: (t: number) => InputFrame = () => N,
  defs: Defs = { p1: FIXTURE, p2: FIXTURE },
  options: MatchOptions = {},
) => {
  let state: MatchState = createMatch(defs, options);
  const states: MatchState[] = [state];
  const all: EngineEvent[] = [];
  for (let t = 0; t < ticks; t++) {
    state = step(state, in1(t), in2(t));
    states.push(state);
    all.push(...state.events);
  }
  return {
    state,
    states,
    all,
    of: (type: EngineEvent['type']) => all.filter((e) => e.type === type),
  };
};

const at =
  (marks: Record<number, Partial<InputFrame>>, base: Partial<InputFrame> = {}) =>
  (t: number): InputFrame =>
    mkInput({ ...base, ...(marks[t] ?? {}) });

const SPECIAL = fixtureFighter({ specialInput: { motion: ['down', 'forward'], button: 'punch' } });

describe('S1: especial por secuencia', () => {
  it('↓ ↘ → + puño dispara el especial y emite `special`', () => {
    const r = play(
      4,
      at({
        0: { down: true },
        1: { down: true, right: true },
        2: { right: true, punchLight: true },
      }),
      undefined,
      { p1: SPECIAL, p2: FIXTURE },
    );
    expect(r.states[3]!.p1.attackSlot).toBe('special');
    expect(r.of('special')).toHaveLength(1);
    expect(r.of('special')[0]!.player).toBe(1);
  });

  it('sin la secuencia el mismo botón es el golpe normal; otro botón no dispara el especial', () => {
    const plain = play(2, at({ 0: { punchLight: true } }), undefined, { p1: SPECIAL, p2: FIXTURE });
    expect(plain.states[1]!.p1.attackSlot).toBe('punch_light');
    const kick = play(
      3,
      at({ 0: { down: true }, 1: { right: true, kickLight: true } }),
      undefined,
      { p1: SPECIAL, p2: FIXTURE },
    );
    expect(kick.states[2]!.p1.attackSlot).toBe('kick_light');
    expect(kick.of('special')).toHaveLength(0);
  });

  it('adelante depende del facing: mirando a la izquierda es ↓ ← + puño', () => {
    const r = play(
      3,
      at({ 0: { down: true }, 1: { left: true, punchHeavy: true } }),
      undefined,
      { p1: SPECIAL, p2: FIXTURE },
      { startDistance: -2 },
    );
    expect(r.states[2]!.p1.facing).toBe(-1);
    expect(r.states[2]!.p1.attackSlot).toBe('special');
  });

  it('`attack.advance` hace avanzar al atacante durante startup y activo', () => {
    const def = withAttack(SPECIAL, 'special', { advance: 0.08 });
    const r = play(
      20,
      at({ 0: { down: true }, 1: { right: true, punchLight: true } }),
      undefined,
      { p1: def, p2: FIXTURE },
      { startDistance: 6 },
    );
    expect(r.states[12]!.p1.x - r.states[1]!.p1.x).toBeGreaterThan(0.6);
  });
});

describe('S3: llave con H', () => {
  // Fixture: grab startup 2, activo 2..7. A 1.2 m el hueco entre cajas es 0.4 (< GRAB_RANGE).
  const opts = { startDistance: 1.2 };

  it('cerca del rival agarra, deja `grabbed` y si no escapa lo tira: `throw`, daño y al piso', () => {
    const r = play(40, at({ 0: { grab: true } }), undefined, undefined, opts);
    const grabbedAt = r.states.findIndex((s) => s.p2.grabbed === true);
    expect(grabbedAt).toBeGreaterThan(0);
    const thr = r.of('throw');
    expect(thr).toHaveLength(1);
    expect(thr[0]!.damage).toBe(FIXTURE.attacks.grab.damage);
    expect(thr[0]!.target).toBe(2);
    expect(r.states[thr[0]!.tick + 1]!.p2.state).toBe('knockdown');
    expect(r.state.p2.health).toBe(r.state.p2.maxHealth - FIXTURE.attacks.grab.damage);
    expect(r.of('throw_tech')).toHaveLength(0);
  });

  it('no se bloquea: aunque mantenga L, lo tiran', () => {
    const r = play(40, at({ 0: { grab: true } }), () => mkInput({ block: true }), undefined, opts);
    expect(r.of('throw')).toHaveLength(1);
    expect(r.of('block')).toHaveLength(0);
  });

  it('apretando H dentro de la ventana se escapa: `throw_tech`, sin daño, los dos se separan', () => {
    const probe = play(10, at({ 0: { grab: true } }), undefined, undefined, opts);
    const g = probe.states.findIndex((s) => s.p2.grabbed === true);
    const r = play(40, at({ 0: { grab: true } }), at({ [g + 3]: { grab: true } }), undefined, opts);
    expect(r.of('throw_tech')).toHaveLength(1);
    expect(r.of('throw')).toHaveLength(0);
    expect(r.state.p2.health).toBe(r.state.p2.maxHealth);
    expect(r.state.p2.grabbed).toBe(false);
    expect(r.state.p2.x - r.state.p1.x).toBeGreaterThan(1.2);
  });

  it('H mantenido desde antes no escapa (hace falta apretarlo a tiempo)', () => {
    const r = play(
      40,
      at({ 0: { grab: true } }),
      (t) => mkInput({ grab: t >= 1 }),
      undefined,
      opts,
    );
    expect(r.of('throw')).toHaveLength(1);
  });

  it(`la ventana dura ${GRAB_ESCAPE_WINDOW} ticks: tarde ya no escapa`, () => {
    const probe = play(10, at({ 0: { grab: true } }), undefined, undefined, opts);
    const g = probe.states.findIndex((s) => s.p2.grabbed === true);
    const r = play(
      40,
      at({ 0: { grab: true } }),
      at({ [g + GRAB_ESCAPE_WINDOW + 2]: { grab: true } }),
      undefined,
      opts,
    );
    expect(r.of('throw')).toHaveLength(1);
    expect(r.of('throw_tech')).toHaveLength(0);
  });

  it('lejos y sin objetos la llave falla y queda en recovery', () => {
    const r = play(10, at({ 0: { grab: true } }), undefined, undefined, { startDistance: 3.5 });
    expect(r.states[5]!.p1.attackSlot).toBe('grab');
    expect(r.of('throw')).toHaveLength(0);
    expect(r.state.p2.grabbed).toBe(false);
    expect(r.state.p2.health).toBe(r.state.p2.maxHealth);
  });
});

describe('S4/S6: objetos tirables', () => {
  const props = [{ id: 'taza', x: -0.8 }];
  const opts = { startDistance: 3, props };
  const pickThenThrow = at({ 0: { grab: true }, 3: { grab: true } });

  it('sin props el estado trae una lista vacía y los campos nuevos llenos', () => {
    const s = createMatch({ p1: FIXTURE, p2: FIXTURE });
    expect(s.props).toEqual([]);
    expect(s.practice).toBe(false);
    expect(s.p1.heldProp).toBeNull();
    expect(s.p1.grabbed).toBe(false);
    expect(s.p1.getupKind).toBeNull();
  });

  it('H lejos del rival con un objeto cerca lo levanta (`prop_pickup`)', () => {
    const r = play(2, pickThenThrow, undefined, undefined, opts);
    expect(r.of('prop_pickup')).toHaveLength(1);
    expect(r.state.p1.heldProp).toBe('taza');
    expect(r.state.props![0]).toMatchObject({ id: 'taza', state: 'held', holder: 1 });
    expect(r.state.p1.attackSlot).toBeNull();
  });

  it('H otra vez lo tira: vuela en arco y le pega al rival (`prop_hit`) y desaparece', () => {
    const r = play(40, pickThenThrow, undefined, undefined, opts);
    expect(r.of('prop_throw')).toHaveLength(1);
    expect(r.states[5]!.props![0]!.state).toBe('flying');
    expect(r.states[5]!.props![0]!.vx).toBeGreaterThan(0);
    const hit = r.of('prop_hit');
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({ player: 1, target: 2, damage: PROP_DAMAGE, quality: 'hit' });
    expect(r.states[hit[0]!.tick + 1]!.p2.state).toBe('hit');
    expect(r.state.p2.health).toBe(r.state.p2.maxHealth - PROP_DAMAGE);
    expect(r.state.props![0]!.state).toBe('gone');
    expect(r.state.p1.heldProp).toBeNull();
  });

  it('se puede bloquear: chip y `quality: blocked`', () => {
    const r = play(40, pickThenThrow, () => mkInput({ block: true }), undefined, opts);
    const hit = r.of('prop_hit');
    expect(hit).toHaveLength(1);
    expect(hit[0]!.quality).toBe('blocked');
    expect(hit[0]!.damage).toBe(2);
  });

  it('si no toca a nadie cae al piso y se puede volver a levantar', () => {
    const r = play(60, pickThenThrow, () => mkInput({ down: true }), undefined, opts);
    expect(r.of('prop_hit')).toHaveLength(0);
    expect(r.state.props![0]!.state).toBe('ground');
    expect(r.state.props![0]!.y).toBe(0);
  });

  it('si le pegan mientras lo tiene, se le cae', () => {
    // p2 se acerca y pega con el jab: p1 suelta la taza.
    const r = play(
      60,
      at({ 0: { grab: true } }),
      (t) => mkInput(t < 40 ? { left: true } : t === 40 ? { punchLight: true } : {}),
      undefined,
      opts,
    );
    expect(r.of('hit').some((e) => e.player === 2)).toBe(true);
    expect(r.state.p1.heldProp).toBeNull();
    expect(r.state.props![0]!.state).toBe('ground');
  });

  it('los objetos vuelven a su lugar en cada round', () => {
    const r = play(160, at({ 0: { grab: true } }), undefined, undefined, {
      ...opts,
      roundSeconds: 1,
    });
    expect(r.state.round).toBe(2);
    expect(r.state.props![0]).toMatchObject({ id: 'taza', x: -0.8, state: 'ground', holder: null });
    expect(r.state.p1.heldProp).toBeNull();
  });
});

describe('S5: bloquear manteniendo atrás', () => {
  const opts = { startDistance: 1 };
  const jab = at({ 0: { punchLight: true } });

  it('mantener atrás (alejándose del rival) bloquea', () => {
    const r = play(20, jab, () => mkInput({ right: true }), undefined, opts);
    expect(r.of('block')).toHaveLength(1);
    expect(r.of('hit')).toHaveLength(0);
  });

  it('caminar hacia adelante no bloquea', () => {
    const r = play(20, jab, () => mkInput({ left: true }), undefined, opts);
    expect(r.of('hit')).toHaveLength(1);
  });

  it('agachado + atrás bloquea los bajos', () => {
    const r = play(
      20,
      at({ 0: { down: true, punchLight: true } }, {}),
      () => mkInput({ down: true, right: true }),
      undefined,
      opts,
    );
    expect(r.of('block')).toHaveLength(1);
  });

  it('L sigue bloqueando', () => {
    const r = play(20, jab, () => mkInput({ block: true }), undefined, opts);
    expect(r.of('block')).toHaveLength(1);
  });
});

describe('S7: escalado de combo', () => {
  it('100%, 90%, 80%… con piso 40%, igual para ligero y fuerte', () => {
    const seq = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.4, 0.4];
    for (const heavy of [false, true]) {
      expect(seq.map((_, i) => comboScale(i + 1, heavy))).toEqual(
        seq.map((v) => expect.closeTo(v, 10)),
      );
    }
  });
});

describe('S8: levantarse', () => {
  const kd = withAttack(FIXTURE, 'punch_light', { knockdown: true });
  const defs = { p1: kd, p2: FIXTURE };
  const opts = { startDistance: 1.2 };
  /** Índice del step en que p2 cae y del primero de la ventana de elección. */
  const knock = () => {
    const r = play(10, at({ 0: { punchLight: true } }), undefined, defs, opts);
    const t = r.states.findIndex((s) => s.p2.state === 'knockdown');
    return { down: t, window: t + KNOCKDOWN_TICKS - GETUP_CHOICE_TICKS };
  };

  it('sin tocar nada se levanta normal', () => {
    const r = play(120, at({ 0: { punchLight: true } }), undefined, defs, opts);
    const ev = r.of('getup');
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ player: 2, quality: 'normal', getup: 'normal' });
    expect(r.states[ev[0]!.tick + 1]!.p2.getupKind).toBe('normal');
  });

  it('una dirección al final de la caída rueda ~1.5 m hacia ahí, invulnerable', () => {
    const { window } = knock();
    const r = play(
      160,
      at({ 0: { punchLight: true } }),
      (t) => mkInput({ right: t >= window && t < window + 3 }),
      defs,
      opts,
    );
    const ev = r.of('getup')[0]!;
    expect(ev.getup).toBe('roll');
    const start = r.states[ev.tick + 1]!.p2;
    expect(start.getupKind).toBe('roll');
    const end = r.states.find((s, i) => i > ev.tick + 1 && s.p2.state !== 'getup')!;
    expect(end.p2.x - start.x).toBeGreaterThan(ROLL_DISTANCE * 0.85);
  });

  it('elegir antes de la ventana no cuenta', () => {
    const { down } = knock();
    const r = play(
      160,
      at({ 0: { punchLight: true } }),
      (t) => mkInput({ right: t === down + 2 }),
      defs,
      opts,
    );
    expect(r.of('getup')[0]!.getup).toBe('normal');
  });

  it('un botón de ataque se levanta pegando; el ataque de levantarse es castigable', () => {
    const { window } = knock();
    // p1 camina hacia p2 mientras está en el piso (la caída lo deslizó lejos).
    const r = play(
      160,
      (t) => mkInput(t === 0 ? { punchLight: true } : { right: t > 5 }),
      (t) => mkInput({ kickLight: t === window + 1 }),
      defs,
      opts,
    );
    const ev = r.of('getup')[0]!;
    expect(ev.getup).toBe('attack');
    const hits = r.all.filter((e) => e.player === 2 && e.type === 'hit');
    expect(hits).toHaveLength(1);
    expect(hits[0]!.damage).toBe(GETUP_ATTACK.damage);
    expect(isPunishableOnBlock(GETUP_ATTACK)).toBe(true);
  });
});

describe('S9: guard break', () => {
  // p1 camina hacia adelante y tira un jab cada 20 ticks; p2 mantiene L.
  const opts = { startDistance: 1, stageHalfWidth: 2 };
  const pressing =
    (every: number, until = Infinity) =>
    (t: number) =>
      mkInput({ right: true, punchLight: t % every === 0 && t < until });

  it('varios bloqueos seguidos rompen la guardia (el octavo jab de la fixture)', () => {
    const r = play(20 * 8, pressing(20), () => mkInput({ block: true }), undefined, opts);
    const blocks = r.of('block');
    const brk = r.of('guard_break');
    expect(brk).toHaveLength(1);
    expect(blocks.indexOf(blocks.find((b) => b.tick === brk[0]!.tick)!)).toBe(7);
  });

  it(`sin bloquear ${GUARD_RESET_TICKS} ticks la guardia se recupera y la cuenta vuelve a cero`, () => {
    const gap = (t: number) =>
      mkInput({
        right: true,
        punchLight: t % 20 === 0 && (t < 140 || t >= 140 + GUARD_RESET_TICKS + 20),
      });
    const r = play(
      140 + GUARD_RESET_TICKS + 20 + 20,
      gap,
      () => mkInput({ block: true }),
      undefined,
      opts,
    );
    expect(r.of('block')).toHaveLength(8);
    expect(r.of('guard_break')).toHaveLength(0);
  });
});

describe('Práctica', () => {
  const big = withAttack(FIXTURE, 'punch_light', { damage: 1000 });
  const opts = { startDistance: 1.2, practice: true, roundSeconds: 1 };

  it('sin reloj ni KO: la vida no baja de 1', () => {
    const r = play(200, at({ 0: { punchLight: true } }), undefined, { p1: big, p2: FIXTURE }, opts);
    expect(r.state.practice).toBe(true);
    expect(r.of('ko')).toHaveLength(0);
    expect(r.of('round_end')).toHaveLength(0);
    expect(r.state.phase).toBe('fighting');
    expect(Math.min(...r.states.map((s) => s.p2.health))).toBe(1);
  });

  it(`la vida se llena después de ${PRACTICE_REFILL_TICKS} ticks sin recibir daño`, () => {
    const r = play(100, at({ 0: { punchLight: true } }), undefined, undefined, opts);
    const hit = r.of('hit')[0]!;
    const t = hit.tick + 1;
    expect(r.states[t + PRACTICE_REFILL_TICKS - 1]!.p2.health).toBeLessThan(r.state.p2.maxHealth);
    expect(r.states[t + PRACTICE_REFILL_TICKS]!.p2.health).toBe(r.state.p2.maxHealth);
  });
});
