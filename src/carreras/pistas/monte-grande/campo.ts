/** La vieja colonia: el ombú, el rancho, las vacas, el asado y los escoceses que no se volvieron. */
import type { V3 } from '../../../scenes/encuadres';
import { jugador } from '../../escena/calle';
import type { Azar } from '../../escena/calle';
import { PISO } from '../../escena/cinta';
import type { Obra } from '../../escena/obra';
import type { Terreno } from '../../escena/terreno';
import { COLONIA } from './datos';
import { MOLINO, OMBU, RANCHO } from './lugares';

/** Tronco ancho y rugoso, raíces afuera y la copa como un paraguas. */
function ombu(o: Obra, [x, y, z]: V3, r: Azar): void {
  o.cilindro([x, y + 2, z], 1.5, 2.5, 4, '#7d6a52', 9);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    o.cilindro(
      [x + Math.cos(a) * 2.5, y + 0.35, z + Math.sin(a) * 2.5],
      0.3,
      0.85,
      1.5,
      '#6f5d47',
      6,
      [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9],
    );
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    o.cilindro(
      [x + Math.cos(a) * 1.9, y + 5, z + Math.sin(a) * 1.9],
      0.35,
      0.8,
      3.6,
      '#7d6a52',
      6,
      [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7],
    );
  }
  const VERDES = ['#4f7a34', '#5f8c3e', '#43692d'];
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4;
    const lejos = Math.sqrt(i / 22) * 7;
    const radio = 2.2 + r() * 0.9;
    o.bocha(
      [x + Math.cos(a) * lejos, y + 8.4 - lejos * 0.18 + r() * 0.8, z + Math.sin(a) * lejos],
      [radio, radio * 0.62, radio],
      VERDES[i % 3]!,
      1,
      [0, r() * 3, 0],
    );
  }
}

/** Molino de agua sin las aspas, que giran en `Extras`, con el tanque australiano al pie. */
function molino(o: Obra, [x, y, z]: V3): void {
  o.en([x, y, z], 0, () => {
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        o.caja([a * 0.85, 5, b * 0.85], [0.14, 10.2, 0.14], '#a9adb1', [-b * 0.085, 0, a * 0.085]);
    for (let i = 1; i < 6; i++) {
      const w = 2.6 - i * 0.36;
      for (const s of [1, -1]) {
        o.caja([0, i * 1.7, (s * w) / 2], [w, 0.09, 0.09], '#a9adb1');
        o.caja([(s * w) / 2, i * 1.7, 0], [0.09, 0.09, w], '#a9adb1');
      }
    }
    o.cilindro([5, 0.7, 2], 2.6, 2.6, 1.4, '#9aa1a6', 18);
    o.cilindro([5, 1.36, 2], 2.4, 2.4, 0.12, '#5f9fbf', 18);
  });
}

function rancho(o: Obra, [x, y, z]: V3): void {
  o.en([x, y, z], 0.1, () => {
    o.bloque([0, 0, 0], [9, 3, 5.4], '#e6d8bb');
    for (const s of [1, -1])
      o.caja([0, 3.9, s * 1.75], [10.4, 0.45, 4.6], '#a98d4f', [s * 0.52, 0, 0]);
    for (const s of [1, -1]) o.caja([s * 4.4, 3.5, 0], [0.2, 1.6, 3.4], '#e6d8bb');
    o.bloque([0, 0, 2.72], [1.3, 2.2, 0.1], '#5b3a24');
    for (const k of [-2.8, 2.8]) o.caja([k, 1.7, 2.72], [1.2, 1.1, 0.1], '#3a2a1c');
    // Alero con el banco y la guitarra.
    for (const k of [-4.4, 4.4]) o.cilindro([k, 1.2, 4.6], 0.12, 0.14, 2.4, '#7a5a3a', 7);
    o.bloque([-2.6, 0.45, 3.4], [2, 0.12, 0.5], '#8a5f3a');
    o.caja([-1.4, 0.9, 3.4], [0.5, 1.1, 0.16], '#b9702e', [0, 0, 0.3]);
  });
}

