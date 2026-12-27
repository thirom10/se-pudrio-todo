import { describe, expect, it } from 'vitest';
import { createAi, type AiDifficulty } from './ai';
import { JUMP_APEX_MIN } from './constants';
import { createMatch, step } from './match';
import { FIXTURE, mkInput, withAttack } from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { FighterSnapshot, InputFrame, InputSource, MatchState } from './types';

const ATTACK_KEYS = ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy', 'grab'] as const;
const defs = { p1: FIXTURE, p2: FIXTURE };

const withFighter = (s: MatchState, p: 1 | 2, over: Partial<FighterSnapshot>): MatchState =>
  p === 1 ? { ...s, p1: { ...s.p1, ...over } } : { ...s, p2: { ...s.p2, ...over } };

/** Corre un match; devuelve estado final y los inputs de cada lado. */
const play = (
  src1: InputSource,
  src2: InputSource,
  ticks: number,
  options: Parameters<typeof createMatch>[1] = {},
): { state: MatchState; in1: InputFrame[]; in2: InputFrame[] } => {
  let state = createMatch(defs, options);
  const in1: InputFrame[] = [];
  const in2: InputFrame[] = [];
  for (let i = 0; i < ticks && state.phase !== 'match_over'; i++) {
    const a = src1(state, 1);
    const b = src2(state, 2);
    in1.push(a);
    in2.push(b);
    state = step(state, a, b);
  }
  return { state, in1, in2 };
};

const idle: InputSource = () => NEUTRAL_INPUT;

