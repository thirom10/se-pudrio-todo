/** Correr, esquivar para atrás y salto corto: dos toques y un toque corto de arriba. */
import { describe, expect, it } from 'vitest';
import {
  BACKDASH_SAFE_TICKS,
  BACKDASH_TICKS,
  DASH_TAP_TICKS,
  HOP_TICKS,
  JUMP_APEX_MIN,
  RUN_MIN_TICKS,
} from './constants';
import { createMatch, step } from './match';
import { FIXTURE, mkInput, withAttack } from './testing/fixtures';
import type { EngineEvent, FighterDefinition, InputFrame, MatchState } from './types';

type Entrada = (t: number, m: MatchState) => Partial<InputFrame>;

function jugar(
  p1: Entrada,
  o: { p2?: Entrada; distancia?: number; ticks?: number; def2?: FighterDefinition } = {},
) {
  let m = createMatch({ p1: FIXTURE, p2: o.def2 ?? FIXTURE }, { startDistance: o.distancia ?? 6 });
  const estados: MatchState[] = [m];
  const eventos: EngineEvent[] = [];
  for (let t = 0; t < (o.ticks ?? 60); t++) {
    m = step(m, mkInput(p1(t, m)), mkInput(o.p2?.(t, m) ?? {}));
    estados.push(m);
    eventos.push(...m.events);
  }
  return { estados, eventos, fin: m };
}

/** Dos toques de una dirección: el segundo empieza en `segundo` y dura hasta `hasta`. */
const dosToques =
  (lado: 'left' | 'right', segundo = 6, hasta = 999): Entrada =>
  (t) => ({ [lado]: t < 3 || (t >= segundo && t < hasta) });

describe('correr', () => {
  it('dos toques hacia adelante corren mientras se mantiene, más rápido que caminando', () => {
    const corre = jugar(dosToques('right'), { ticks: 30 });
    const camina = jugar(() => ({ right: true }), { ticks: 30 });
    expect(corre.fin.p1.dash).toBe('run');
    const paso = (r: typeof corre) => r.estados[30]!.p1.x - r.estados[29]!.p1.x;
    expect(paso(corre)).toBeGreaterThan(paso(camina) * 1.5);
  });

  it('al soltar frena, pero el arranque dura un mínimo', () => {
    const r = jugar(dosToques('right', 6, 7), { ticks: 40 });
    const corriendo = r.estados.filter((s) => s.p1.dash === 'run').length;
    expect(corriendo).toBe(RUN_MIN_TICKS);
    expect(r.fin.p1.state).toBe('idle');
  });

  it('dos toques lentos, o con un agacharse en el medio, no corren', () => {
    const lento = jugar(dosToques('right', DASH_TAP_TICKS + 2), { ticks: 40 });
    expect(lento.estados.some((s) => s.p1.dash)).toBe(false);
    const secuencia = jugar((t) => ({ right: t < 3 || t >= 6, down: t === 4 }), { ticks: 20 });
    expect(secuencia.estados.some((s) => s.p1.dash)).toBe(false);
  });

  it('se puede pegar y saltar desde la corrida', () => {
    const pega = jugar((t, m) => ({ ...dosToques('right')(t, m), punchLight: t === 10 }));
    expect(pega.estados[11]!.p1.attackSlot).toBe('punch_light');
    // Entra con el envión en vez de clavarse.
    expect(pega.estados[14]!.p1.x).toBeGreaterThan(pega.estados[11]!.p1.x + 0.1);
    const salta = jugar((t, m) => ({ ...dosToques('right')(t, m), up: t >= 10 }));
    expect(salta.estados[11]!.p1.state).toBe('jump');
  });

  it('se frena contra el rival en vez de llevarlo puesto', () => {
    const r = jugar(dosToques('right'), { distancia: 1.6, ticks: 30 });
    const choque = r.estados.findIndex((s, i) => i > 8 && s.p1.dash === null);
    expect(choque).toBeGreaterThan(0);
    expect(r.estados.slice(choque).some((s) => s.p1.dash === 'run')).toBe(false);
  });
});

