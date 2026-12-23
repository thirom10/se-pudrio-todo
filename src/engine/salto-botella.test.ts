/**
 * Salto más bajo (S2), pasar por encima del rival (S3), entradas relativas tras cambiar de lado
 * (S7), especial extra de Thiago: la botella (S4/S5, D1/D3) y la mancha de cerveza (S6, D2).
 * Todo por la API pública (`createMatch` / `step`) con las fichas reales.
 */
import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { HOP_TICKS, JUMP_APEX_MAX, JUMP_APEX_MIN, HAZARD_TICKS } from './constants';
import { createMatch, step } from './match';
import { FIXTURE, mkInput } from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { EngineEvent, FighterDefinition, InputFrame, MatchOptions, MatchState } from './types';

const def = (id: string): FighterDefinition => fichaAFighter(obtenerPersonaje(id)!);
const thiagoJuan = () => ({ p1: def('thiago'), p2: def('juan') });

type Policy = (s: MatchState, t: number) => InputFrame;
const N: Policy = () => NEUTRAL_INPUT;

/** Corre `ticks` con políticas por jugador; junta estados y eventos. */
const run = (
  s0: MatchState,
  p1: Policy,
  p2: Policy,
  ticks: number,
): { s: MatchState; states: MatchState[]; all: EngineEvent[] } => {
  let s = s0;
  const states: MatchState[] = [];
  const all: EngineEvent[] = [];
  for (let t = 0; t < ticks; t++) {
    s = step(s, p1(s, t), p2(s, t));
    states.push(s);
    all.push(...s.events);
  }
  return { s, states, all };
};

/** Lista fija de inputs a partir del tick 0, después neutro. */
const seq =
  (...frames: Partial<InputFrame>[]): Policy =>
  (_s, t) =>
    t < frames.length ? mkInput(frames[t]) : NEUTRAL_INPUT;

/** Arriba el tiempo justo para que el salto salga entero (un toque corto es un saltito). */
const saltoEntero = (over: Partial<InputFrame> = {}): Partial<InputFrame>[] =>
  Array.from({ length: HOP_TICKS + 1 }, () => ({ ...over, up: true }));

/** ↓, ↓+dir, dir + puño, en direcciones de pantalla. */
const motion = (screen: 'left' | 'right'): Partial<InputFrame>[] => [
  { down: true },
  { down: true, [screen]: true },
  { [screen]: true, punchLight: true },
];

const gap = (s: MatchState): number =>
  Math.abs(s.p1.x - s.p2.x) - s.p1.pushBox.halfWidth - s.p2.pushBox.halfWidth;

/** Salto hacia la derecha de p1 desde cerca y espera a que todo se asiente. */
const crossUp = (defs = thiagoJuan(), options: MatchOptions = { startDistance: 1.5 }) =>
  run(createMatch(defs, options), seq(...saltoEntero({ right: true })), N, 70);

describe('S2: salto más bajo pero que alcanza para pasar al rival', () => {
  for (const id of ['thiago', 'juan', 'esmeralda']) {
    it(`${id}: la altura máxima queda entre ${JUMP_APEX_MIN} y ${JUMP_APEX_MAX} m`, () => {
      const r = run(createMatch({ p1: def(id), p2: def('juan') }), seq(...saltoEntero()), N, 80);
      const apex = Math.max(...r.states.map((s) => s.p1.y));
      expect(apex).toBeGreaterThanOrEqual(JUMP_APEX_MIN);
      expect(apex).toBeLessThanOrEqual(JUMP_APEX_MAX);
      expect(r.s.p1.y).toBe(0);
      expect(r.s.p1.state).toBe('idle');
    });
  }
  it('la fixture también respeta el tope', () => {
    const r = run(createMatch({ p1: FIXTURE, p2: FIXTURE }), seq(...saltoEntero()), N, 80);
    expect(Math.max(...r.states.map((s) => s.p1.y))).toBeLessThanOrEqual(JUMP_APEX_MAX);
  });
});

