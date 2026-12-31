/** Monte Grande al atardecer: la estación, la plaza del tanque, Alem, la colonia y la avenida. */
import type { V3 } from '../../../scenes/encuadres';
import { azar } from '../../../scenes/guion/pedazos';
import { AUTOS, arbol, auto, bondi, casa, choripanes, cubiertas, uno } from '../../escena/calle';
import type { Azar } from '../../escena/calle';
import { PISO } from '../../escena/cinta';
import { arcoDeLargada, tribuna } from '../../escena/comunes';
import type { Obra } from '../../escena/obra';
import { patasDeCarteles } from '../../escena/patasDeCarteles';
import { Terreno } from '../../escena/terreno';
import type { Pista } from '../../motor/tipos';
import { alem } from './alem';
import { campo } from './campo';
import { CARTELES_MONTE_GRANDE } from './carteles';
import { ALEM, COLONIA } from './datos';
import { estacion } from './estacion';
import { ANTENAS, ARROYO, TANQUE } from './lugares';

const TORRES = ['#c9bda5', '#a9634c', '#d5cfc0', '#9aa7ad', '#c98d6f'];

/** Edificio de departamentos, con algunas luces ya prendidas. */
function torre(o: Obra, [x, y, z]: V3, giro: number, r: Azar): void {
  const pisos = 5 + Math.floor(r() * 7);
  const [w, d] = [10 + r() * 3, 9];
  const color = uno(r, TORRES);
  o.en([x, y, z], giro, () => {
    o.bloque([0, 0, 0], [w, pisos * 3 + 1, d], color);
    o.bloque([w / 4, pisos * 3 + 1, 0], [3, 2.4, 3], '#8b857c');
    for (let p = 0; p < pisos; p++) {
      const alto = p * 3 + 2.4;
      for (const l of [1, -1]) {
        o.caja([0, alto - 1.3, l * (d / 2 + 0.05)], [w + 0.2, 0.22, 0.4], '#e3dccb');
        for (const k of [-1, 0, 1])
          o.caja(
            [k * w * 0.31, alto, l * (d / 2 + 0.03)],
            [w * 0.22, 1.6, 0.1],
            r() < 0.35 ? '#ffd98a' : '#3b4a58',
          );
      }
    }
  });
}

function farola(o: Obra, [x, y, z]: V3): void {
  o.cilindro([x, y + 1.9, z], 0.06, 0.1, 3.8, '#1f5b41', 8);
  o.cilindro([x, y + 0.25, z], 0.16, 0.24, 0.5, '#1f5b41', 8);
  o.cilindro([x, y + 4.1, z], 0.26, 0.17, 0.5, '#fff0c0', 6);
  o.cono([x, y + 4.5, z], 0.34, 0.3, '#1f5b41', 6);
}

function banco(o: Obra, pos: V3, giro: number): void {
  o.en(pos, giro, () => {
    o.bloque([0, 0.45, 0], [2, 0.09, 0.5], '#8a5a36');
    o.caja([0, 0.9, -0.3], [2, 0.4, 0.07], '#7a4d2d', [-0.2, 0, 0]);
    for (const x of [-0.8, 0.8]) o.bloque([x, 0, 0], [0.08, 0.45, 0.45], '#23262a');
  });
}

/** Palo borracho: panzón, con pinches y flores rosadas. */
function paloBorracho(o: Obra, r: Azar, [x, y, z]: V3): void {
  o.cilindro([x, y + 1.1, z], 0.55, 0.36, 2.2, '#8a8a5c', 9);
  o.cilindro([x, y + 3, z], 0.24, 0.55, 1.8, '#8a8a5c', 9);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const lejos = i ? 1.4 : 0;
    o.bocha(
      [x + Math.cos(a) * lejos, y + 4.6 + r() * 0.8, z + Math.sin(a) * lejos],
      1 + r() * 0.4,
      ['#e58ab4', '#f0a8c8', '#7f9a4a'][i % 3]!,
      1,
      [r() * 3, r() * 3, 0],
    );
  }
}

/** Torre de radio reticulada, a rayas rojas y blancas. */
function antena(o: Obra, [x, y, z]: V3): void {
  const TRAMOS = 11;
  for (let i = 0; i < TRAMOS; i++) {
    const w = 2.6 - i * 0.2;
    const alto = y + i * 3.4 + 1.7;
    const color = i % 2 ? '#f2efe6' : '#c5231d';
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        o.caja([x + (a * w) / 2, alto, z + (b * w) / 2], [0.14, 3.5, 0.14], color);
    for (const s of [1, -1]) {
      o.caja([x, alto, z + (s * w) / 2], [0.08, Math.hypot(3.4, w), 0.08], color, [
        0,
        0,
        s * Math.atan2(w, 3.4),
      ]);
      o.caja([x + (s * w) / 2, alto, z], [0.08, Math.hypot(3.4, w), 0.08], color, [
        s * Math.atan2(w, 3.4),
        0,
        0,
      ]);
    }
  }
}

