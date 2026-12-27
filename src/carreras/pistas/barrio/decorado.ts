/** El barrio: casas bajas, árboles, postes con cables, la canchita, el tanque y el bondi. */
import type { V3 } from '../../../scenes/encuadres';
import { azar } from '../../../scenes/guion/pedazos';
import { PISO } from '../../escena/cinta';
import { arcoDeLargada, tribuna } from '../../escena/comunes';
import type { Obra } from '../../escena/obra';
import { Terreno } from '../../escena/terreno';
import type { Pista } from '../../motor/tipos';
import { patasDeCarteles } from '../../escena/patasDeCarteles';
import { CARTELES_BARRIO } from './carteles';

type Azar = () => number;
const uno = <T>(r: Azar, lista: readonly T[]): T => lista[Math.floor(r() * lista.length)]!;

const PAREDES = [
  '#e9d3a5',
  '#d98d6a',
  '#9fc3c9',
  '#e8e2d2',
  '#c9c37e',
  '#d7a3a0',
  '#a8bf98',
  '#f0ead9',
];
const PUERTAS = ['#5b3a24', '#2f4f3a', '#3a3f4a', '#7a2f2a'];
const TEJAS = ['#a4492f', '#8d3f2b', '#b35a3a'];

/** Casa mirando a +z, con el frente en z = 0. */
function casa(o: Obra, r: Azar): void {
  const [w, d] = [7 + r() * 2.5, 6 + r() * 1.5];
  const pisos = r() < 0.28 ? 2 : 1;
  const h = 3.1 * pisos + 0.2;
  const pared = uno(r, PAREDES);
  o.bloque([0, 0, -d / 2], [w, h, d], pared);
  if (r() < 0.5) {
    // Techo de tejas a dos aguas.
    const teja = uno(r, TEJAS);
    for (const s of [1, -1])
      o.caja([0, h + 0.75, -d / 2 + (s * d) / 4], [w + 0.7, 0.16, d / 2 + 0.75], teja, [
        s * 0.42,
        0,
        0,
      ]);
    for (const x of [-w / 2 + 0.1, w / 2 - 0.1])
      o.caja([x, h + 0.35, -d / 2], [0.16, 0.8, d * 0.62], pared);
  } else {
    // Terraza con baranda, tanque de agua y ropa colgada.
    o.bloque([0, h, -0.1], [w, 0.55, 0.2], pared);
    for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) o.bloque([x, h, -d / 2], [0.2, 0.55, d], pared);
    o.cilindro([w / 4, h + 1.1, -d * 0.7], 0.55, 0.6, 1.1, uno(r, ['#2f5f9a', '#d6d3c8']), 12);
    o.bloque([w / 4, h, -d * 0.7], [1, 0.55, 1], '#8f8a80');
    if (r() < 0.6)
      for (let i = 0; i < 4; i++)
        o.caja(
          [-w / 3 + i * 0.75, h + 1.15, -d * 0.45],
          [0.6, 0.7, 0.04],
          uno(r, ['#ffffff', '#4cc9f0', '#f4a03a', '#d9455f']),
        );
  }
  const puerta = (r() < 0.5 ? -1 : 1) * w * 0.27;
  o.bloque([puerta, 0, 0.03], [1.05, 2.15, 0.1], uno(r, PUERTAS));
  o.bloque([puerta, 0, 0.45], [1.6, 0.14, 0.9], '#b9b2a4');
  for (let p = 0; p < pisos; p++) {
    const y = p * 3.1 + 1.65;
    for (const x of p ? [-w * 0.27, w * 0.27] : [-puerta * 0.85]) {
      o.caja([x, y, 0.02], [1.9, 1.35, 0.1], '#f3efe4');
      o.caja([x, y, 0.06], [1.65, 1.1, 0.08], '#33475a');
      // Rejas.
      for (let k = -2; k <= 2; k++) o.caja([x + k * 0.33, y, 0.14], [0.045, 1.25, 0.04], '#22252b');
    }
  }
  // Medidor de luz y el perro que ladra desde el techo.
  o.caja([puerta + 0.95, 1.4, 0.06], [0.32, 0.45, 0.12], '#8b8f94');
  if (pisos === 1 && r() < 0.3)
    perro(o, [-w * 0.3, h + 0.02, -0.7], uno(r, ['#c99a5b', '#2b2521', '#e8e2d6']));
}

function perro(o: Obra, [x, y, z]: V3, color: string): void {
  o.caja([x, y + 0.42, z], [0.26, 0.28, 0.62], color);
  o.caja([x, y + 0.68, z + 0.36], [0.24, 0.24, 0.28], color);
  o.caja([x, y + 0.63, z + 0.54], [0.13, 0.11, 0.14], '#1c1512');
  o.caja([x, y + 0.62, z - 0.36], [0.06, 0.3, 0.06], color, [-0.6, 0, 0]);
  for (const a of [-0.09, 0.09])
    for (const b of [-0.22, 0.22]) o.caja([x + a, y + 0.14, z + b], [0.08, 0.28, 0.08], color);
}

