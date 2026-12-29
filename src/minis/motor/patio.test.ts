import { describe, expect, it } from 'vitest';
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import { TARIMAS, armarPodio, avanzarPatio, patioVacio, sincronizar } from './patio';

const B: Entrada = { ...QUIETO, b: true, tocoB: true };
const A: Entrada = { ...QUIETO, a: true, tocoA: true };
const DER: Entrada = { ...QUIETO, x: 1 };

describe('el patio', () => {
  it('en la sala entran y salen sin mover a los demás, y sin nacer encima de otro', () => {
    const p = patioVacio();
    sincronizar(p, ['a', 'b', 'c']);
    for (let k = 0; k < 60; k++) avanzarPatio(p, [DER, QUIETO, QUIETO]);
    const { x } = p.gente[0]!;
    sincronizar(p, ['a', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
    expect(p.gente.map((c) => c.id)).toEqual(['a', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
    expect(p.gente[0]!.x).toBe(x);
    for (const [i, c] of p.gente.entries())
      for (const o of p.gente.slice(i + 1))
        expect(Math.hypot(c.x - o.x, c.z - o.z)).toBeGreaterThan(0.3);
  });

  it('el podio: los tres primeros arriba en orden y el resto abajo', () => {
    const p = armarPodio(['a', 'b', 'c', 'd', 'e'], [4, 1, 5, 3, 2], 1);
    for (let k = 0; k < 30; k++) avanzarPatio(p, []);
    const [d, primero, e, tercero, segundo] = p.gente;
    expect(primero!.y).toBeCloseTo(TARIMAS[0]!.alto);
    expect(segundo!.y).toBeCloseTo(TARIMAS[1]!.alto);
    expect(tercero!.y).toBeCloseTo(TARIMAS[2]!.alto);
    expect(d!.y + e!.y).toBe(0);
  });

  it('empujando se baja al que ganó, que queda en el piso un rato y se levanta', () => {
    const p = armarPodio(['a', 'b'], [1, 2], 1);
    const [a, b] = p.gente as [(typeof p.gente)[0], (typeof p.gente)[0]];
    Object.assign(b, { x: a.x - 0.8, z: a.z, y: a.y, rumbo: Math.PI / 2 });
    avanzarPatio(p, [QUIETO, B]);
    expect(a.tumbado).toBeGreaterThan(0);
    for (let k = 0; k < 90; k++) avanzarPatio(p, []);
    expect(a.y).toBeLessThan(TARIMAS[0]!.alto);
    expect(a.tumbado).toBe(0);
  });

  it('a una tarima se sube saltando, no caminando', () => {
    const subir = (saltando: boolean) => {
      const p = armarPodio(['a', 'b', 'c', 'd'], [1, 2, 3, 4], 1);
      const d = p.gente[3]!;
      Object.assign(d, { x: TARIMAS[2]!.x + 2.2, z: TARIMAS[2]!.z });
      Object.assign(p.gente[2]!, { x: -5, z: 2, y: 0 });
      const izq = { ...DER, x: -1 };
      for (let k = 0; k < 55; k++)
        avanzarPatio(p, [QUIETO, QUIETO, QUIETO, saltando && k === 12 ? { ...A, x: -1 } : izq]);
      return d.y;
    };
    expect(subir(false)).toBe(0);
    expect(subir(true)).toBeCloseTo(TARIMAS[2]!.alto);
  });
});
