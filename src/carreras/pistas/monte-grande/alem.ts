/** La calle Alem: locales pegados de los dos lados y las lucecitas cruzadas de vereda a vereda. */
import { PISO, anchoOcupado } from '../../escena/cinta';
import { jugador, uno } from '../../escena/calle';
import type { Azar } from '../../escena/calle';
import type { Obra } from '../../escena/obra';
import type { Terreno } from '../../escena/terreno';
import { muestraEn, puntoEn } from '../../motor/pista';
import type { Pista } from '../../motor/tipos';
import { ALEM } from './datos';
import { LOCALES } from './carteles';
import { LOCAL } from './lugares';

const FRENTES = ['#e3d6bd', '#c98d6f', '#9db4bd', '#d9c27a', '#cfc8b8', '#b7a0b8', '#a8bf98'];
const TOLDOS = ['#b3262e', '#1f6b47', '#2553a0', '#e0a02a', '#7a2f5a'];
const ROPA = ['#d8372f', '#4cc9f0', '#f2efe6', '#ffd166', '#7a5cff', '#2f6b4a', '#23262c'];

/** Dónde cae cada local: a qué altura de la pista, de qué lado y cuál le toca. */
export function localesDeAlem(): readonly { s: number; lado: 1 | -1; cual: number }[] {
  const lista: { s: number; lado: 1 | -1; cual: number }[] = [];
  let i = 0;
  for (let s = ALEM.desde + 8; s < ALEM.hasta - 2; s += LOCAL.ancho + 0.3, i++) {
    lista.push({ s, lado: 1, cual: i % LOCALES.length });
    lista.push({ s, lado: -1, cual: (i + 5) % LOCALES.length });
  }
  return lista;
}

export function alem(o: Obra, t: Terreno, r: Azar): void {
  localesDeAlem().forEach(({ s, lado }, i) => {
    const { x, z, giro } = t.costado(s, lado, LOCAL.lejos);
    t.ocupar(x - Math.sin(giro) * 4, z - Math.cos(giro) * 4, 4.4);
    o.en([x, PISO, z], giro, () => {
      frente(o, i, r);
      // La gente que salió a comprar justo hoy.
      for (const k of [-2.4, 0.4, 2.8])
        if (r() < 0.42) {
          jugador(o, [k + r(), 0, 0.75], (r() - 0.5) * 2.4, uno(r, ROPA));
          if (r() < 0.6) o.bloque([k + r() + 0.45, 0.35, 0.8], [0.34, 0.42, 0.16], uno(r, TOLDOS));
        }
    });
  });
  // Los postes de las luces, y canteros entre medio.
  for (const s of guirnaldas())
    for (const lado of [1, -1] as const) {
      const { x, z } = t.costado(s, lado, 0.35);
      o.cilindro([x, PISO + 3.6, z], 0.08, 0.12, 7.2, '#1f5b41', 8);
      o.cilindro([x, PISO + 0.3, z], 0.3, 0.26, 0.6, '#1f5b41', 8);
    }
}