const HOJAS = {
  jacaranda: ['#8f77c9', '#a08ad6', '#7d66b8'],
  paraiso: ['#5e8f3f', '#6fa04a', '#4f7d36'],
  tilo: ['#7fa03f', '#93b24c', '#6c8c35'],
} as const;

function arbol(
  o: Obra,
  r: Azar,
  [x, y, z]: V3,
  especie = uno(r, Object.keys(HOJAS) as (keyof typeof HOJAS)[]),
): void {
  const alto = 2.6 + r() * 1.1;
  o.cilindro([x, y + alto / 2, z], 0.17, 0.27, alto, '#6a4c33', 7);
  const colores = HOJAS[especie];
  const copa = 1.5 + r() * 0.6;
  o.bocha([x, y + alto + copa * 0.55, z], [copa, copa * 0.85, copa], colores[0], 1, [
    0,
    r() * 3,
    0,
  ]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r();
    const lejos = copa * 0.72;
    o.bocha(
      [x + Math.cos(a) * lejos, y + alto + copa * (0.2 + r() * 0.6), z + Math.sin(a) * lejos],
      copa * (0.55 + r() * 0.2),
      colores[1 + (i % 2)]!,
      1,
      [r() * 3, r() * 3, 0],
    );
  }
}

const AUTOS = ['#c8432f', '#e9e5da', '#2f6fae', '#e0b23a', '#3d7a55', '#8c8f96'];

/** Auto viejo y cuadrado, estacionado a lo largo de x. */
function auto(o: Obra, color: string, camioneta = false): void {
  o.caja([0, 0.62, 0], [4, 0.6, 1.6], color);
  if (camioneta) {
    o.caja([0.55, 1.2, 0], [1.4, 0.65, 1.48], color);
    o.caja([-1.15, 0.98, 0], [1.6, 0.14, 1.5], '#3a3d43');
  } else {
    o.caja([-0.2, 1.2, 0], [2.2, 0.62, 1.44], color);
  }
  const cabina = camioneta ? 0.55 : -0.2;
  const largo = camioneta ? 1.1 : 1.9;
  o.caja([cabina, 1.22, 0], [largo, 0.42, 1.5], '#33475a');
  o.caja([cabina, 1.22, 0], [largo + 0.36, 0.42, 1.3], '#33475a');
  for (const x of [-1.25, 1.25])
    for (const z of [-0.74, 0.74])
      o.cilindro([x, 0.34, z], 0.34, 0.34, 0.22, '#17181b', 12, [Math.PI / 2, 0, 0]);
  for (const z of [-0.55, 0.55]) {
    o.caja([2.01, 0.7, z], [0.04, 0.2, 0.3], '#fff2c0');
    o.caja([-2.01, 0.7, z], [0.04, 0.18, 0.26], '#c5231d');
  }
  o.caja([2.04, 0.42, 0], [0.1, 0.14, 1.62], '#b9bcc0');
  o.caja([-2.04, 0.42, 0], [0.1, 0.14, 1.62], '#b9bcc0');
}

/** El bondi: el 404, que nunca lo encontrás. */
function bondi(o: Obra): void {
  o.caja([0, 1.75, 0], [9.6, 2.4, 2.4], '#d9c23a');
  o.caja([0, 1.05, 0], [9.64, 0.5, 2.44], '#a5282f');
  o.caja([0, 3, 0], [9.5, 0.14, 2.3], '#f2eee2');
  for (const z of [-1.21, 1.21])
    for (let i = 0; i < 6; i++) o.caja([-3.6 + i * 1.4, 2.2, z], [1.15, 0.85, 0.04], '#33475a');
  o.caja([4.82, 2.1, 0], [0.04, 1.1, 2], '#33475a');
  o.caja([4.84, 2.82, 0], [0.04, 0.32, 1.5], '#14161a');
  for (const x of [-3, 3])
    for (const z of [-1.1, 1.1])
      o.cilindro([x, 0.5, z], 0.5, 0.5, 0.32, '#17181b', 14, [Math.PI / 2, 0, 0]);
  for (const z of [-0.85, 0.85]) o.caja([4.83, 0.95, z], [0.05, 0.25, 0.4], '#fff2c0');
}