describe('S3: saltar por encima del rival y cambiar de lado', () => {
  it('un salto hacia adelante desde ~1.5 m cae del otro lado y los dos se dan vuelta', () => {
    const r = crossUp();
    expect(r.s.p1.x).toBeGreaterThan(r.s.p2.x);
    expect(r.s.p1.facing).toBe(-1);
    expect(r.s.p2.facing).toBe(1);
    expect(r.s.p1.state).toBe('idle');
    // Nunca terminan superpuestos (una vez que los dos están en el piso).
    for (const s of r.states)
      if (s.p1.y === 0 && s.p2.y === 0) expect(gap(s)).toBeGreaterThan(-1e-9);
  });

  it('con las fichas de a pares, el cruce funciona para todos', () => {
    for (const a of ['thiago', 'juan', 'esmeralda'])
      for (const b of ['thiago', 'juan', 'esmeralda']) {
        const r = crossUp({ p1: def(a), p2: def(b) });
        expect(r.s.p1.x, `${a} sobre ${b}`).toBeGreaterThan(r.s.p2.x);
      }
  });

  it('contra la pared: el que cae no se sale y empuja al otro', () => {
    const r = crossUp(thiagoJuan(), { startDistance: 1.5, stageHalfWidth: 1.2 });
    const lim1 = 1.2 - r.s.p1.pushBox.halfWidth;
    const lim2 = 1.2 - r.s.p2.pushBox.halfWidth;
    for (const s of r.states) {
      expect(Math.abs(s.p1.x)).toBeLessThanOrEqual(lim1 + 1e-9);
      expect(Math.abs(s.p2.x)).toBeLessThanOrEqual(lim2 + 1e-9);
      if (s.p1.y === 0 && s.p2.y === 0) expect(gap(s)).toBeGreaterThan(-1e-9);
    }
    expect(r.s.p1.x).toBeGreaterThan(r.s.p2.x);
  });

  it('el rival que camina no frena al que está en el aire, y en el piso siguen chocando', () => {
    // Sin saltar: caminar hacia el rival no lo atraviesa.
    const r = run(
      createMatch(thiagoJuan(), { startDistance: 1.5 }),
      () => mkInput({ right: true }),
      N,
      60,
    );
    expect(r.s.p1.x).toBeLessThan(r.s.p2.x);
    expect(gap(r.s)).toBeGreaterThan(-1e-9);
  });
});

describe('S7: adelante/atrás relativos después de cambiar de lado', () => {
  it('↓ ← + puño (ahora adelante) saca la embestida hacia el rival', () => {
    const c = crossUp();
    const r = run(c.s, seq(...motion('left')), N, 6);
    expect(r.all.some((e) => e.type === 'special' && e.player === 1)).toBe(true);
    expect(r.s.p1.specialId).toBe('special');
    expect(r.s.p1.vx).toBeLessThan(0);
  });

  it('↓ → + puño (ahora atrás) saca la botella', () => {
    const c = crossUp();
    const r = run(c.s, seq(...motion('right')), N, 4);
    expect(r.s.p1.specialId).toBe('botella');
  });

  it('mantener → (ahora atrás) bloquea', () => {
    const c = crossUp();
    // Juan camina hacia Thiago (ahora a su derecha) y tira jabs cuando está cerca.
    let jab = false;
    const p2: Policy = (s) => {
      if (gap(s) > 0.25) return mkInput({ right: true });
      jab = !jab;
      return mkInput({ punchLight: jab });
    };
    const r = run(c.s, () => mkInput({ right: true }), p2, 120);
    expect(r.all.some((e) => e.type === 'block' && e.target === 1)).toBe(true);
    expect(r.all.some((e) => e.type === 'hit' && e.target === 1)).toBe(false);
  });
});

/** Thiago (p1) tira la botella; el rival a `distance`. */
const tirar = (distance: number, p2: Policy = N, ticks = 120, options: MatchOptions = {}) =>
  run(
    createMatch(thiagoJuan(), { startDistance: distance, ...options }),
    seq(...motion('left')),
    p2,
    ticks,
  );