describe('esquivar para atrás', () => {
  it('dos toques para atrás alejan más que caminar y no se puede hacer otra cosa', () => {
    const r = jugar((t, m) => ({ ...dosToques('left', 6, 8)(t, m), punchLight: t === 10 }), {
      ticks: 40,
      distancia: 2,
    });
    const esquivando = r.estados.filter((s) => s.p1.dash === 'back');
    expect(esquivando).toHaveLength(BACKDASH_TICKS);
    expect(esquivando[0]!.p1.x - esquivando.at(-1)!.p1.x).toBeGreaterThan(0.9);
    expect(esquivando.every((s) => s.p1.attackSlot === null)).toBe(true);
  });

  /** p2 tira un golpe larguísimo que está activo en un solo tick: el `activo` del esquive. */
  const golpearEn = (activo: number) => {
    const largo = withAttack(FIXTURE, 'punch_light', {
      frames: { startup: 4, active: 1, recovery: 9 },
      hitboxes: [{ from: 4, to: 4, box: { x: 0, y: 0.5, w: 6, h: 0.8 } }],
    });
    // El esquive arranca en el tick 6 y el golpe conecta 4 ticks después de apretarlo.
    return jugar(dosToques('left', 6, 8), {
      def2: largo,
      distancia: 1.5,
      p2: (t) => ({ punchLight: t === 6 + activo - 4 }),
      ticks: 40,
    }).eventos.filter((e) => e.type === 'hit' || e.type === 'block');
  };

  it('al principio no le pegan y al final sí: no es gratis', () => {
    expect(golpearEn(BACKDASH_SAFE_TICKS - 2)).toHaveLength(0);
    const tarde = golpearEn(BACKDASH_SAFE_TICKS + 4);
    expect(tarde).toHaveLength(1);
    // Mantener atrás en el esquive no bloquea.
    expect(tarde[0]!.type).toBe('hit');
  });

  it('el doble toque hecho mientras bloquea sale al quedar libre', () => {
    const r = jugar((t) => ({ left: t < 14 || (t >= 16 && t < 18) || (t >= 20 && t < 22) }), {
      distancia: 1,
      p2: (t) => ({ punchHeavy: t === 0 }),
      ticks: 60,
    });
    expect(r.eventos.some((e) => e.type === 'block')).toBe(true);
    expect(r.estados.some((s) => s.p1.dash === 'back')).toBe(true);
  });
});

describe('salto corto', () => {
  const alto = (r: ReturnType<typeof jugar>) => Math.max(...r.estados.map((s) => s.p1.y));
  const enElAire = (r: ReturnType<typeof jugar>) => r.estados.filter((s) => s.p1.airborne).length;

  it('un toque corto salta más bajo, cae antes y avanza menos', () => {
    const corto = jugar((t) => ({ up: t < 2, right: t < 2 }));
    const entero = jugar((t) => ({ up: t <= HOP_TICKS, right: t < 2 }));
    expect(alto(entero)).toBeGreaterThanOrEqual(JUMP_APEX_MIN);
    expect(alto(corto)).toBeLessThan(alto(entero) * 0.7);
    expect(enElAire(corto)).toBeLessThan(enElAire(entero) * 0.7);
    expect(corto.fin.p1.x).toBeLessThan(entero.fin.p1.x - 0.7);
  });

  it('da lo mismo soltar en el primer tick que en el tercero', () => {
    const uno = jugar((t) => ({ up: t < 1 }));
    const tres = jugar((t) => ({ up: t < HOP_TICKS - 1 }));
    expect(alto(uno)).toBeCloseTo(alto(tres), 9);
  });

  it('también sale corto si pega apenas despega', () => {
    const r = jugar((t) => ({ up: t < 2, kickLight: t === 1 }));
    expect(alto(r)).toBeLessThan(JUMP_APEX_MIN);
    expect(r.estados.some((s) => s.p1.airAttack)).toBe(true);
  });
});
