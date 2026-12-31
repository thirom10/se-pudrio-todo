/** La estación de Monte Grande: la pared del bicicletero, las garitas verdes, el andén y la vía. */
import type { V3 } from '../../../scenes/encuadres';
import { PISO } from '../../escena/cinta';
import { jugador, uno } from '../../escena/calle';
import type { Azar } from '../../escena/calle';
import type { Obra } from '../../escena/obra';
import type { Terreno } from '../../escena/terreno';
import { ANDEN, ESTACION, GARITAS, VIA } from './lugares';

const VERDE = '#1f6b47';
const VERDE_CLARO = '#2f8a5d';
const HORMIGON = '#b5b0a5';
const ROPA = ['#1d3f73', '#cf5426', '#e9e7e1', '#1c1e23', '#8a2f4d', '#e0b23a', '#3d4a3a'];

function garita(o: Obra, pos: V3, r: Azar): void {
  o.en(
    pos,
    Math.PI / 2,
    () => {
      for (const x of [-1.6, 1.6])
        for (const z of [-0.8, 0.8]) o.bloque([x, 0, z], [0.1, 2.5, 0.1], VERDE);
      o.cono([0, 2.95, 0], 2.5, 0.9, VERDE_CLARO, 4, [0, Math.PI / 4, 0]);
      o.bloque([0, 2.42, 0], [3.7, 0.12, 2.3], VERDE);
      o.bloque([0, 0.45, -0.4], [2.4, 0.08, 0.4], VERDE_CLARO);
      o.caja([0, 0.95, -0.62], [2.4, 0.2, 0.06], VERDE_CLARO);
      for (const x of [-0.8, 0.5]) if (r() < 0.8) jugador(o, [x, 0, 0.3], r() - 0.5, uno(r, ROPA));
    },
    1.35,
  );
}

export function estacion(o: Obra, t: Terreno, r: Azar): void {
  const { x, z, largo } = ESTACION;
  for (let k = -largo / 2; k <= largo / 2; k += 4) t.ocupar(x - 1, z + k, 3.4);
  // Pared con pilares, losa y la puerta del medio. Mira a +x, que es donde está la calle.
  o.en([x, PISO, z], Math.PI / 2, () => {
    o.bloque([0, 0, -1.6], [largo, 4.4, 2.4], '#3a3d3f');
    o.bloque([0, 4.4, -1], [largo + 1.6, 0.5, 4.4], '#c4bfb3');
    for (let k = -largo / 2; k <= largo / 2; k += largo / 8)
      o.bloque([k, 0, -0.2], [0.5, 4.4, 0.6], HORMIGON);
    o.bloque([0, 0, -0.1], [largo, 0.7, 0.4], HORMIGON);
    o.bloque([0, 0, 0.1], [6, 4.4, 0.6], HORMIGON);
    o.bloque([0, 0, 0.36], [2.8, 3, 0.2], '#23272a');
    for (const k of [-3.4, 3.4]) o.bloque([k, 4.9, -0.4], [0.2, 1.6, 0.2], '#4a5056');
    o.caja([0, 6.9, -0.4], [11.6, 2.5, 0.24], '#102c52');
    for (const k of [-17, 17]) o.caja([k, 5.7, 0.2], [7, 1.5, 0.24], '#15181c');
  });
  // Andén con techo a un agua y la gente que espera.
  o.bloque([ANDEN.x, PISO, ANDEN.z], [ANDEN.ancho, 1.1, ANDEN.largo], '#a39c90');
  o.caja(
    [ANDEN.x - ANDEN.ancho / 2 + 0.3, PISO + 1.12, ANDEN.z],
    [0.4, 0.04, ANDEN.largo],
    '#f3c623',
  );
  for (let k = -ANDEN.largo / 2 + 6; k < ANDEN.largo / 2; k += 12) {
    o.bloque([ANDEN.x + 0.6, PISO + 1.1, ANDEN.z + k], [0.26, 4, 0.26], VERDE);
    if (r() < 0.8)
      jugador(o, [ANDEN.x - 0.8 + r(), PISO + 1.1, ANDEN.z + k + 3], r() * 6, uno(r, ROPA));
  }
  o.caja(
    [ANDEN.x, PISO + 5.2, ANDEN.z],
    [ANDEN.ancho + 1, 0.22, ANDEN.largo - 6],
    VERDE,
    [0, 0, 0.06],
  );

  // La vía doble: balasto, durmientes, rieles y los postes de la catenaria.
  const medio = VIA.x - VIA.separacion / 2;
  o.bloque([medio, PISO - 0.05, 0], [12, 0.3, VIA.largo], '#7d756a');
  for (const eje of [VIA.x, VIA.x - VIA.separacion]) {
    for (const s of [-0.75, 0.75])
      o.bloque([eje + s, PISO + 0.34, 0], [0.12, 0.16, VIA.largo], '#b9b2aa');
    for (let k = -190; k < 210; k += 2.2)
      o.bloque([eje, PISO + 0.24, k], [2.6, 0.12, 0.42], '#5a4a3c');
    o.caja([eje, PISO + 6.6, 0], [0.04, 0.04, VIA.largo], '#2b2e31');
  }
  for (let k = -300; k <= 320; k += 40) {
    o.bloque([VIA.x - 9, PISO, k], [0.3, 8, 0.3], '#6d7478');
    o.caja([VIA.x - 4, PISO + 7.4, k], [10.4, 0.16, 0.16], '#6d7478');
  }
  t.ocupar(VIA.x, ANDEN.z, 8);
  for (const k of GARITAS) {
    const p = t.costado(0, -1, 0);
    const lugar: V3 = [p.x - 4.4, PISO, k];
    if (!t.libre(lugar[0], k, 2.4)) continue;
    t.ocupar(lugar[0], k, 3);
    garita(o, lugar, r);
  }
}