describe('S4/D1: especial extra de Thiago, la botella (↓ ← + puño)', () => {
  it('↓ ← + puño arranca el especial `botella` y suelta una botella que vuela', () => {
    const r = tirar(3, N, 20);
    const ev = r.all.find((e) => e.type === 'special' && e.player === 1);
    expect(ev).toBeDefined();
    expect(r.states[3]!.p1.specialId).toBe('botella');
    expect(r.states[3]!.p1.state).toBe('attack');
    const conBotella = r.states.find((s) => s.props!.some((p) => p.kind === 'botella'));
    expect(conBotella).toBeDefined();
    const b = conBotella!.props!.find((p) => p.kind === 'botella')!;
    expect(b.state).toBe('flying');
    expect(b.holder).toBe(1);
    expect(b.vx).toBeGreaterThan(0);
    expect(r.all.some((e) => e.type === 'prop_throw' && e.prop === b.id)).toBe(true);
  });

  it('↓ → + puño sigue siendo la embestida (no se confunden)', () => {
    const r = tirar(3, N, 4);
    expect(r.s.p1.specialId).toBe('botella');
    const e = run(createMatch(thiagoJuan(), { startDistance: 3 }), seq(...motion('right')), N, 4);
    expect(e.s.p1.specialId).toBe('special');
  });

  it('specialId es null fuera de un especial y los objetos del escenario dicen su kind', () => {
    const s = createMatch(thiagoJuan(), { props: [{ id: 'teclado', x: 0 }] });
    expect(s.p1.specialId).toBeNull();
    expect(s.hazards).toEqual([]);
    expect(s.props![0]!.kind).toBe('teclado');
  });
});

describe('S5/D3: la botella pega como un objeto', () => {
  it('le pega al rival: 8 de daño y `prop_hit` con el id de la botella; después desaparece', () => {
    const r = tirar(3);
    const hit = r.all.find((e) => e.type === 'prop_hit');
    expect(hit).toMatchObject({ player: 1, target: 2, damage: 8, quality: 'hit' });
    expect(hit!.prop).toMatch(/botella/);
    expect(r.s.props!.find((p) => p.id === hit!.prop)!.state).toBe('gone');
    expect(r.all.some((e) => e.type === 'hazard_spawn')).toBe(false);
    expect(r.s.hazards).toEqual([]);
  });

  it('bloqueada: 2 de daño', () => {
    const r = tirar(3, () => mkInput({ block: true }));
    expect(r.all.find((e) => e.type === 'prop_hit')).toMatchObject({
      damage: 2,
      quality: 'blocked',
    });
  });

  it('vuela igual que un objeto tirado (misma velocidad y arco)', () => {
    const r = tirar(9, N, 80);
    const flying = r.states
      .map((s) => s.props!.find((p) => p.kind === 'botella'))
      .filter((p) => p?.state === 'flying');
    expect(flying.length).toBeGreaterThan(10);
    expect(Math.abs(flying[0]!.vx)).toBeCloseTo(0.16, 6);
    const prop = run(
      createMatch(thiagoJuan(), { startDistance: 9, props: [{ id: 'taza', x: -4.5 }] }),
      seq({ grab: true }, {}, { grab: true }),
      N,
      80,
    );
    const taza = prop.states
      .map((s) => s.props!.find((p) => p.id === 'taza'))
      .filter((p) => p?.state === 'flying');
    // Misma cantidad de ticks en vuelo y la misma trayectoria vertical.
    expect(flying.length).toBe(taza.length);
    flying.forEach((p, i) => expect(p!.y).toBeCloseTo(taza[i]!.y, 9));
  });
});

/** Tira la botella lejos (el rival a 9 m) y espera la mancha. */
const conMancha = (p2: Policy = N, p1After: Policy = N, ticks = 120, options: MatchOptions = {}) =>
  run(
    createMatch(thiagoJuan(), { startDistance: 9, ...options }),
    (s, t) => (t < 3 ? seq(...motion('left'))(s, t) : p1After(s, t)),
    p2,
    ticks,
  );

/** Camina hacia `dir` recién cuando ya hay una mancha (antes, la botella le pegaría). */
const alPisar =
  (dir: 'left' | 'right'): Policy =>
  (s) =>
    (s.hazards ?? []).length > 0 ? mkInput({ [dir]: true }) : NEUTRAL_INPUT;