function vaca(o: Obra, pos: V3, giro: number, r: Azar): void {
  const [cuero, mancha] = r() < 0.5 ? ['#f0ece2', '#2a2422'] : ['#8a4a2c', '#f0ece2'];
  o.en(pos, giro, () => {
    o.caja([0, 1.15, 0], [0.9, 0.95, 2], cuero);
    o.caja([0.03, 1.3, -0.3], [0.93, 0.6, 0.7], mancha);
    o.caja([0, 1.45, 1.35], [0.5, 0.55, 0.75], mancha);
    o.caja([0, 1.32, 1.78], [0.42, 0.34, 0.2], '#e6b9a4');
    for (const s of [1, -1]) {
      o.caja([s * 0.36, 1.78, 1.2], [0.3, 0.08, 0.12], '#efe6cf');
      for (const k of [-0.75, 0.75]) o.bloque([s * 0.3, 0, k], [0.2, 0.75, 0.22], cuero);
    }
    o.caja([0, 1.1, -1.05], [0.08, 0.9, 0.08], mancha);
  });
}

/** Gaucho con poncho, sombrero y mate. */
function gaucho(o: Obra, pos: V3, giro: number, poncho: string): void {
  o.en(pos, giro, () => {
    for (const x of [-0.17, 0.17]) o.bloque([x, 0, 0], [0.26, 0.8, 0.28], '#efe8d6');
    o.bloque([0, 0.72, 0], [0.74, 0.74, 0.44], poncho);
    o.caja([0, 0.9, 0], [0.76, 0.1, 0.46], '#f0c14b');
    o.bloque([0, 1.44, 0], [0.28, 0.3, 0.28], '#c98f66');
    o.bloque([0, 1.72, 0], [0.74, 0.06, 0.74], '#2a1d15');
    o.bloque([0, 1.76, 0], [0.34, 0.2, 0.34], '#2a1d15');
    o.caja([0.3, 1.2, 0.36], [0.14, 0.14, 0.4], '#c98f66');
    o.bocha([0.3, 1.32, 0.58], 0.11, '#7a4a26', 0);
  });
}

/** El escocés: pollera a cuadros, medias altas y la gaita. */
function escoces(o: Obra, pos: V3, giro: number): void {
  o.en(pos, giro, () => {
    for (const x of [-0.13, 0.13]) {
      o.bloque([x, 0, 0], [0.18, 0.42, 0.2], '#f2efe6');
      o.bloque([x, 0.42, 0], [0.16, 0.2, 0.18], '#eabf9b');
    }
    for (let i = 0; i < 6; i++)
      o.caja([-0.26 + i * 0.104, 0.76, 0], [0.104, 0.42, 0.44], i % 2 ? '#1f4a3a' : '#a3202a');
    o.caja([0, 0.8, 0.23], [0.6, 0.05, 0.02], '#f0c14b');
    o.bloque([0, 0.95, 0], [0.5, 0.55, 0.3], '#22304a');
    o.bloque([0, 1.5, 0], [0.28, 0.3, 0.28], '#eabf9b');
    o.caja([0, 1.56, 0.12], [0.3, 0.2, 0.1], '#c8622a');
    o.bloque([0, 1.8, 0], [0.36, 0.14, 0.4], '#1f4a3a');
    // Gaita.
    o.bocha([0.3, 1.2, 0.26], [0.26, 0.2, 0.2], '#a3202a', 1);
    for (let i = 0; i < 3; i++)
      o.cilindro([0.44 + i * 0.1, 1.75, 0.1], 0.03, 0.04, 1, '#17181b', 6, [0, 0, -0.2 - i * 0.14]);
  });
}

