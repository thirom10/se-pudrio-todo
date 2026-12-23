/**
 * El tema que toca Jesús en trompeta (final de Mateo): cuatro compases de jazz con swing, inventados para el
 * juego. Va en dos mitades de dos compases (`jazz_1` y `jazz_2`) para que, si saltan la escena, no
 * siga sonando mucho. Contrabajo caminando, platillo y la trompeta.
 */
import type { Capa } from './blips';

/** Segundos por tiempo (132 por minuto). */
const TIEMPO = 60 / 132;
/** Ticks de 60/s que dura cada mitad: cada cuánto hay que pedir la siguiente. */
export const TICKS_JAZZ = Math.round(TIEMPO * 8 * 60);

/** Frecuencia de una nota en numeración MIDI (69 = la de 440). */
const nota = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** La segunda corchea de cada tiempo llega tarde: eso es el swing. */
const cuando = (tiempo: number) => {
  const entero = Math.floor(tiempo);
  return (entero + ((tiempo - entero) * 4) / 3) * TIEMPO;
};

const bajo = (n: number, tiempo: number): Capa[] => [
  { t: 'tono', tipo: 'triangle', de: nota(n), dura: TIEMPO * 0.95, vol: 0.42, en: cuando(tiempo) },
  { t: 'tono', de: nota(n), a: nota(n) * 0.995, dura: TIEMPO * 0.8, vol: 0.3, en: cuando(tiempo) },
];
/** Nota de trompeta: entra apenas desde abajo y tiene un brillo encima. */
const trompeta = ([n, tiempo, largo]: readonly [number, number, number]): Capa[] => [
  {
    t: 'tono',
    tipo: 'sawtooth',
    de: nota(n) * 0.985,
    a: nota(n),
    dura: largo * TIEMPO * 1.15,
    vol: 0.085,
    en: cuando(tiempo),
  },
  {
    t: 'tono',
    tipo: 'square',
    de: nota(n),
    dura: largo * TIEMPO,
    vol: 0.035,
    en: cuando(tiempo) + 0.008,
  },
  { t: 'tono', de: nota(n), dura: largo * TIEMPO * 1.2, vol: 0.12, en: cuando(tiempo) },
];
const platillo = (tiempo: number, vol: number): Capa => ({
  t: 'ruido',
  filtro: 'highpass',
  de: 7200,
  dura: 0.11,
  vol,
  en: cuando(tiempo),
});
/** Tin, tin-qui, tin, tin-qui. */
const RITMO: Capa[] = [0, 4].flatMap((c) => [
  platillo(c, 0.16),
  platillo(c + 1, 0.24),
  platillo(c + 1.5, 0.13),
  platillo(c + 2, 0.16),
  platillo(c + 3, 0.24),
  platillo(c + 3.5, 0.13),
]);

const mitad = (
  graves: readonly number[],
  melodia: readonly (readonly [number, number, number])[],
): Capa[] => [...graves.flatMap(bajo), ...melodia.flatMap(trompeta), ...RITMO];

export const JAZZ: Readonly<Record<'jazz_1' | 'jazz_2', readonly Capa[]>> = {
  // Do menor séptima, fa séptima.
  jazz_1: mitad(
    [36, 39, 43, 42, 41, 45, 48, 47],
    [
      [67, 0.5, 0.5],
      [70, 1, 0.5],
      [72, 1.5, 1.1],
      [75, 3, 0.45],
      [74, 3.5, 0.5],
      [72, 4, 0.8],
      [69, 5, 0.45],
      [72, 5.5, 0.5],
      [70, 6, 0.45],
      [67, 6.5, 1.3],
    ],
  ),
  // Si bemol, y la vuelta que termina arriba.
  jazz_2: mitad(
    [46, 50, 53, 55, 53, 50, 46, 34],
    [
      [65, 0.5, 0.45],
      [67, 1, 0.45],
      [70, 1.5, 0.45],
      [74, 2, 1.2],
      [72, 3.5, 0.5],
      [70, 4, 0.45],
      [73, 4.5, 0.4],
      [74, 5, 0.45],
      [77, 5.5, 2.3],
    ],
  ),
};