function frente(o: Obra, i: number, r: Azar): void {
  const { ancho, alto } = LOCAL;
  const pared = FRENTES[(i * 3) % FRENTES.length]!;
  const pisos = 1 + Math.floor(r() * 3);
  const h = alto + pisos * 3;
  o.bloque([0, 0, -4.6], [ancho + 0.3, h, 8], pared);
  o.bloque([0, h, -4.6], [ancho + 0.5, 0.3, 8.3], '#8b857c');
  // Cortina, marquesina y toldo a rayas.
  o.bloque([0, 0, -0.55], [ancho, 0.5, 0.2], '#5d636d');
  o.caja([0, 4, -0.42], [ancho, 1.7, 0.36], '#2a2d33');
  const toldo = uno(r, TOLDOS);
  for (let k = 0; k < 8; k++)
    o.caja(
      [-ancho / 2 + 0.5 + k, 2.98, 0.1],
      [1, 0.09, 1.2],
      k % 2 ? '#f4efe0' : toldo,
      [0.42, 0, 0],
    );
  for (const x of [-ancho / 2 + 0.12, ancho / 2 - 0.12])
    o.bloque([x, 0, -0.5], [0.24, 3.2, 0.3], pared);
  // Departamentos de arriba, con balcón y aire acondicionado.
  for (let p = 0; p < pisos; p++) {
    const y = alto + 1.7 + p * 3;
    for (const x of [-2.3, 2.3]) {
      o.caja([x, y, -0.58], [2.1, 1.9, 0.1], '#f3efe4');
      o.caja([x, y, -0.53], [1.85, 1.65, 0.1], r() < 0.4 ? '#ffd98a' : '#3b4a58');
    }
    if (r() < 0.5) {
      o.caja([-2.3, y - 1, -0.2], [2.6, 0.14, 0.8], '#b9b2a4');
      for (let k = 0; k < 6; k++)
        o.caja([-3.5 + k * 0.48, y - 0.6, 0.16], [0.05, 0.8, 0.05], '#22252b');
      o.caja([-2.3, y - 0.2, 0.16], [2.6, 0.06, 0.06], '#22252b');
    }
    if (r() < 0.6) o.caja([0, y - 0.7, -0.3], [0.8, 0.55, 0.45], '#e8e4da');
  }
}

/** A qué altura de la pista cruza cada guirnalda. */
const guirnaldas = () =>
  Array.from(
    { length: Math.floor((ALEM.hasta - ALEM.desde) / 12) },
    (_, i) => ALEM.desde + 6 + i * 12,
  );

const FOCOS = ['#fff2b8', '#ffd166', '#fff2b8', '#9fe3ff'];

/** Lo que alumbra: las vidrieras y las guirnaldas. */
export function lucesDeAlem(o: Obra, pista: Pista, t: Terreno): void {
  for (const { s, lado, cual } of localesDeAlem()) {
    const { x, z, giro } = t.costado(s, lado, LOCAL.lejos);
    o.en([x, PISO, z], giro, () => {
      o.caja([-1.2, 1.7, -0.5], [4.6, 2.3, 0.06], cual % 3 ? '#ffe2a6' : '#fff4d8');
      o.caja([2.6, 1.5, -0.5], [1.7, 2.7, 0.06], '#d9b27a');
      // Lo que hay en la vidriera, a contraluz.
      for (let k = 0; k < 4; k++)
        o.caja(
          [-2.9 + k * 1.15, 1 + (k % 2) * 0.35, -0.44],
          [0.7, 0.7 + (k % 2) * 0.6, 0.04],
          '#8a5a3c',
        );
      o.caja([-1.2, 1.7, -0.44], [0.08, 2.3, 0.05], '#3a3d43');
    });
  }
  for (const s of guirnaldas()) {
    const p = puntoEn(pista, s, 0);
    const medio = anchoOcupado(muestraEn(pista, s)) + 0.35;
    const FOQUITOS = 15;
    o.en([p.x, PISO, p.z], p.rumbo, () => {
      for (let i = 0; i <= FOQUITOS; i++) {
        const k = (i / FOQUITOS) * 2 - 1;
        const y = 5.8 + k * k * 1.2;
        o.bocha([k * medio, y, 0], 0.19, FOCOS[i % FOCOS.length]!, 0);
        if (i < FOQUITOS) {
          const q = ((i + 1) / FOQUITOS) * 2 - 1;
          const y1 = 5.8 + q * q * 1.2;
          const dx = (q - k) * medio;
          o.caja(
            [((k + q) / 2) * medio, (y + y1) / 2 + 0.16, 0],
            [Math.hypot(dx, y1 - y), 0.04, 0.04],
            '#3a3040',
            [0, 0, Math.atan2(y1 - y, dx)],
          );
        }
      }
    });
  }
}