describe('S6/D2: la mancha de cerveza', () => {
  it('si no le pega a nadie, toca el piso, desaparece y deja una mancha 180 ticks', () => {
    const r = conMancha(N, N, 300);
    const spawn = r.all.find((e) => e.type === 'hazard_spawn');
    expect(spawn).toMatchObject({ player: 1 });
    expect(r.all.some((e) => e.type === 'prop_hit')).toBe(false);
    const conMancha_ = r.states.filter((s) => (s.hazards ?? []).length > 0);
    expect(conMancha_.length).toBe(HAZARD_TICKS);
    expect(HAZARD_TICKS).toBe(180);
    const first = conMancha_[0]!.hazards![0]!;
    expect(first).toMatchObject({ id: spawn!.prop, kind: 'cerveza', ticksLeft: 180 });
    expect(first.halfWidth).toBeCloseTo(0.45, 6);
    expect(conMancha_[0]!.props!.find((p) => p.kind === 'botella')!.state).toBe('gone');
    expect(r.s.hazards).toEqual([]);
  });

  it('el rival que la pisa se resbala: `slip`, al piso y sin daño', () => {
    const r = conMancha(alPisar('left'), N, 200);
    const slip = r.all.find((e) => e.type === 'slip');
    expect(slip).toMatchObject({ target: 2 });
    const i = r.states.findIndex((s) => s.events.some((e) => e.type === 'slip'));
    expect(r.states[i]!.p2.state).toBe('knockdown');
    expect(r.states[i]!.p2.health).toBe(r.states[i]!.p2.maxHealth);
    expect(r.all.filter((e) => e.type === 'slip')).toHaveLength(1);
  });

  it('el que la tiró también se resbala', () => {
    const r = conMancha(N, alPisar('right'), 200);
    expect(r.all.find((e) => e.type === 'slip')).toMatchObject({ target: 1 });
  });

  it('sin loop: al levantarse arriba de la mancha no se vuelve a caer; si sale y entra, sí', () => {
    // Juan entra a la mancha, se cae, se levanta encima (quieto), sale a la derecha y vuelve.
    let fase: 'entrar' | 'quieto' | 'salir' | 'volver' = 'entrar';
    let quieto = 0;
    const p2: Policy = (s) => {
      if (fase === 'entrar') {
        if (s.p2.state === 'knockdown') fase = 'quieto';
        return alPisar('left')(s, 0);
      }
      if (fase === 'quieto') {
        if (s.p2.state === 'idle') quieto += 1;
        if (quieto > 20) fase = 'salir';
        return NEUTRAL_INPUT;
      }
      const h = s.hazards![0];
      if (fase === 'salir') {
        if (h && s.p2.x > h.x + h.halfWidth + 0.6) fase = 'volver';
        return mkInput({ right: true });
      }
      return mkInput({ left: true });
    };
    const r = conMancha(p2, N, 230);
    const slips = r.states.filter((s) => s.events.some((e) => e.type === 'slip'));
    expect(slips).toHaveLength(2);
    // Entre las dos caídas pasó por idle encima de la mancha sin resbalarse.
    expect(quieto).toBeGreaterThan(20);
  });

  it('el rival le puede pegar en el piso con un golpe bajo, una sola vez por resbalón', () => {
    // Thiago (p1) se acerca a la mancha; recién ahí Juan (p2) la pisa y se cae (y no toca nada
    // más, así se levanta normal). Thiago salta por encima de la mancha y le tira la patada baja.
    const listo = (s: MatchState): boolean => {
      const h = s.hazards?.[0];
      return h !== undefined && s.p1.x >= h.x - h.halfWidth - 1.0;
    };
    let cayó = false;
    const p2: Policy = (s) => {
      if (s.p2.state === 'knockdown') cayó = true;
      return !cayó && listo(s) ? mkInput({ left: true }) : NEUTRAL_INPUT;
    };
    let saltó = false;
    const p1: Policy = (s) => {
      const h = s.hazards?.[0];
      if (!h) return NEUTRAL_INPUT;
      if (!listo(s)) return mkInput({ right: true });
      if (s.p2.state !== 'knockdown' && !saltó) return NEUTRAL_INPUT;
      if (!saltó) {
        saltó = true;
        return mkInput({ up: true, right: true });
      }
      if (s.p1.y > 0 || s.p1.state === 'attack') return mkInput({ up: s.p1.vy > 0 });
      return mkInput({ down: true, kickLight: s.tick % 2 === 0 });
    };
    const r = conMancha(p2, p1, 260);
    const slipAt = r.states.findIndex((s) => s.events.some((e) => e.type === 'slip'));
    const otg = r.states.find(
      (s, i) =>
        i > slipAt &&
        s.events.some((e) => e.type === 'hit' && e.target === 2 && e.slot === 'crouch_kick'),
    );
    expect(otg).toBeDefined();
    expect(otg!.p2.state).toBe('knockdown');
    expect(otg!.p2.health).toBeLessThan(otg!.p2.maxHealth);
    // Un solo golpe en el piso por resbalón (el rival ya estaba tirado antes del golpe).
    const enElPiso = r.states.filter(
      (s, i) =>
        i > 0 &&
        r.states[i - 1]!.p2.state === 'knockdown' &&
        s.events.some((e) => e.type === 'hit' && e.target === 2),
    );
    expect(enElPiso).toHaveLength(1);
  });

  it('una caída normal (sin mancha) sigue siendo invulnerable en el piso', () => {
    // Thiago barre a Juan (crouch_kick tira) y le sigue tirando patadas bajas.
    const r = run(
      createMatch(thiagoJuan(), { startDistance: 1.4 }),
      (s, t) => mkInput({ down: true, kickLight: t % 2 === 0 && s.p1.state !== 'attack' }),
      N,
      90,
    );
    const hits = r.all.filter((e) => e.type === 'hit' && e.target === 2);
    expect(hits.length).toBeGreaterThan(0);
    const down = r.states.findIndex((s) => s.p2.state === 'knockdown');
    expect(down).toBeGreaterThanOrEqual(0);
    const enElPiso = r.states.filter(
      (s, i) => i > down && s.p2.state === 'knockdown' && s.events.some((e) => e.type === 'hit'),
    );
    expect(enElPiso).toHaveLength(0);
  });

  it('nuevo round: sin manchas ni botellas', () => {
    const r = conMancha(N, N, 200, { roundSeconds: 1.5 });
    expect(r.states.some((s) => (s.hazards ?? []).length > 0)).toBe(true);
    expect(r.s.round).toBe(2);
    expect(r.s.hazards).toEqual([]);
    expect(r.s.props!.some((p) => p.kind === 'botella')).toBe(false);
  });

  it('en práctica funciona igual', () => {
    const r = conMancha(alPisar('left'), N, 200, { practice: true });
    expect(r.all.some((e) => e.type === 'hazard_spawn')).toBe(true);
    expect(r.all.some((e) => e.type === 'slip')).toBe(true);
  });

  it('determinístico: la misma secuencia da el mismo estado', () => {
    const a = conMancha(alPisar('left'), alPisar('right'), 220);
    const b = conMancha(alPisar('left'), alPisar('right'), 220);
    expect(JSON.stringify(a.states)).toBe(JSON.stringify(b.states));
  });
});

describe('prioridad entre secuencias (S4/D1)', () => {
  it('gana la secuencia más larga; ↓ → y ↓ ← no se pisan', () => {
    const extra = { ...FIXTURE.attacks.special };
    const d: FighterDefinition = {
      ...FIXTURE,
      specialInput: { motion: ['down', 'forward'], button: 'punch' },
      extraSpecials: [
        {
          id: 'largo',
          input: { motion: ['back', 'down', 'forward'], button: 'punch' },
          attack: extra,
        },
        { id: 'atras', input: { motion: ['down', 'back'], button: 'punch' }, attack: extra },
      ],
    };
    const go = (...frames: Partial<InputFrame>[]) =>
      run(
        createMatch({ p1: d, p2: FIXTURE }, { startDistance: 4 }),
        seq(...frames),
        N,
        frames.length,
      ).s.p1.specialId;
    expect(
      go(
        { left: true },
        { down: true },
        { down: true, right: true },
        { right: true, punchLight: true },
      ),
    ).toBe('largo');
    expect(go(...motion('right'))).toBe('special');
    expect(go(...motion('left'))).toBe('atras');
  });
});
