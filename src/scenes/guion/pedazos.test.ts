import { describe, expect, it } from 'vitest';
import { azar, vuelo } from './pedazos';

describe('pedazos que saltan', () => {
  const papa = { y0: 1.8, piso: 0.05, vy: 0.05, rebote: 0.42, rueda: 30 };

  it('sube, cae, pica y queda en el piso, sin atravesarlo nunca', () => {
    expect(vuelo(papa, 0).y).toBeCloseTo(1.8);
    expect(vuelo(papa, 15).y).toBeGreaterThan(1.8);
    let piques = 0;
    let antes = vuelo(papa, 0);
    let bajando = false;
    for (let t = 1; t < 400; t++) {
      const v = vuelo(papa, t);
      expect(v.y).toBeGreaterThanOrEqual(papa.piso);
      expect(v.avance).toBeGreaterThanOrEqual(antes.avance);
      if (bajando && v.y > antes.y) piques++;
      bajando = v.y < antes.y;
      antes = v;
    }
    expect(piques).toBeGreaterThanOrEqual(2);
    expect(antes.quieto).toBe(true);
    expect(antes.y).toBe(papa.piso);
    // Ya frenó: no sigue rodando para siempre.
    expect(vuelo(papa, 900).avance - vuelo(papa, 800).avance).toBeLessThan(0.01);
  });

  it('la misma semilla da siempre los mismos pedazos', () => {
    const a = azar(7);
    const b = azar(7);
    const lista = [a(), a(), a()];
    expect(lista).toEqual([b(), b(), b()]);
    lista.forEach((x) => expect(x >= 0 && x < 1).toBe(true));
  });
});
