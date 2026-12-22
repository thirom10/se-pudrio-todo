/**
 * Las estaciones de la radio: temas originales escritos como patrones. Puro, sin audio.
 *
 * Un patrón es un texto con los compases separados por `|` y 16 pasos (semicorcheas) por compás:
 * `.` es silencio, un número son semitonos sobre la tónica y `0+3+7` es un acorde. Las capas de
 * percusión usan `x` (golpe) y `X` (acento). Para sumar una estación alcanza con agregarla acá.
 */
export type Instrumento =
  | 'bombo'
  | 'caja'
  | 'palmas'
  | 'platillo'
  | 'guira'
  | 'conga'
  | 'bajoSucio'
  | 'bajo'
  | 'piano'
  | 'cuadrada'
  | 'colchon'
  | 'organito'
  | 'campana';

export interface Capa {
  toca: Instrumento;
  patron: string;
  /** Octavas sobre la tónica. */
  octava?: number;
  /** Volumen relativo, 1 por defecto. */
  vol?: number;
}

export interface Estacion {
  id: string;
  nombre: string;
  genero: string;
  /** Lo que muestra el dial. */
  dial: string;
  bpm: number;
  /** Ajuste para que todas suenen igual de fuerte. */
  nivel: number;
  /** Frecuencia de la tónica en Hz (octava 0). */
  tonica: number;
  /** Atraso de los pasos impares, 0 a 0,5 de un paso. */
  swing?: number;
  capas: readonly Capa[];
}

export const PASOS = 16;