/** La plaza de los Fundadores, alrededor del tanque: senderos, bancos, farolas y los juegos. */
function plaza(o: Obra, t: Terreno, r: Azar): void {
  const { x, z } = TANQUE;
  o.cilindro([x, PISO + 0.03, z], 15, 15, 0.06, '#c9c2b4', 40);
  for (let i = 0; i < 4; i++)
    o.caja([x, PISO + 0.03, z], [3, 0.05, 60], '#c9c2b4', [0, (i * Math.PI) / 4, 0]);
  o.cilindro([x, PISO + 0.2, z], 6.2, 6.6, 0.4, '#9b968b', 30);
  t.ocupar(x, z, 7.5);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13;
    const p: V3 = [x + Math.cos(a) * 14, PISO, z + Math.sin(a) * 14];
    if (i % 2) farola(o, p);
    else banco(o, p, Math.atan2(Math.cos(a), Math.sin(a)));
    t.ocupar(p[0], p[2], 1);
  }
  // Los juegos: tobogán, hamacas y el que se trabó en la punta.
  t.poner(x + 4, z + 24, 4, ([px, py, pz]) =>
    o.en([px, py, pz], 0.4, () => {
      for (const a of [-0.6, 0.6])
        for (const b of [-0.6, 0.6]) o.bloque([a, 0, b], [0.12, 3, 0.12], '#2456a8');
      o.bloque([0, 1.6, 0], [1.4, 0.1, 1.4], '#f0b429');
      o.cono([0, 3.5, 0], 1.3, 0.9, '#c0282f', 4, [0, Math.PI / 4, 0]);
      o.caja([1.8, 0.9, 0], [2.8, 0.1, 0.8], '#f5c22b', [0, 0, -0.62]);
      o.caja([-3, 2.4, 0], [3, 0.12, 0.12], '#c0282f');
      for (const k of [-4.4, -1.6]) o.bloque([k, 0, 0], [0.12, 2.4, 0.12], '#c0282f');
      for (const k of [-3.6, -2.4]) o.caja([k, 0.6, 0], [0.6, 0.06, 0.3], '#23262a');
    }),
  );
  for (let i = 0; i < 24; i++) {
    const a = r() * Math.PI * 2;
    const lejos = 17 + r() * 24;
    const [px, pz] = [x + Math.cos(a) * lejos * 0.62, z + Math.sin(a) * lejos];
    t.poner(px, pz, 1.4, (p) => (r() < 0.4 ? paloBorracho(o, r, p) : arbol(o, r, p)));
  }
}

export function decorarMonteGrande(o: Obra, pista: Pista): void {
  const t = new Terreno(pista);
  const r = azar(1889);
  arcoDeLargada(o, pista, '#a3202a', '#f0c14b');
  patasDeCarteles(o, pista, CARTELES_MONTE_GRANDE);
  for (const c of CARTELES_MONTE_GRANDE) {
    const { x, z } = t.costado(c.s, c.lado, 0.8);
    t.ocupar(x, z, c.tam[0] / 2);
    // Y que nada lo tape de lejos.
    for (const antes of [6, 11]) {
      const p = t.costado(c.s - antes, c.lado, 1.4);
      t.ocupar(p.x, p.z, 1.6);
    }
  }
  estacion(o, t, azar(418));
  // Sin árboles adelante, para que se lea el cartel.
  for (let k = -24; k < 40; k += 4) t.ocupar(-15, k, 3);
  tribuna(o, t, 14, 1, 26, azar(5));
  tribuna(o, t, -20, 1, 22, azar(9));
  plaza(o, t, azar(33));
  alem(o, t, azar(48));
  campo(o, t, azar(1825));
  for (const a of ANTENAS) {
    antena(o, a);
    t.ocupar(a[0], a[2], 3);
  }
  // El arroyo que cruza por abajo de la loma de la avenida.
  o.caja([ARROYO.x, PISO + 0.02, ARROYO.z], [9, 0.03, 200], '#6fa3b8', [0, 0.3, 0]);

  t.alCostado(58, 1, 4, (p, g) => choripanes(o, p, g));
  t.alCostado(690, -1, 4, (p, g) => choripanes(o, p, g));
  t.alCostado(-62, -1, 5.4, (p, g) => o.en(p, g, () => bondi(o)));
  t.alCostado(280, -1, 5.4, (p, g) => o.en(p, g, () => bondi(o)));
  t.alCostado(832, 1, 5.4, (p, g) => o.en(p, g, () => bondi(o)));
  for (const [a, b, l] of [
    [116, 148, -1],
    [180, 210, -1],
    [262, 290, 1],
    [806, 826, 1],
    [866, 900, -1],
  ] as const)
    cubiertas(o, t, a, b, l);

  // Alrededor: torres cerca del centro, casas en la avenida y campo en la colonia.
  const enAlem = (s: number) => s > ALEM.desde - 4 && s < ALEM.hasta + 6;
  const enCampo = (s: number) => s > COLONIA.desde - 16 && s < COLONIA.hasta + 6;
  for (let s = 6; s < pista.largo; s += 21)
    for (const lado of [1, -1] as const)
      if (!enAlem(s) && !enCampo(s) && r() < 0.35)
        t.alCostado(s, lado, 2.3, (p, g) => o.en(p, g, () => auto(o, uno(r, AUTOS), r() < 0.3)));
  for (let s = 108; s < ALEM.hasta + 8; s += 13)
    t.alCostado(s, -1, 7, (p, g) => torre(o, p, g, r), enAlem(s) ? 12 : 3 + r() * 6);
  for (let s = ALEM.desde; s < ALEM.hasta; s += 15)
    t.alCostado(s, 1, 7, (p, g) => torre(o, p, g, r), 12 + r() * 4);
  for (const corrido of [3, 17])
    for (let s = 656; s < pista.largo - 6; s += 10.5)
      for (const lado of [1, -1] as const)
        t.alCostado(s, lado, 5, (p, g) => o.en(p, g, () => casa(o, r)), corrido + r() * 4);
  for (let s = 3; s < pista.largo; s += 8.5)
    for (const lado of [1, -1] as const)
      if (!enAlem(s) && r() < (enCampo(s) ? 0.16 : 0.62))
        t.alCostado(
          s,
          lado,
          1.2,
          (p) => (r() < 0.45 ? paloBorracho(o, r, p) : arbol(o, r, p)),
          0.4 + r() * 5,
        );
}
