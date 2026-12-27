/** El kart: el mismo chasis para todos, pintado con los colores de cada uno y con su cachivache atrás. */
import type { BufferGeometry } from 'three';
import type { Ficha } from '../../characters/ficha';
import { Obra } from './obra';

export const RUEDAS = [
  { x: 0.62, z: 0.68, r: 0.25, ancho: 0.24, dobla: true },
  { x: -0.62, z: 0.68, r: 0.25, ancho: 0.24, dobla: true },
  { x: 0.66, z: -0.66, r: 0.31, ancho: 0.34, dobla: false },
  { x: -0.66, z: -0.66, r: 0.31, ancho: 0.34, dobla: false },
] as const;

/** Dónde va sentado el piloto. */
export const ASIENTO = [0, 0.3, -0.26] as const;
/** De dónde salen el fuego del turbo y el humo del derrape. */
export const ESCAPES = [
  [0.26, 0.5, -1.12],
  [-0.26, 0.5, -1.12],
] as const;

type Cachivache = (o: Obra, acento: string) => void;

/** Lo que lleva cada uno atrás del asiento. Un personaje nuevo sin entrada acá lleva un alerón. */
const CACHIVACHES: Readonly<Record<string, Cachivache>> = {
  // El barril de su X-ray.
  thiago: (o) => {
    o.cilindro([0, 0.78, -0.86], 0.24, 0.24, 0.62, '#8a5a2e', 14, [0, 0, Math.PI / 2]);
    for (const x of [-0.2, 0, 0.2])
      o.cilindro([x, 0.78, -0.86], 0.255, 0.255, 0.05, '#c9a13b', 14, [0, 0, Math.PI / 2]);
  },
  // La bolsa de papas.
  juan: (o) => {
    o.bocha([0, 0.78, -0.88], [0.32, 0.36, 0.24], '#b08d57');
    o.bocha([0, 1.12, -0.88], [0.13, 0.09, 0.11], '#9a7845', 0);
    for (const [x, z] of [
      [-0.09, -0.84],
      [0.07, -0.9],
      [0.01, -0.8],
    ] as const)
      o.bocha([x, 1.16, z], [0.075, 0.06, 0.06], '#d9b56b');
  },
  // Un cucurucho gigante.
  mateo: (o) => {
    o.cono([0, 0.86, -0.88], 0.2, 0.62, '#d79b53', 12, [Math.PI, 0, 0]);
    o.bocha([0, 1.22, -0.88], 0.23, '#f7e3ef');
    o.bocha([0, 1.45, -0.88], 0.18, '#8a4f33');
    o.esfera([0, 1.64, -0.88], 0.06, '#d3232f');
  },
  // La conservadora con latas.
  workill: (o) => {
    o.caja([0, 0.74, -0.88], [0.72, 0.36, 0.38], '#c3252c');
    o.caja([0, 0.95, -0.88], [0.76, 0.07, 0.42], '#efece4');
    for (const x of [-0.2, 0, 0.2]) {
      o.cilindro([x, 1.06, -0.88], 0.055, 0.055, 0.17, '#d8b23c', 10);
      o.cilindro([x, 1.15, -0.88], 0.045, 0.055, 0.02, '#c9ccd0', 10);
    }
  },
  // La caja de herramientas y la llave fija.
  mariano: (o) => {
    o.caja([0, 0.7, -0.88], [0.66, 0.28, 0.34], '#2553a0');
    o.caja([0, 0.86, -0.88], [0.68, 0.05, 0.36], '#183a75');
    o.caja([0, 0.95, -0.88], [0.3, 0.05, 0.06], '#20242b');
    o.caja([0.24, 1.18, -0.9], [0.07, 0.62, 0.03], '#aeb4bb', [0, 0, -0.35]);
    o.cilindro([0.35, 1.47, -0.9], 0.11, 0.11, 0.035, '#aeb4bb', 8, [Math.PI / 2, 0, 0]);
  },
  // Un parlante y flores.
  esmeralda: (o, acento) => {
    o.caja([0, 0.82, -0.88], [0.5, 0.52, 0.32], '#241a30');
    for (const [y, r] of [
      [0.7, 0.17],
      [0.97, 0.09],
    ] as const) {
      o.cilindro([0, y, -1.05], r, r, 0.03, acento, 16, [Math.PI / 2, 0, 0]);
      o.cilindro([0, y, -1.07], r * 0.45, r * 0.45, 0.03, '#120c18', 12, [Math.PI / 2, 0, 0]);
    }
  },
  // Dos panes y un pescado.
  jesus: (o) => {
    o.caja([0, 0.64, -0.88], [0.7, 0.16, 0.36], '#7b5230');
    for (const x of [-0.17, 0.17]) o.bocha([x, 0.79, -0.86], [0.17, 0.1, 0.12], '#cf9550');
    o.bocha([0, 0.92, -0.9], [0.3, 0.09, 0.07], '#8fa7b5');
    o.cono([0.33, 0.92, -0.9], 0.1, 0.14, '#7d95a4', 4, [0, 0, Math.PI / 2]);
  },
};

