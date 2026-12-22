import { describe, expect, it } from 'vitest';
import { MEDIDOR_INICIAL, NIVELES, medir } from './calidad';

const correr = (dt: number, segundos: number, desde = MEDIDOR_INICIAL) => {
  let m = desde;
  for (let t = 0; t < segundos; t += dt) m = medir(m, dt);
  return m;
};

describe('calidad automática', () => {
  it('a 60 fps se queda en el nivel máximo', () => {
    expect(correr(1 / 60, 60).nivel).toBe(0);
  });
  it('a 30 fps baja de a un escalón', () => {
    expect(correr(1 / 30, 2).nivel).toBe(1);
    expect(correr(1 / 30, 3.4).nivel).toBe(2);
  });
  it('un tirón aislado o una pestaña que vuelve no bajan la calidad', () => {
    expect(medir(MEDIDOR_INICIAL, 5)).toEqual(MEDIDOR_INICIAL);
    let m = MEDIDOR_INICIAL;
    for (let i = 0; i < 600; i++) m = medir(m, i % 30 === 0 ? 0.08 : 1 / 60);
    expect(m.nivel).toBe(0);
  });
  it('nunca pasa del último nivel', () => {
    expect(correr(0.1, 120).nivel).toBe(NIVELES.length - 1);
  });
});