function postes(o: Obra, t: Terreno): void {
  const { largo } = t.pista;
  const CADA = 34;
  const cuantos = Math.floor(largo / CADA);
  let antes: V3 | null = null;
  let primero: V3 | null = null;
  const cable = (a: V3, b: V3) => {
    // Dos tramos que cuelgan un poco.
    const medio: V3 = [(a[0] + b[0]) / 2, a[1] - 0.7, (a[2] + b[2]) / 2];
    for (const [p, q] of [
      [a, medio],
      [medio, b],
    ] as const) {
      const [dx, dy, dz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const l = Math.hypot(dx, dy, dz);
      const plano = Math.hypot(dx, dz);
      for (const alto of [0, -0.35])
        o.en(
          [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + alto, (p[2] + q[2]) / 2],
          Math.atan2(dx, dz),
          () => o.caja([0, 0, 0], [0.04, 0.04, l], '#1a1b1e', [-Math.atan2(dy, plano), 0, 0]),
        );
    }
  };
  for (let i = 0; i < cuantos; i++) {
    const { x, z, giro } = t.costado(8 + i * CADA, 1, 0.7);
    if (!t.libre(x, z, 0.3)) {
      antes = null;
      continue;
    }
    t.ocupar(x, z, 0.5);
    o.cilindro([x, PISO + 3.6, z], 0.11, 0.16, 7.2, '#77654f', 7);
    o.en([x, PISO, z], giro, () => {
      o.caja([0, 6.7, 0], [1.5, 0.1, 0.1], '#77654f');
      o.caja([0, 5.9, 0.75], [0.09, 0.09, 1.5], '#6d7278', [-0.12, 0, 0]);
      o.caja([0, 5.95, 1.5], [0.26, 0.12, 0.5], '#ffe9b0');
    });
    const punta: V3 = [x, PISO + 6.75, z];
    if (antes) cable(antes, punta);
    primero ??= punta;
    antes = punta;
  }
  if (antes && primero) cable(antes, primero);
}

/** La canchita del medio, con los arcos y el picado parado por el paso de los karts. */
function canchita(o: Obra, [x, y, z]: V3, giro: number): void {
  o.en([x, y, z], giro, () => {
    o.caja([0, 0.03, 0], [26, 0.04, 40], '#b08a58');
    for (const s of [1, -1]) {
      o.caja([0, 0.06, s * 19.8], [26, 0.02, 0.18], '#f2efe6');
      o.caja([s * 12.8, 0.06, 0], [0.18, 0.02, 39.6], '#f2efe6');
      for (const p of [-2.6, 2.6]) o.cilindro([p, 1.25, s * 19.6], 0.08, 0.08, 2.5, '#f2efe6', 8);
      o.cilindro([0, 2.5, s * 19.6], 0.08, 0.08, 5.3, '#f2efe6', 8, [0, 0, Math.PI / 2]);
    }
    o.caja([0, 0.06, 0], [26, 0.02, 0.18], '#f2efe6');
    o.esfera([1.4, 0.3, 2], 0.26, '#f7f5ee');
    const equipo = ['#3d8fd1', '#d8372f'];
    for (let i = 0; i < 8; i++)
      jugador(o, [Math.sin(i * 2.4) * 8, 0.04, Math.cos(i * 1.7) * 13], i * 1.3, equipo[i % 2]!);
  });
}

function jugador(o: Obra, pos: V3, giro: number, ropa: string): void {
  o.en(pos, giro, () => {
    for (const x of [-0.11, 0.11]) o.bloque([x, 0, 0], [0.15, 0.8, 0.17], '#23262c');
    o.bloque([0, 0.8, 0], [0.42, 0.55, 0.24], ropa);
    for (const x of [-0.28, 0.28])
      o.caja([x, 1.12, 0.05], [0.12, 0.5, 0.13], '#d9a47c', [-0.3, 0, 0]);
    o.bloque([0, 1.4, 0], [0.25, 0.28, 0.25], '#d9a47c');
    o.bloque([0, 1.62, -0.01], [0.27, 0.09, 0.27], '#2a1d15');
  });
}

/** El tanque de agua que se ve desde cualquier lado. */
function tanque(o: Obra, [x, y, z]: V3): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    o.cilindro([x + Math.cos(a) * 3, y + 6.5, z + Math.sin(a) * 3], 0.32, 0.42, 13, '#c9c2b2', 8);
  }
  o.cilindro([x, y + 6.5, z], 0.9, 0.9, 13, '#bdb6a6', 10);
  o.cilindro([x, y + 13.2, z], 4.6, 3.2, 1.2, '#d8d1c0', 16);
  o.cilindro([x, y + 16, z], 4.6, 4.6, 4.6, '#e6dfcf', 16);
  o.cilindro([x, y + 15.2, z], 4.65, 4.65, 1, '#6fb7dd', 16);
  o.cilindro([x, y + 17.2, z], 4.65, 4.65, 1, '#6fb7dd', 16);
  o.cono([x, y + 19.3, z], 5, 2, '#b35a3a', 16);
}