describe('createAi', () => {
  it('es determinística con la misma semilla y cambia con otra', () => {
    const run = (seed: number) =>
      play(createAi({ seed }), createAi({ seed: seed + 100 }), 1200, { startDistance: 4 }).in1;
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });

  it('se acerca cuando está lejos', () => {
    const { state } = play(idle, createAi({ seed: 3 }), 120, { startDistance: 6 });
    expect(Math.abs(state.p2.x - state.p1.x)).toBeLessThan(4);
  });

  it('ataca en rango con flancos de subida, sin mantener botones', () => {
    const { in2 } = play(idle, createAi({ seed: 5, difficulty: 'dificil' }), 600, {
      startDistance: 1,
    });
    const presses = in2.filter((f) => ATTACK_KEYS.some((k) => f[k])).length;
    expect(presses).toBeGreaterThan(5);
    for (let i = 1; i < in2.length; i++) {
      for (const k of ATTACK_KEYS) expect(in2[i]![k] && in2[i - 1]![k]).toBe(false);
    }
  });

  const blockRate = (difficulty: AiDifficulty): number => {
    let blocks = 0;
    const runs = 60;
    for (let seed = 0; seed < runs; seed++) {
      const ai = createAi({ seed, difficulty });
      let s = createMatch(defs, { startDistance: 1 });
      // El rival lanza una patada fuerte (lenta) y la IA tiene tiempo de reaccionar.
      let blocked = false;
      for (let t = 0; t < 40; t++) {
        const p1 = t === 0 ? mkInput({ kickHeavy: true }) : NEUTRAL_INPUT;
        const p2 = ai(s, 2);
        if (s.p1.state === 'attack' && p2.block) blocked = true;
        s = step(s, p1, p2);
      }
      if (blocked) blocks++;
    }
    return blocks / runs;
  };

  it('bloquea más seguido en difícil que en fácil', () => {
    const facil = blockRate('facil');
    const dificil = blockRate('dificil');
    expect(dificil).toBeGreaterThan(facil + 0.3);
  });

  it('se agacha y se cubre contra un especial bajo, y de pie contra uno que no lo es', () => {
    const defensas = (level: 'low' | 'mid'): { bajas: number; altas: number } => {
      const p1 = withAttack(FIXTURE, 'special', {
        level,
        frames: { startup: 14, active: 5, recovery: 20 },
        hitboxes: [{ from: 14, to: 18, box: { x: 0.2, y: 0.05, w: 1.2, h: 0.5 } }],
      });
      let bajas = 0;
      let altas = 0;
      for (let seed = 0; seed < 40; seed++) {
        const ai = createAi({ seed, difficulty: 'dificil' });
        let s = createMatch({ p1, p2: FIXTURE }, { startDistance: 1 });
        for (let t = 0; t < 30; t++) {
          const p2 = ai(s, 2);
          if (p2.block && s.p1.attackSlot === 'special') {
            if (p2.down) bajas++;
            else altas++;
          }
          s = step(s, t === 0 ? mkInput({ block: true, kickHeavy: true }) : NEUTRAL_INPUT, p2);
        }
      }
      return { bajas, altas };
    };
    const bajo = defensas('low');
    expect(bajo.bajas).toBeGreaterThan(20);
    expect(bajo.altas).toBe(0);
    const medio = defensas('mid');
    expect(medio.altas).toBeGreaterThan(20);
    expect(medio.bajas).toBe(0);
  });

  it('agacharse quieto ya no la frena: en normal y difícil gana el round', () => {
    for (const difficulty of ['normal', 'dificil'] as const) {
      for (const entrada of [{ down: true }, { down: true, block: true }]) {
        const agachado: InputSource = () => mkInput(entrada);
        const { state } = play(agachado, createAi({ seed: 9, difficulty }), 60 * 60 * 6);
        expect(state.winner).toBe(2);
      }
    }
  });

  it('corre para acercarse, salta entero y corto, y a veces esquiva para atrás', () => {
    const visto = { run: 0, back: 0, side: 1, corto: 0, entero: 0 }; // `side` es de la pelea 3D
    for (let seed = 1; seed <= 6; seed++) {
      const [a, b] = [createAi({ seed }), createAi({ seed: seed + 50, difficulty: 'dificil' })];
      let s = createMatch(defs, { startDistance: 5 });
      let alto = 0;
      for (let t = 0; t < 60 * 90 && s.phase !== 'match_over'; t++) {
        const antes = s.p2;
        s = step(s, a(s, 1), b(s, 2));
        if (s.p2.dash && !antes.dash) visto[s.p2.dash]++;
        alto = s.p2.airborne && s.p2.state !== 'hit' ? Math.max(alto, s.p2.y) : alto;
        if (!s.p2.airborne && alto > 0.5) {
          if (alto >= JUMP_APEX_MIN) visto.entero++;
          else visto.corto++;
          alto = 0;
        }
      }
    }
    for (const [que, veces] of Object.entries(visto)) expect(veces, que).toBeGreaterThan(0);
  });

  it('pega en salto', () => {
    let aereos = 0;
    const ai = createAi({ seed: 6, difficulty: 'dificil' });
    let s = createMatch(defs, { startDistance: 3 });
    for (let t = 0; t < 60 * 60 && s.phase !== 'match_over'; t++) {
      s = step(s, NEUTRAL_INPUT, ai(s, 2));
      if (s.p2.airAttack && s.p2.attackTick === 0) aereos++;
    }
    expect(aereos).toBeGreaterThan(0);
  });

  it('se queda neutral durante una cinemática y tras el KO', () => {
    const base = createMatch(defs, { startDistance: 1 });
    const ai = createAi({ seed: 1, difficulty: 'dificil' });
    const cine: MatchState = {
      ...withFighter(base, 2, { meter: 1 }),
      cinematic: { kind: 'xray', attacker: 1, tick: 3, length: 60 },
    };
    for (let i = 0; i < 30; i++) expect(ai(cine, 2)).toEqual(NEUTRAL_INPUT);
    const ko = withFighter(base, 2, { state: 'ko', health: 0 });
    for (let i = 0; i < 30; i++) expect(ai(ko, 2)).toEqual(NEUTRAL_INPUT);
    const over: MatchState = { ...base, phase: 'match_over' };
    expect(ai(over, 2)).toEqual(NEUTRAL_INPUT);
  });

  it('aprieta K + I en el mismo tick con la barra llena y el rival cerca', () => {
    const base = withFighter(createMatch(defs, { startDistance: 1 }), 2, { meter: 1 });
    const ai = createAi({ seed: 2, difficulty: 'dificil' });
    let found = false;
    for (let i = 0; i < 20 && !found; i++) {
      const f = ai(base, 2);
      if (f.punchHeavy && f.kickHeavy && !f.block) found = true;
    }
    expect(found).toBe(true);
    // Sin barra nunca aprieta los dos juntos.
    const empty = createAi({ seed: 2, difficulty: 'dificil' });
    const s0 = createMatch(defs, { startDistance: 1 });
    for (let i = 0; i < 200; i++) {
      const f = empty(s0, 2);
      expect(f.punchHeavy && f.kickHeavy).toBe(false);
    }
  });

  it('IA contra IA termina el match con ganador dentro del límite', () => {
    const { state } = play(
      createAi({ seed: 11, difficulty: 'dificil' }),
      createAi({ seed: 12, difficulty: 'normal' }),
      60 * 60 * 6,
      { roundSeconds: 99 },
    );
    expect(state.phase).toBe('match_over');
    expect(state.winner).not.toBeNull();
  });

  it('le gana a un rival quieto', () => {
    for (const difficulty of ['facil', 'normal', 'dificil'] as const) {
      const { state } = play(idle, createAi({ seed: 4, difficulty }), 60 * 60 * 6);
      expect(state.phase).toBe('match_over');
      expect(state.winner).toBe(2);
    }
  });
});
