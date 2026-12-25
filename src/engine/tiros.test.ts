/** Especiales que tiran algo desde la ranura `special` (la llave de Mariano) y con daño y arco propios. */
import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { createMatch, step } from './match';
import { mkInput } from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { EngineEvent, InputFrame, MatchState } from './types';

const def = (id: string) => fichaAFighter(obtenerPersonaje(id)!);
const mariano = obtenerPersonaje('mariano')!;
const LLAVE: Partial<InputFrame>[] = [
  { down: true },
  { down: true, right: true },
  { right: true, punchLight: true },
];
const CASCO: Partial<InputFrame>[] = [
  { down: true },
  { down: true, left: true },
  { left: true, punchLight: true },
];

/** `p1` hace cada secuencia en su tick; `p2` queda con `otro` apretado. */
function correr(
  pasos: Readonly<Record<number, Partial<InputFrame>[]>>,
  { distancia = 3.5, ticks = 90, otro = {} as Partial<InputFrame> } = {},
) {
  let m = createMatch({ p1: def('mariano'), p2: def('juan') }, { startDistance: distancia });
  const estados: MatchState[] = [];
  const eventos: EngineEvent[] = [];
  const entradas = Object.entries(pasos).flatMap(([t, f]) =>
    f.map((e, i) => [Number(t) + i, e] as const),
  );
  for (let t = 0; t < ticks; t++) {
    const e = entradas.find(([cuando]) => cuando === t)?.[1];
    m = step(m, e ? mkInput(e) : NEUTRAL_INPUT, mkInput(otro));
    estados.push(m);
    eventos.push(...m.events);
  }
  return { m, estados, de: (tipo: string) => eventos.filter((e) => e.type === tipo) };
}
const objetos = (m: MatchState, kind: string) => m.props!.filter((p) => p.kind === kind);

describe('la llave de Mariano (↓ → + puño)', () => {
  it('es el especial de la ranura: sale volando y pega con el daño de la ficha', () => {
    const r = correr({ 0: LLAVE });
    expect(r.estados.some((s) => s.p1.specialId === 'special')).toBe(true);
    expect(r.de('prop_throw')).toHaveLength(1);
    expect(r.de('prop_hit')[0]).toMatchObject({
      target: 2,
      quality: 'hit',
      damage: mariano.ataques.special.damage,
    });
    // El cuerpo no pega: solo el objeto.
    expect(r.de('hit')).toHaveLength(0);
    expect(objetos(r.m, 'llave').map((p) => p.state)).toEqual(['gone']);
  });

  it('se puede bloquear, y ahí saca la cuarta parte', () => {
    const r = correr({ 0: LLAVE }, { otro: { block: true } });
    expect(r.de('prop_hit')[0]).toMatchObject({ quality: 'blocked', damage: 2 });
  });

  it('si no pega queda en el piso, y al tirar otra desaparece la anterior', () => {
    // De punta a punta no llega.
    const r = correr({ 0: LLAVE, 80: LLAVE }, { ticks: 170, distancia: 9 });
    const tiradas = r.estados.map(
      (s) => objetos(s, 'llave').filter((p) => p.state !== 'gone').length,
    );
    expect(Math.max(...tiradas)).toBe(1);
    expect(r.de('prop_throw')).toHaveLength(2);
    expect(r.estados[75]!.props!.find((p) => p.kind === 'llave')!.state).toBe('ground');
  });
});

describe('el casco de Mariano (↓ ← + puño)', () => {
  const casco = mariano.especiales![0]!;

  it('sale más lento y más alto que la llave, y pega más', () => {
    const a = correr({ 0: LLAVE });
    const b = correr({ 0: CASCO });
    const alto = (r: typeof a, kind: string) =>
      Math.max(...r.estados.flatMap((s) => objetos(s, kind).map((p) => p.y)));
    const vx = (r: typeof a, kind: string) =>
      Math.max(...r.estados.flatMap((s) => objetos(s, kind).map((p) => Math.abs(p.vx))));
    expect(alto(b, 'casco')).toBeGreaterThan(alto(a, 'llave') + 0.2);
    expect(vx(b, 'casco')).toBeLessThan(vx(a, 'llave'));
    expect(b.de('prop_hit')[0]!.damage).toBe(casco.datos.damage);
    expect(casco.datos.damage).toBeGreaterThan(mariano.ataques.special.damage);
  });
});