const ALERON: Cachivache = (o, acento) => {
  for (const x of [-0.3, 0.3]) o.caja([x, 0.72, -0.98], [0.05, 0.4, 0.08], '#20242b');
  o.caja([0, 0.94, -1], [1.06, 0.05, 0.3], acento, [-0.12, 0, 0]);
};

const OSCURO = '#23262c';
const FIERRO = '#8d939b';

const hechos = new Map<string, BufferGeometry>();

/** Todo el kart menos las ruedas, mirando a +z y con el origen en el piso. */
export function carroceria(ficha: Ficha): BufferGeometry {
  const previa = hechos.get(ficha.id);
  if (previa) return previa;
  const acento = ficha.colores.acento ?? '#ff7b39';
  const o = new Obra();
  // Piso, ejes y paragolpes.
  o.caja([0, 0.21, -0.02], [0.78, 0.08, 1.72], OSCURO);
  for (const { z } of [RUEDAS[0], RUEDAS[2]])
    o.cilindro([0, 0.27, z], 0.045, 0.045, 1.2, FIERRO, 8, [0, 0, Math.PI / 2]);
  o.cilindro([0, 0.27, 1.12], 0.05, 0.05, 1, FIERRO, 8, [0, 0, Math.PI / 2]);
  // Trompa con franja y número de puerto en vez de número de carrera.
  o.caja([0, 0.36, 0.82], [0.62, 0.2, 0.56], acento, [0.16, 0, 0]);
  o.caja([0, 0.47, 0.8], [0.16, 0.02, 0.56], '#f4f1e8', [0.16, 0, 0]);
  o.caja([0, 0.3, 1.1], [0.84, 0.11, 0.16], acento);
  for (const s of [1, -1]) {
    // Pontones, con la toma de aire.
    o.caja([s * 0.5, 0.33, -0.04], [0.24, 0.24, 0.8], acento);
    o.caja([s * 0.5, 0.46, -0.04], [0.18, 0.03, 0.7], '#f4f1e8');
    o.caja([s * 0.5, 0.34, 0.37], [0.18, 0.14, 0.03], OSCURO);
    // Faros.
    o.cilindro([s * 0.22, 0.4, 1.09], 0.065, 0.065, 0.05, '#fff3c4', 12, [Math.PI / 2, 0, 0]);
    // Escapes.
    o.cilindro([s * 0.26, 0.47, -1.02], 0.06, 0.075, 0.26, FIERRO, 10, [-1.35, 0, 0]);
  }
  // Butaca y motor.
  o.caja([0, 0.3, -0.28], [0.56, 0.1, 0.5], '#33373f');
  o.caja([0, 0.56, -0.56], [0.56, 0.5, 0.1], '#33373f', [-0.14, 0, 0]);
  o.caja([0, 0.42, -0.88], [0.62, 0.26, 0.42], OSCURO);
  // Volante, a la altura de las manos.
  o.cilindro([0, 0.66, 0.5], 0.025, 0.025, 0.62, OSCURO, 8, [-0.62, 0, 0]);
  o.cilindro([0, 0.9, 0.34], 0.2, 0.2, 0.04, OSCURO, 16, [-0.62, 0, 0]);
  o.cilindro([0, 0.92, 0.325], 0.07, 0.07, 0.03, acento, 10, [-0.62, 0, 0]);
  (CACHIVACHES[ficha.id] ?? ALERON)(o, acento);
  const g = o.una();
  hechos.set(ficha.id, g);
  return g;
}

let goma: BufferGeometry | null = null;
/** Rueda de radio y ancho 1, con el eje en X. */
export function rueda(): BufferGeometry {
  if (goma) return goma;
  const o = new Obra();
  const acostada = [0, 0, Math.PI / 2] as [number, number, number];
  o.cilindro([0, 0, 0], 1, 1, 1, '#17181b', 16, acostada);
  o.cilindro([0, 0, 0], 0.55, 0.55, 1.04, '#c9ccd0', 10, acostada);
  o.cilindro([0, 0, 0], 0.2, 0.2, 1.1, '#3a3e46', 6, acostada);
  // Un taco claro en la llanta, para que se vea que gira.
  for (const s of [1, -1]) o.caja([s * 0.5, 0.36, 0], [0.08, 0.2, 0.16], '#3a3e46');
  return (goma = o.una());
}
