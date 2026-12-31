/** El pasillo de las aulas: se corre por adentro, con techo y claraboyas. */
import { PISO, anchoOcupado } from '../../escena/cinta';
import type { Azar } from '../../escena/calle';
import type { Obra } from '../../escena/obra';
import { Terreno } from '../../escena/terreno';
import { muestraEn, puntoEn } from '../../motor/pista';
import type { Pista } from '../../motor/tipos';
import { alumno } from './gente';
import { PASILLO } from './datos';
import { MODULO, PARED, TECHO } from './lugares';

const FRISO = '#2f7d6b';
const CREMA = '#ece2c6';
const AMARILLO = '#d79f38';
const VIDRIO = '#46565f';
/** Metros que miden las aulas para atrás de la pared. */
const AULA = 7;
const PUERTAS = ['#7a4a2b', '#2b5e95', '#7a4a2b', '#a4493a'];

export function pasillo(o: Obra, t: Terreno, r: Azar): void {
  const { pista } = t;
  let i = 0;
  for (let s = PASILLO.desde + MODULO / 2; s < PASILLO.hasta; s += MODULO, i++) {
    for (const lado of [1, -1] as const) {
      const { x, z, giro } = t.costado(s, lado, PARED);
      t.ocupar(x - Math.sin(giro) * 4, z - Math.cos(giro) * 4, 5);
      o.en([x, PISO, z], giro, () => {
        modulo(o, i, r);
        if (i % 3 === 1) banco(o);
        if (r() < 0.75) alumno(o, [(r() - 0.5) * 2.6, 0, 0.75], (r() - 0.5) * 0.9, r);
      });
    }
    techo(o, pista, s, i);
  }
  // Los arcos de la entrada y la salida.
  for (const s of [PASILLO.desde, PASILLO.hasta]) {
    const p = puntoEn(pista, s, 0);
    const medio = anchoOcupado(muestraEn(pista, s)) + PARED;
    o.en([p.x, PISO, p.z], p.rumbo, () => {
      for (const l of [1, -1]) o.bloque([l * medio, 0, 0], [1.3, TECHO + 1.4, 1.1], AMARILLO);
      o.caja([0, TECHO + 0.7, 0], [medio * 2 + 1.3, 1.7, 1.1], AMARILLO);
      o.caja([0, TECHO + 1.65, 0], [medio * 2 + 1.7, 0.2, 1.4], '#a39c90');
    });
  }
}

/** Cuatro metros de pared con su aula atrás; de a uno, puerta y ventanal. */
function modulo(o: Obra, i: number, r: Azar): void {
  const w = MODULO + 0.4;
  o.bloque([0, 0, -0.15], [w, 1.75, 0.3], FRISO);
  o.bloque([0, 1.75, -0.17], [w, TECHO - 1.75, 0.3], CREMA);
  o.caja([0, 1.78, 0.02], [w, 0.09, 0.06], '#1f5b4d');
  if (i % 2) {
    // Marco del ventanal; el aula va dibujada en `Extras`.
    for (const y of [2.05, 3.95]) o.caja([0, y, 0.05], [3.2, 0.12, 0.12], '#f3efe4');
    for (const x of [-1.55, 0, 1.55]) o.caja([x, 3, 0.05], [0.1, 1.9, 0.12], '#f3efe4');
  } else {
    o.bloque([0, 0, 0.03], [1.7, 2.9, 0.12], '#f3efe4');
    o.bloque([0, 0, 0.08], [1.45, 2.75, 0.1], PUERTAS[(i / 2) % PUERTAS.length]!);
    o.caja([0, 2.1, 0.14], [0.6, 0.7, 0.03], VIDRIO);
    o.caja([0.55, 1.3, 0.16], [0.1, 0.1, 0.08], '#e0b23a');
    // Número de aula y papeles en la cartelera.
    o.caja([0, 3.3, 0.06], [0.9, 0.42, 0.06], '#1c4f8f');
    o.caja([1.45, 2.75, 0.03], [0.9, 1.1, 0.05], '#b98a52');
    for (let k = 0; k < 4; k++)
      o.caja(
        [1.25 + (k % 2) * 0.4, 2.52 + Math.floor(k / 2) * 0.46, 0.07],
        [0.3, 0.36, 0.02],
        ['#ffffff', '#ffe27a', '#9fd3f5', '#ff9ec4'][Math.floor(r() * 4)]!,
        [0, 0, (r() - 0.5) * 0.2],
      );
  }
  // De afuera: el aula entera, con sus ventanas y la banda de arriba.
  o.bloque([0, 0, -0.3 - AULA / 2], [w, TECHO - 1.4, AULA], AMARILLO);
  o.bloque([0, TECHO - 1.4, -0.3 - AULA / 2], [w, 0.22, AULA + 0.5], '#a39c90');
  const fondo = -0.3 - AULA;
  for (const y of [1.9, 4.8]) {
    o.caja([0, y, fondo], [3.1, 1.7, 0.1], '#f3efe4');
    o.caja([0, y, fondo - 0.04], [2.8, 1.45, 0.1], VIDRIO);
    o.caja([0, y, fondo - 0.08], [0.08, 1.5, 0.08], '#f3efe4');
  }
}

/** Losa con una claraboya cada tres módulos: el sol entra a rayas. */
function techo(o: Obra, pista: Pista, s: number, i: number): void {
  const p = puntoEn(pista, s, 0);
  const ancho = (anchoOcupado(muestraEn(pista, s)) + PARED) * 2;
  o.en([p.x, PISO, p.z], p.rumbo, () => {
    o.caja([0, TECHO - 0.25, MODULO / 2], [ancho, 0.5, 0.35], '#cbbf9f');
    if (i % 3 === 2)
      for (const x of [-ancho / 4, 0, ancho / 4])
        o.caja([x, TECHO + 0.1, 0], [0.12, 0.12, MODULO + 0.2], '#8f9aa0');
    else o.caja([0, TECHO + 0.12, 0], [ancho + 0.4, 0.24, MODULO + 0.4], CREMA);
  });
}

function banco(o: Obra): void {
  o.bloque([-1, 0.42, 0.42], [1.5, 0.08, 0.4], '#a5713f');
  for (const x of [-1.6, -0.4]) o.bloque([x, 0, 0.42], [0.08, 0.42, 0.36], '#3a3d43');
}

/** Los tubos: uno siempre titila apagado, como corresponde. */
export function tubosDelPasillo(o: Obra, pista: Pista): void {
  let i = 0;
  for (let s = PASILLO.desde + MODULO / 2; s < PASILLO.hasta; s += MODULO, i++) {
    if (i % 3 === 2 || i === 9) continue;
    const p = puntoEn(pista, s, 0);
    o.en([p.x, PISO, p.z], p.rumbo, () => {
      for (const x of [-4.4, 4.4]) o.caja([x, TECHO - 0.12, 0], [0.32, 0.1, 2.6], '#fffbe6');
    });
  }
}
