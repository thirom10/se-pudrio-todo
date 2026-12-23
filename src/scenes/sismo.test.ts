import { describe, expect, it } from 'vitest';
import { DURACION_ONDA, saltoPorOnda, sismoDe, VELOCIDAD_ONDA } from './sismo';

describe('onda expansiva', () => {
  it('sacude fuerte al pegar, se va apagando y termina', () => {
    const golpe = sismoDe(1.2, [0, 0, 0], 0)!;
    const despues = sismoDe(1.2, [0, 0, 0], 30)!;
    expect(golpe.fuerza).toBeCloseTo(1.2);
    expect(despues.fuerza).toBeLessThan(golpe.fuerza / 3);
    expect(despues.radio).toBeCloseTo(30 * VELOCIDAD_ONDA);
    expect(sismoDe(1.2, [0, 0, 0], DURACION_ONDA * 2 + 1)).toBeNull();
    expect(sismoDe(0, [0, 0, 0], 3)).toBeNull();
  });

  it('un papel salta recién cuando le llega la onda, y vuelve al piso', () => {
    const lejos = 3;
    const llega = lejos / VELOCIDAD_ONDA;
    const alto = (t: number) => saltoPorOnda(sismoDe(1, [0, 0, 0], t)!, lejos, 0).y;
    expect(alto(llega - 2)).toBe(0);
    expect(alto(llega + 13)).toBeGreaterThan(0.1);
    expect(alto(llega + 40)).toBe(0);
  });
});
