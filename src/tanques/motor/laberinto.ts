/**
 * El laberinto: se cava uno perfecto, se le sacan casi todos los callejones y se abren rodeos. Sale entero de
 * la semilla y de cuántos juegan, así online cada compu arma el mismo.
 *
 * Va de (0, 0) a (`ancho`, `largo`). La celda `i` es `fila * cols + col`.
 */
import { sortear } from '../../carreras/motor/azar';
import { CALLEJON, CELDA, GROSOR, MAX_TANQUES, RODEOS } from './constantes';

/** Rectángulo visto de arriba, con (x, z) en la esquina de menos coordenadas. */
export interface Pared {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
}

export interface Laberinto {
  readonly semilla: number;
  readonly cuantos: number;
  readonly cols: number;
  readonly filas: number;
  readonly ancho: number;
  readonly largo: number;
  /** `norte[f][c]`: hay pared del lado de -z de la celda; `oeste[f][c]`, del lado de -x. */
  readonly norte: readonly (readonly boolean[])[];
  readonly oeste: readonly (readonly boolean[])[];
  readonly paredes: readonly Pared[];
  /** Las paredes que puede tocar algo que está en cada celda: mirar todas sería lento. */
  readonly cerca: readonly (readonly Pared[])[];
  /** Pasos por los pasillos desde una celda a las demás, ya calculados (`pasosDesde`). */
  readonly pasos: Map<number, Int16Array>;
}

/** Crece con los que juegan: de 7 × 5 para dos a 12 × 8 para ocho. */
export function medidasPara(cuantos: number): { cols: number; filas: number } {
  const k = Math.max(2, Math.min(MAX_TANQUES, cuantos));
  return { cols: 5 + Math.ceil(k * 0.85), filas: 4 + Math.ceil(k / 2) };
}

const hechos = new Map<string, Laberinto>();

/** El de esa semilla. Los últimos quedan guardados: lo confirmado y lo que se ve usan el mismo. */
export function laberintoDe(semilla: number, cuantos: number): Laberinto {
  const clave = `${semilla}|${cuantos}`;
  let lab = hechos.get(clave);
  if (!lab) {
    lab = cavar(semilla, cuantos);
    hechos.set(clave, lab);
    if (hechos.size > 12) hechos.delete(hechos.keys().next().value!);
  }
  return lab;
}

function cavar(semilla: number, cuantos: number): Laberinto {
  const azar = { azar: semilla };
  const al = (n: number) => Math.floor(sortear(azar) * n);
  const { cols, filas } = medidasPara(cuantos);
  const norte = Array.from({ length: filas + 1 }, () => Array<boolean>(cols).fill(true));
  const oeste = Array.from({ length: filas }, () => Array<boolean>(cols + 1).fill(true));
  /** Las cuatro paredes de una celda que dan a otra: qué celda es y cómo se saca. */
  const salidas = (f: number, c: number) => [
    ...(f > 0 ? [{ f: f - 1, c, de: norte[f]!, i: c }] : []),
    ...(f < filas - 1 ? [{ f: f + 1, c, de: norte[f + 1]!, i: c }] : []),
    ...(c > 0 ? [{ f, c: c - 1, de: oeste[f]!, i: c }] : []),
    ...(c < cols - 1 ? [{ f, c: c + 1, de: oeste[f]!, i: c + 1 }] : []),
  ];

  const visto = Array<boolean>(cols * filas).fill(false);
  const camino = [{ f: al(filas), c: al(cols) }];
  visto[camino[0]!.f * cols + camino[0]!.c] = true;
  while (camino.length) {
    const aca = camino.at(-1)!;
    const libres = salidas(aca.f, aca.c).filter((s) => !visto[s.f * cols + s.c]);
    if (!libres.length) {
      camino.pop();
      continue;
    }
    const s = libres[al(libres.length)]!;
    s.de[s.i] = false;
    visto[s.f * cols + s.c] = true;
    camino.push(s);
  }

  for (let f = 0; f < filas; f++)
    for (let c = 0; c < cols; c++) {
      if (cuantasTiene(norte, oeste, f, c) < 3 || sortear(azar) < CALLEJON) continue;
      const tapadas = salidas(f, c).filter((s) => s.de[s.i]);
      const s = tapadas[al(tapadas.length)];
      if (s) s.de[s.i] = false;
    }
  for (let i = Math.floor(cols * filas * RODEOS); i > 0; i--) {
    const todas = salidas(al(filas), al(cols));
    const s = todas[al(todas.length)]!;
    s.de[s.i] = false;
  }

  const paredes = [...levantar(norte, false), ...levantar(oeste, true)];
  return {
    semilla,
    cuantos,
    cols,
    filas,
    ancho: cols * CELDA,
    largo: filas * CELDA,
    norte,
    oeste,
    paredes,
    cerca: repartir(paredes, cols, filas),
    pasos: new Map(),
  };
}

const cuantasTiene = (
  norte: readonly (readonly boolean[])[],
  oeste: readonly (readonly boolean[])[],
  f: number,
  c: number,
): number =>
  [norte[f]![c], norte[f + 1]![c], oeste[f]![c], oeste[f]![c + 1]].filter(Boolean).length;

