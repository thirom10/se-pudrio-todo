import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CELDA, RADIO } from '../motor/constantes';
import { chocaAlgo, seVen } from '../motor/choques';
import { laberintoDe } from '../motor/laberinto';
import type { Laberinto } from '../motor/laberinto';
import { ALCANCE, proyectar } from '../ui/radar';
import { ALTO_PARED, FOV, lugarAtras, tomaAlrededor, tomaDeArriba, tomaDeTanque } from './camara';
import type { Toma } from './camara';

/** Lugares donde puede estar un tanque, apoyado en las paredes también, mirando para todos lados. */
function* lugares(lab: Laberinto) {
  const paso = CELDA / 6;
  for (let x = RADIO + 0.3; x < lab.ancho; x += paso)
    for (let z = RADIO + 0.3; z < lab.largo; z += paso) {
      if (chocaAlgo(lab, x, z, RADIO)) continue;
      for (let k = 0; k < 12; k++) yield { x, z, rumbo: (k * Math.PI) / 6 + 0.07 };
    }
}
const camara = (t: Toma, aspecto = 16 / 9) => {
  const c = new PerspectiveCamera(FOV, aspecto, 0.1, 400);
  c.position.set(t.x, t.y, t.z);
  c.lookAt(t.mx, t.my, t.mz);
  c.updateMatrixWorld();
  return c;
};
const enPantalla = (c: PerspectiveCamera, x: number, y: number, z: number) =>
  new Vector3(x, y, z).project(c);

describe('la cámara de atrás del tanque', () => {
  it.each([2, 8])('con %i, nunca queda adentro ni del otro lado de una pared', (n) => {
    const lab = laberintoDe(n * 31, n);
    let vistos = 0;
    for (const { x, z, rumbo } of lugares(lab)) {
      // Mirando derecho, bien para arriba y bien para abajo.
      const alza = (vistos % 3) - 1;
      const t = tomaDeTanque(x, z, rumbo, lugarAtras(lab, x, z, rumbo), alza);
      // El plano cercano, a 0.1 y con 16:9, no llega a 0.2 de la cámara.
      if (chocaAlgo(lab, t.x, t.z, 0.2)) expect.fail(`adentro de una pared: ${x}, ${z}, ${rumbo}`);
      if (!seVen(lab, { x, z }, t)) expect.fail(`del otro lado: ${x}, ${z}, ${rumbo}`);
      expect(t.y).toBeLessThan(ALTO_PARED);
      vistos++;
    }
    expect(vistos).toBeGreaterThan(3000);
  });

  it('se ve el piso de adelante y, con lugar, el tanque entero', () => {
    const lab = laberintoDe(5, 4);
    for (const { x, z, rumbo } of lugares(lab)) {
      const lejos = lugarAtras(lab, x, z, rumbo);
      const c = camara(tomaDeTanque(x, z, rumbo, lejos));
      const [dx, dz] = [Math.sin(rumbo), Math.cos(rumbo)];
      const piso = enPantalla(c, x + dx * 6, 0, z + dz * 6);
      expect(Math.abs(piso.x)).toBeLessThan(0.05);
      expect(Math.abs(piso.y)).toBeLessThan(0.95);
      if (lejos < 4) continue;
      // La cabeza del que maneja.
      expect(Math.abs(enPantalla(c, x, 2.7, z).y)).toBeLessThan(0.98);
    }
  });

  it('dando vueltas alrededor del que cayó tampoco se mete en las paredes', () => {
    const lab = laberintoDe(9, 4);
    for (const { x, z, rumbo } of lugares(lab)) {
      const t = tomaAlrededor(lab, x, z, rumbo, 5, 2.7);
      if (chocaAlgo(lab, t.x, t.z, 0.2) || !seVen(lab, { x, z }, t))
        expect.fail(`${x}, ${z}, ${rumbo}`);
    }
  });

  it.each([
    [2, 16 / 9],
    [8, 16 / 9],
    [8, 4 / 3],
    [5, 0.6],
  ])('de arriba entra el laberinto entero: con %i, pantalla de %f', (n, aspecto) => {
    const lab = laberintoDe(3, n);
    const c = camara(tomaDeArriba(lab, aspecto), aspecto);
    for (const x of [0, lab.ancho])
      for (const z of [0, lab.largo]) {
        const p = enPantalla(c, x, ALTO_PARED, z);
        expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(1);
      }
  });
});

describe('el radar', () => {
  it('muestra lo mismo que la cámara: adelante es arriba y la derecha, la derecha', () => {
    const lab = laberintoDe(3, 4);
    const [x, z] = [30, 22];
    for (let rumbo = -3; rumbo < 3; rumbo += 0.4) {
      const c = camara(tomaDeTanque(x, z, rumbo, 5));
      const { a } = proyectar({ x, z, rumbo, entero: false }, lab, 200);
      for (const lado of [-3, 3]) {
        const [px, pz] = [
          x + Math.sin(rumbo) * 8 + Math.cos(rumbo) * lado,
          z + Math.cos(rumbo) * 8 - Math.sin(rumbo) * lado,
        ];
        const [rx, ry] = a(px, pz);
        expect(ry).toBeCloseTo(100 - (8 * 100) / ALCANCE);
        expect(Math.sign(rx - 100)).toBe(Math.sign(enPantalla(c, px, 1, pz).x));
      }
    }
  });

  it('el mapa entero queda como en la vista de arriba', () => {
    const lab = laberintoDe(3, 4);
    const c = camara(tomaDeArriba(lab, 1), 1);
    const { a } = proyectar({ x: 0, z: 0, rumbo: 0, entero: true }, lab, 200);
    for (const x of [0, lab.ancho])
      for (const z of [0, lab.largo]) {
        const [mx, my] = a(x, z);
        const p = enPantalla(c, x, 0, z);
        expect(Math.sign(mx - 100)).toBe(Math.sign(p.x));
        expect(Math.sign(100 - my)).toBe(Math.sign(p.y));
        expect(Math.min(mx, my)).toBeGreaterThan(0);
        expect(Math.max(mx, my)).toBeLessThan(200);
      }
  });
});
