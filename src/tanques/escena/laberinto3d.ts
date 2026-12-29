/**
 * El laberinto en 3D. Está partido en cuatro zonas de distinto color, y atrás de cada esquina hay algo gigante que
 * se ve por arriba de las paredes: con eso y el radar uno sabe dónde está sin mirar desde arriba.
 */
import { Obra } from '../../carreras/escena/obra';
import { CELDA, GROSOR } from '../motor/constantes';
import type { Laberinto } from '../motor/laberinto';
import { ALTO_PARED } from './camara';

export interface Zona {
  nombre: string;
  color: string;
  piso: readonly [string, string];
  pared: string;
}

/** En orden: (-x, -z), (+x, -z), (-x, +z) y (+x, +z). */
export const ZONAS: readonly Zona[] = [
  { nombre: 'el mate', color: '#4fc46a', piso: ['#8b9a8b', '#96a596'], pared: '#d5e3d5' },
  { nombre: 'el termo', color: '#3f9fe8', piso: ['#8895a4', '#93a0af'], pared: '#d3dfec' },
  { nombre: 'el Obelisco', color: '#ff9430', piso: ['#a39a8b', '#aea596'], pared: '#ece0d0' },
  { nombre: 'el monitor', color: '#f0609f', piso: ['#9f9098', '#aa9ba3'], pared: '#ecd8e2' },
];

export const zonaDe = (lab: Laberinto, x: number, z: number): number =>
  (x > lab.ancho / 2 ? 1 : 0) + (z > lab.largo / 2 ? 2 : 0);

const ZOCALO = '#4b5162';
const JUNTA = '#8b92a3';
export const PASTO = '#6d9a58';

/** Todo lo que no se mueve, en unas pocas mallas. */
export function levantarLaberinto(lab: Laberinto, { arboles = true } = {}) {
  const o = new Obra();
  const { ancho, largo, cols, filas, norte, oeste } = lab;
  for (let f = 0; f < filas; f++)
    for (let c = 0; c < cols; c++) {
      const [x, z] = [(c + 0.5) * CELDA, (f + 0.5) * CELDA];
      const { piso } = ZONAS[zonaDe(lab, x, z)]!;
      o.caja([x, -0.05, z], [CELDA, 0.1, CELDA], piso[(f + c) % 2]!);
    }
  /** Un tramo de una celda, acostado sobre x o parado sobre z. */
  const tramo = (x: number, z: number, parado: boolean) => {
    const { color, pared } = ZONAS[zonaDe(lab, x, z)]!;
    o.en([x, 0, z], parado ? Math.PI / 2 : 0, () => {
      o.bloque([0, 0, 0], [CELDA, ALTO_PARED, GROSOR], pared);
      o.bloque([0, 0, 0], [CELDA, 0.42, GROSOR + 0.08], ZOCALO);
      o.bloque([0, ALTO_PARED - 0.42, 0], [CELDA, 0.44, GROSOR + 0.08], color);
      for (const k of [-1, 1])
        o.bloque([k, 0.4, 0], [0.06, ALTO_PARED - 0.8, GROSOR + 0.04], JUNTA);
    });
  };
  norte.forEach((fila, f) =>
    fila.forEach((hay, c) => hay && tramo((c + 0.5) * CELDA, f * CELDA, false)),
  );
  oeste.forEach((fila, f) =>
    fila.forEach((hay, c) => hay && tramo(c * CELDA, (f + 0.5) * CELDA, true)),
  );
  // Un poste donde se juntan: tapa las esquinas y ayuda a ver dónde termina cada pared.
  const lado = GROSOR + 0.16;
  for (let f = 0; f <= filas; f++)
    for (let c = 0; c <= cols; c++) {
      const hay = norte[f]![c] || norte[f]![c - 1] || oeste[f]?.[c] || oeste[f - 1]?.[c];
      if (hay) o.bloque([c * CELDA, 0, f * CELDA], [lado, ALTO_PARED + 0.12, lado], ZOCALO);
    }
  gigantes(o, ancho, largo);
  if (arboles) plantar(o, ancho, largo);
  return o.terminar();
}

