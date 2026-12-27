import { describe, expect, it } from 'vitest';
import { angulo, arcoseno, coseno, hipotenusa, seno } from './cuentas';

describe('las cuentas propias', () => {
  const muestras = Array.from({ length: 4001 }, (_, i) => (i - 2000) / 137);
  it('dan lo mismo que las del navegador, salvo el último pelito', () => {
    for (const x of muestras) {
      expect(Math.abs(seno(x) - Math.sin(x))).toBeLessThan(1e-14);
      expect(Math.abs(coseno(x) - Math.cos(x))).toBeLessThan(1e-14);
      for (const y of [-7.3, -1, -0.02, 0, 0.4, 3, 90])
        expect(Math.abs(angulo(y, x) - Math.atan2(y, x || 0))).toBeLessThan(1e-14);
      expect(hipotenusa(x, 3)).toBeCloseTo(Math.hypot(x, 3), 12);
    }
    for (let x = -1; x <= 1; x += 1 / 64)
      expect(Math.abs(arcoseno(x) - Math.asin(x))).toBeLessThan(1e-14);
  });
});