/** El chulengo, la mesa y los que miran la carrera con un chori en la mano. */
function choripanes(o: Obra, pos: V3, giro: number): void {
  o.en(pos, giro, () => {
    for (const x of [-2, 2])
      for (const z of [-1.3, 1.3]) o.bloque([x, 0, z], [0.1, 2.5, 0.1], '#8b8f94');
    for (let i = 0; i < 6; i++)
      o.caja([-1.9 + i * 0.76, 2.55, 0], [0.76, 0.08, 3.2], i % 2 ? '#f2efe6' : '#d8372f');
    o.cilindro([-0.7, 1, 0.2], 0.45, 0.45, 1.5, '#1c1d20', 14, [0, 0, Math.PI / 2]);
    for (const x of [-1.2, -0.2]) o.bloque([x, 0, 0.2], [0.08, 0.7, 0.5], '#1c1d20');
    for (let i = 0; i < 6; i++)
      o.cilindro([-1.25 + i * 0.22, 1.46, 0.2], 0.05, 0.05, 0.5, '#a5432a', 6, [Math.PI / 2, 0, 0]);
    o.bloque([1.1, 0, 0.7], [1.3, 0.95, 0.7], '#a5713f');
    jugador(o, [-0.7, 0, -0.7], 0, '#f2efe6');
    jugador(o, [1.2, 0, -0.3], 0.2, '#3d7a55');
  });
}

/** Cubiertas apiladas donde más se la ponen. */
function cubiertas(o: Obra, t: Terreno, desde: number, hasta: number, lado: 1 | -1): void {
  for (let s = desde; s <= hasta; s += 1.5) {
    const { x, z } = t.costado(s, lado, 0.1);
    for (let i = 0; i < 3; i++)
      o.cilindro(
        [x, PISO + 0.2 + i * 0.36, z],
        0.52,
        0.52,
        0.32,
        (i + Math.round(s / 1.5)) % 3 ? '#1b1c1f' : '#e9e5da',
        10,
      );
  }
}

export function decorarBarrio(o: Obra, pista: Pista): void {
  const t = new Terreno(pista);
  const r = azar(2024);
  arcoDeLargada(o, pista, '#d8372f', '#f2efe6');
  tribuna(o, t, 14, 1, 24, azar(5));
  tribuna(o, t, -20, 1, 18, azar(9));

  patasDeCarteles(o, pista, CARTELES_BARRIO);
  for (const c of CARTELES_BARRIO) {
    const { x, z } = t.costado(c.s, c.lado, 0.8);
    t.ocupar(x, z, c.tam[0] / 2);
  }

  // Lo que va en un lugar fijo, primero.
  t.poner(-48, 30, 24, (p) => canchita(o, p, 0));
  t.poner(-52, 92, 8, (p) => tanque(o, p));
  t.alCostado(530, 1, 4, (p, g) => choripanes(o, p, g));
  t.alCostado(46, -1, 3, (p, g) => choripanes(o, p, g));
  t.alCostado(300, 1, 5.4, (p, g) => o.en(p, g, () => bondi(o)));
  t.alCostado(655, 1, 5.4, (p, g) => o.en(p, g, () => bondi(o)));
  for (const [a, b, l] of [
    [140, 175, 1],
    [388, 412, 1],
    [478, 505, 1],
    [796, 835, 1],
  ] as const)
    cubiertas(o, t, a, b, l);
  postes(o, t);

  // Autos estacionados contra el cordón, y las casas en fila atrás.
  for (let s = 6; s < pista.largo; s += 23)
    for (const lado of [1, -1] as const)
      if (r() < 0.34)
        t.alCostado(s + r() * 8, lado, 2.3, (p, g) =>
          o.en(p, g, () => auto(o, uno(r, AUTOS), r() < 0.3)),
        );
  for (let s = 0; s < pista.largo; s += 9.5)
    for (const lado of [1, -1] as const)
      if (
        !t.alCostado(
          s,
          lado,
          4.6,
          (p, g) => o.en(p, g, () => o.en([0, 0, 3.4], 0, () => casa(o, r))),
          3.2,
        )
      )
        t.alCostado(s, lado, 1.4, (p) => arbol(o, r, p), 0.4);
  for (let s = 4; s < pista.largo; s += 8)
    for (const lado of [1, -1] as const)
      if (r() < 0.7) t.alCostado(s, lado, 1.1, (p) => arbol(o, r, p), r() * 2);
  // Segunda fila, para que no se vea el fin del mundo.
  for (let s = 0; s < pista.largo; s += 13)
    for (const lado of [1, -1] as const)
      t.alCostado(
        s,
        lado,
        5,
        (p, g) => o.en(p, g + (r() - 0.5) * 0.4, () => casa(o, r)),
        15 + r() * 8,
      );
}