function gigantes(o: Obra, ancho: number, largo: number): void {
  const lejos = 9;
  const esquinas = [
    [-lejos, -lejos],
    [ancho + lejos, -lejos],
    [-lejos, largo + lejos],
    [ancho + lejos, largo + lejos],
  ] as const;
  const cosas = [mate, termo, obelisco, monitor];
  esquinas.forEach(([x, z], i) => {
    // Mirando al medio.
    const giro = Math.atan2(ancho / 2 - x, largo / 2 - z);
    o.en([x, 0, z], giro, () => {
      o.cilindro([0, 0.3, 0], 5, 5.4, 0.6, ZONAS[i]!.color, 20);
      cosas[i]!(o, ZONAS[i]!.color);
    });
  });
}

/** Árboles alrededor, para la vista de arriba. */
function plantar(o: Obra, ancho: number, largo: number): void {
  let k = 0;
  const arbol = (x: number, z: number) => {
    const alto = 2 + (k % 3) * 0.5;
    o.cilindro([x, alto / 2, z], 0.25, 0.35, alto, '#6e4c30', 6);
    o.bocha([x, alto + 1.1, z], 1.5 + (k++ % 4) * 0.2, k % 2 ? '#4f8a3f' : '#5e9a48');
  };
  for (let x = 6; x < ancho - 4; x += 11) {
    arbol(x + (x % 3), -7 - (x % 5));
    arbol(x + 3, largo + 7 + (x % 4));
  }
  for (let z = 6; z < largo - 4; z += 11) {
    arbol(-8 - (z % 4), z + (z % 3));
    arbol(ancho + 8 + (z % 5), z);
  }
}

function mate(o: Obra, color: string): void {
  o.esfera([0, 5.2, 0], [4, 4.6, 4], '#8a5229');
  o.cilindro([0, 9.2, 0], 2.7, 2.9, 1, '#c9ccd0', 20);
  o.cilindro([0, 9.6, 0], 2.4, 2.4, 0.5, '#5f8a35', 20);
  o.cilindro([1.1, 12, 0], 0.22, 0.22, 7, '#d8dbe0', 8, [0, 0, -0.35]);
  o.caja([2.9, 15.4, 0], [1.5, 0.4, 0.5], color);
}
function termo(o: Obra, color: string): void {
  o.cilindro([0, 6.2, 0], 2.4, 2.4, 11.2, color, 20);
  for (const y of [1, 11.6]) o.cilindro([0, y, 0], 2.5, 2.5, 0.7, '#c9ccd0', 20);
  o.cilindro([0, 13, 0], 1.5, 2, 2, '#23262c', 16);
  o.cilindro([0, 14.6, 0], 1.7, 1.7, 1.4, '#23262c', 16);
  o.caja([0, 7, 2.7], [0.5, 5, 0.9], '#23262c');
}
function obelisco(o: Obra, color: string): void {
  // Cuatro lados: un cilindro de cuatro caras que se afina.
  o.cilindro([0, 8.5, 0], 1.7, 2.6, 16, '#f1ede2', 4, [0, Math.PI / 4, 0]);
  o.cono([0, 17.6, 0], 1.7, 2.2, '#f1ede2', 4, [0, Math.PI / 4, 0]);
  for (const y of [15, 15.8]) o.caja([0, y, 1.35], [0.5, 0.4, 0.1], '#3a3d43');
  o.caja([0, 1.6, 0], [4.6, 1.4, 4.6], color);
}
function monitor(o: Obra, color: string): void {
  o.caja([0, 3, 0], [1, 5, 0.8], '#3a3d43');
  o.caja([0, 10.5, 0], [13, 8.6, 0.8], '#23262c');
  o.caja([0, 10.7, 0.45], [12, 7.4, 0.1], color);
  // Un </> a bloques.
  const blanco = '#fff4fa';
  for (const s of [1, -1]) {
    o.caja([s * 3.6, 11.5, 0.55], [2.4, 0.6, 0.1], blanco, [0, 0, -s * 0.75]);
    o.caja([s * 3.6, 9.9, 0.55], [2.4, 0.6, 0.1], blanco, [0, 0, s * 0.75]);
  }
  o.caja([0, 10.7, 0.55], [0.6, 4.4, 0.1], blanco, [0, 0, -0.3]);
}