export const ESTACIONES: readonly Estacion[] = [
  {
    id: 'pudrio',
    nombre: 'Se Pudrió FM',
    genero: 'Metal de oficina',
    dial: '89.1',
    bpm: 132,
    nivel: 0.8,
    tonica: 41.2,
    capas: [
      { toca: 'bombo', patron: 'x.....x.x.x.....' },
      { toca: 'caja', patron: '....X.......X..x' },
      { toca: 'platillo', patron: 'x.X.x.X.x.X.x.X.' },
      {
        toca: 'bajoSucio',
        patron:
          '0 . 0 0 . 0 . 0 1 . 0 . 0 0 . 3 | 0 . 0 0 . 0 . 0 5 . 3 . 1 . 0 . | 0 . 0 0 . 0 . 0 1 . 0 . 0 0 . 3 | 8 . 8 8 . 7 . 7 5 . 3 . 1 1 1 1',
      },
    ],
  },
  {
    id: 'cumbia',
    nombre: 'Cumbia del Deploy',
    genero: 'Cumbia',
    dial: '94.7',
    bpm: 96,
    nivel: 1.3,
    tonica: 55,
    capas: [
      { toca: 'bombo', patron: 'X.......x.......' },
      { toca: 'guira', patron: 'X.xxX.xxX.xxX.xx' },
      { toca: 'conga', patron: '....x.x.....x.xx' },
      {
        toca: 'bajo',
        patron:
          '0 . . . 7 . . . 0 . . . 7 . 3 . | 8 . . . 3 . . . 8 . . . 3 . 5 . | 10 . . . 5 . . . 10 . . . 5 . 7 . | 7 . . . 2 . . . 7 . . . 11 . 7 .',
      },
      {
        toca: 'organito',
        octava: 2,
        vol: 0.8,
        patron:
          '. . 0+3+7 . . . 0+3+7 . . . 0+3+7 . . . 0+3+7 . | . . 0+3+8 . . . 0+3+8 . . . 0+3+8 . . . 0+3+8 . | . . 2+5+10 . . . 2+5+10 . . . 2+5+10 . . . 2+5+10 . | . . 2+7+11 . . . 2+7+11 . . . 2+7+11 . . . 2+7+11 .',
      },
      {
        toca: 'cuadrada',
        octava: 3,
        vol: 0.75,
        patron:
          '7 . . 8 7 . 3 . 0 . . . 3 . 5 . | 8 . . 10 8 . 7 . 3 . . . . . . . | 10 . . 12 10 . 5 . 2 . . . 5 . 7 . | 11 . 7 . 11 . 14 . 12 . 11 . 7 . . .',
      },
    ],
  },
  {
    id: 'lofi',
    nombre: 'Lo-fi para commitear',
    genero: 'Lo-fi',
    dial: '98.3',
    bpm: 78,
    nivel: 1.6,
    tonica: 43.65,
    swing: 0.28,
    capas: [
      { toca: 'bombo', patron: 'X......x..x.....', vol: 0.75 },
      { toca: 'caja', patron: '....x.......x...', vol: 0.55 },
      { toca: 'platillo', patron: 'x.x.x.x.x.x.x.xx', vol: 0.6 },
      {
        toca: 'piano',
        octava: 2,
        patron:
          '0+4+7+11 . . . . . . 4+11 . . . . . . . . | 9+12+16 . . . . . . 12+16 . . . . . . . . | 2+5+9+12 . . . . . . 5+12 . . . . . . . . | 7+11+14+17 . . . . . . 11+17 . . . . 14 . . .',
      },
      {
        toca: 'bajo',
        patron:
          '0 . . . . . . 0 . . 7 . . . . . | 9 . . . . . . 9 . . 4 . . . . . | 2 . . . . . . 2 . . 9 . . . . . | 7 . . . . . . 7 . . 2 . . . 5 .',
      },
      {
        toca: 'campana',
        octava: 3,
        vol: 0.7,
        patron:
          '. . . . 11 . 7 . . . 4 . . . . . | . . . . . . . . 12 . 11 . 9 . . . | . . . . 9 . 5 . . . 12 . . . . . | . . 14 . 11 . . . 7 . . . . . . .',
      },
    ],
  },
  {
    id: 'ochobits',
    nombre: '8 Bits, 0 Bugs',
    genero: 'Chiptune',
    dial: '101.5',
    bpm: 150,
    nivel: 1.3,
    tonica: 49,
    capas: [
      { toca: 'bombo', patron: 'X...x...X...x...' },
      { toca: 'caja', patron: '....x.......x.x.', vol: 0.7 },
      { toca: 'platillo', patron: '..x...x...x...x.', vol: 0.8 },
      {
        toca: 'cuadrada',
        octava: 1,
        patron:
          '0 . 0 12 0 . 0 12 0 . 0 12 0 . 12 . | 8 . 8 20 8 . 8 20 8 . 8 20 8 . 20 . | 3 . 3 15 3 . 3 15 3 . 3 15 3 . 15 . | 10 . 10 22 10 . 10 22 10 . 10 22 10 . 22 .',
      },
      {
        toca: 'cuadrada',
        octava: 3,
        vol: 0.8,
        patron:
          '12 . . 10 12 . 15 . 7 . . . 10 . 12 . | 8 . . 7 8 . 12 . 3 . . . . . 7 . | 10 . . 7 10 . 15 . 19 . . 17 15 . 10 . | 14 . 10 . 14 . 17 . 22 . . . 17 . 14 .',
      },
    ],
  },
  {
    id: 'neon',
    nombre: 'Neón 24/7',
    genero: 'Synthwave',
    dial: '105.9',
    bpm: 108,
    nivel: 0.85,
    tonica: 46.25,
    capas: [
      { toca: 'bombo', patron: 'X...x...X...x...' },
      { toca: 'palmas', patron: '....X.......X...' },
      { toca: 'platillo', patron: '..x...x...x...x.' },
      {
        toca: 'bajoSucio',
        vol: 0.7,
        patron:
          '0 . 0 0 0 . 0 0 0 . 0 0 0 . 12 0 | 8 . 8 8 8 . 8 8 8 . 8 8 8 . 20 8 | 3 . 3 3 3 . 3 3 3 . 3 3 3 . 15 3 | 10 . 10 10 10 . 10 10 10 . 10 10 10 . 22 10',
      },
      {
        toca: 'colchon',
        octava: 2,
        patron:
          '0+3+7 . . . . . . . . . . . . . . . | 0+3+8 . . . . . . . . . . . . . . . | 3+7+10 . . . . . . . . . . . . . . . | 2+5+10 . . . . . . . . . . . . . . .',
      },
      {
        toca: 'campana',
        octava: 3,
        vol: 0.8,
        patron:
          '12 . . 7 . . 10 . . . 12 . . . 15 . | 15 . . 12 . . 8 . . . 7 . . . 3 . | 10 . . 7 . . 15 . . . 14 . . . 10 . | 14 . . 10 . . 17 . . . 14 . . . 10 .',
      },
    ],
  },
];

export interface Nota {
  semitono: number;
  /** 1 normal, 1,5 con acento. */
  fuerza: number;
}

/** Lee un patrón: compases de 16 pasos con las notas de cada uno. */
export function leerPatron(patron: string): Nota[][][] {
  return patron.split('|').map((compas) => {
    const texto = compas.trim();
    const pasos = /\s/.test(texto) ? texto.split(/\s+/) : [...texto];
    if (pasos.length !== PASOS)
      throw new Error(`Un compás tiene ${pasos.length} pasos en vez de ${PASOS}: "${texto}"`);
    return pasos.map((p) => {
      if (p === '.') return [];
      if (p === 'x' || p === 'X') return [{ semitono: 0, fuerza: p === 'X' ? 1.5 : 1 }];
      return p.split('+').map((n) => {
        const semitono = Number(n);
        if (!Number.isInteger(semitono)) throw new Error(`Nota desconocida: "${p}"`);
        return { semitono, fuerza: 1 };
      });
    });
  });
}

const leidos = new Map<string, Nota[][][]>();

/** Notas de una capa en el paso `n` del tema; cada capa repite sus propios compases. */
export function notasEn(capa: Capa, n: number): readonly Nota[] {
  let compases = leidos.get(capa.patron);
  if (!compases) {
    compases = leerPatron(capa.patron);
    leidos.set(capa.patron, compases);
  }
  return compases[Math.floor(n / PASOS) % compases.length]![n % PASOS]!;
}