/** Costillar en la cruz, brasas y los que opinan. */
function asado(o: Obra, pos: V3, giro: number): void {
  o.en(pos, giro, () => {
    o.cilindro([0, 0.08, 0], 1.7, 1.8, 0.16, '#3a3430', 14);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const l = 0.3 + (i % 5) * 0.24;
      o.bocha([Math.cos(a) * l, 0.22, Math.sin(a) * l], 0.2, i % 3 ? '#e2561c' : '#5a4a40', 0);
    }
    for (const s of [-1, 1])
      o.en([s * 1.5, 0, 0], s * 0.35, () => {
        o.caja([0, 1.2, 0], [0.09, 2.5, 0.09], '#6d7278', [0, 0, s * 0.2]);
        for (const y of [0.9, 1.9]) o.caja([s * -0.1, y, 0], [1.3, 0.08, 0.08], '#6d7278');
        o.caja([s * -0.1, 1.4, 0.02], [1.1, 1.2, 0.14], '#8f3f22');
        for (let k = 0; k < 5; k++)
          o.caja([s * -0.1 - 0.44 + k * 0.22, 1.4, 0.1], [0.07, 1.1, 0.05], '#d9a06a');
      });
    gaucho(o, [2.9, 0, 1.4], 0.2, '#a3202a');
    gaucho(o, [-2.8, 0, 1.6], -0.3, '#2f4f6a');
    escoces(o, [0.4, 0, 2.4], 0.1);
  });
}

export function campo(o: Obra, t: Terreno, r: Azar): void {
  t.ocupar(OMBU[0], OMBU[2], 6);
  ombu(o, OMBU, r);
  t.poner(MOLINO[0], MOLINO[2], 5, (p) => molino(o, p));
  t.ocupar(RANCHO[0], RANCHO[2], 7);
  rancho(o, RANCHO);
  t.alCostado(561, -1, 4.4, (p, g) => asado(o, p, g));
  t.alCostado(522, -1, 2, (p, g) => {
    escoces(o, p, g);
    gaucho(o, [p[0] + Math.cos(g) * 1.3, p[1], p[2] - Math.sin(g) * 1.3], g, '#7a5a2a');
  });

  // Alambrado de campo del lado de afuera, y las vacas mirando pasar la carrera.
  for (let s = COLONIA.desde + 4; s < COLONIA.hasta; s += 5) {
    const { x, z, giro } = t.costado(s, -1, 5);
    if (!t.libre(x, z, 0.3)) continue;
    t.ocupar(x, z, 0.3);
    o.en([x, PISO, z], giro, () => {
      o.bloque([0, 0, 0], [0.16, 1.5, 0.16], '#7a5a3a');
      for (const y of [0.5, 0.95, 1.35]) o.caja([0, y, 0], [5.6, 0.03, 0.03], '#8b8f94');
    });
  }
  for (let i = 0; i < 26; i++) {
    const s = COLONIA.desde + r() * (COLONIA.hasta - COLONIA.desde);
    t.alCostado(
      s,
      r() < 0.75 ? -1 : 1,
      1.7,
      (p, g) => vaca(o, p, g + (r() - 0.5) * 2, r),
      1 + r() * 26,
    );
  }
  // Fardos y cardos.
  for (let i = 0; i < 16; i++) {
    const s = COLONIA.desde + r() * (COLONIA.hasta - COLONIA.desde);
    t.alCostado(
      s,
      r() < 0.5 ? -1 : 1,
      1.1,
      ([x, y, z], g) =>
        o.cilindro([x, y + 0.95, z], 0.95, 0.95, 1.5, '#d3b04f', 12, [0, g, Math.PI / 2]),
      1 + r() * 12,
    );
  }
  for (let i = 0; i < 6; i++)
    jugador(o, [OMBU[0] - 5 + i * 1.8, OMBU[1], OMBU[2] + 6 + (i % 2)], i, '#efe8d6');
}