/** Las paredes, con los tramos seguidos unidos en una sola: si no, las balas rebotarían en las juntas. */
function levantar(lineas: readonly (readonly boolean[])[], paradas: boolean): Pared[] {
  const salen: Pared[] = [];
  const [n, m] = paradas ? [lineas[0]!.length, lineas.length] : [lineas.length, lineas[0]!.length];
  for (let a = 0; a < n; a++) {
    let desde = -1;
    for (let b = 0; b <= m; b++) {
      const hay = b < m && (paradas ? lineas[b]![a]! : lineas[a]![b]!);
      if (hay && desde < 0) desde = b;
      if (hay || desde < 0) continue;
      const [lejos, corre] = [a * CELDA - GROSOR / 2, desde * CELDA - GROSOR / 2];
      const largo = (b - desde) * CELDA + GROSOR;
      salen.push(
        paradas
          ? { x: lejos, z: corre, w: GROSOR, d: largo }
          : { x: corre, z: lejos, w: largo, d: GROSOR },
      );
      desde = -1;
    }
  }
  return salen;
}

/** Lo más grande que se mueve por el laberinto, con lo que avanza en un tick. */
const MARGEN = 1.6;

function repartir(paredes: readonly Pared[], cols: number, filas: number): Pared[][] {
  return Array.from({ length: cols * filas }, (_, i) => {
    const [x, z] = [(i % cols) * CELDA - MARGEN, Math.floor(i / cols) * CELDA - MARGEN];
    const lado = CELDA + MARGEN * 2;
    return paredes.filter(
      (p) => p.x < x + lado && p.x + p.w > x && p.z < z + lado && p.z + p.d > z,
    );
  });
}

const tope = (v: number, max: number) => Math.max(0, Math.min(max, v));

export const celdaDe = (lab: Laberinto, x: number, z: number): number =>
  tope(Math.floor(z / CELDA), lab.filas - 1) * lab.cols + tope(Math.floor(x / CELDA), lab.cols - 1);

export const centroDe = (lab: Laberinto, celda: number): { x: number; z: number } => ({
  x: ((celda % lab.cols) + 0.5) * CELDA,
  z: (Math.floor(celda / lab.cols) + 0.5) * CELDA,
});

/** Las celdas a las que se puede pasar desde esa. */
export function vecinas(lab: Laberinto, celda: number): number[] {
  const { cols, filas, norte, oeste } = lab;
  const [f, c] = [Math.floor(celda / cols), celda % cols];
  const salen: number[] = [];
  if (f > 0 && !norte[f]![c]) salen.push(celda - cols);
  if (f < filas - 1 && !norte[f + 1]![c]) salen.push(celda + cols);
  if (c > 0 && !oeste[f]![c]) salen.push(celda - 1);
  if (c < cols - 1 && !oeste[f]![c + 1]) salen.push(celda + 1);
  return salen;
}

/** A cuántas celdas está cada una por los pasillos. */
export function pasosDesde(lab: Laberinto, celda: number): Int16Array {
  const previos = lab.pasos.get(celda);
  if (previos) return previos;
  const pasos = new Int16Array(lab.cols * lab.filas).fill(-1);
  pasos[celda] = 0;
  const cola = [celda];
  for (const aca of cola)
    for (const v of vecinas(lab, aca)) {
      if (pasos[v]! >= 0) continue;
      pasos[v] = pasos[aca]! + 1;
      cola.push(v);
    }
  lab.pasos.set(celda, pasos);
  return pasos;
}

export function callejones({ norte, oeste, cols, filas }: Laberinto): number {
  let n = 0;
  for (let f = 0; f < filas; f++)
    for (let c = 0; c < cols; c++) if (cuantasTiene(norte, oeste, f, c) >= 3) n++;
  return n;
}

/** Dónde sale cada uno: lo más separados que se pueda, y mirando a un pasillo. */
export function salidasPara(lab: Laberinto, n: number, azar: { azar: number }) {
  const celdas = Array.from({ length: lab.cols * lab.filas }, (_, i) => i);
  for (let i = celdas.length - 1; i > 0; i--) {
    const j = Math.floor(sortear(azar) * (i + 1));
    [celdas[i], celdas[j]] = [celdas[j]!, celdas[i]!];
  }
  const elegidas: number[] = [];
  const lejos = (celda: number, cuanto: number) =>
    elegidas.every((e) => pasosDesde(lab, e)[celda]! >= cuanto);
  for (let cuanto = lab.cols; elegidas.length < n; cuanto--)
    for (const celda of celdas)
      if (elegidas.length < n && !elegidas.includes(celda) && lejos(celda, cuanto))
        elegidas.push(celda);
  return elegidas.map((celda) => {
    const pasillos = vecinas(lab, celda);
    const otra = centroDe(lab, pasillos[Math.floor(sortear(azar) * pasillos.length)]!);
    const { x, z } = centroDe(lab, celda);
    // Un cuarto de vuelta justo: no hace falta ninguna cuenta con ángulos.
    const rumbo = otra.x > x ? Math.PI / 2 : otra.x < x ? -Math.PI / 2 : otra.z > z ? 0 : Math.PI;
    return { x, z, rumbo };
  });
}
