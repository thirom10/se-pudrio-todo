/** Efectos de las carreras, hechos con las mismas capas que los de la pelea. */
import type { Capa } from './blips';

const tono = (o: Omit<Extract<Capa, { t: 'tono' }>, 't'>): Capa => ({ t: 'tono', ...o });
const ruido = (o: Omit<Extract<Capa, { t: 'ruido' }>, 't'>): Capa => ({ t: 'ruido', ...o });

export const KARTS: Readonly<Record<string, readonly Capa[]>> = {
  semaforo: [tono({ tipo: 'square', de: 330, dura: 0.22, vol: 0.12 })],
  verde: [
    tono({ tipo: 'square', de: 660, dura: 0.55, vol: 0.13 }),
    tono({ tipo: 'square', de: 990, dura: 0.55, vol: 0.06 }),
  ],
  kart_salto: [tono({ de: 190, a: 380, dura: 0.1, vol: 0.2 })],
  kart_cae: [
    tono({ de: 120, a: 55, dura: 0.12, vol: 0.4 }),
    ruido({ filtro: 'lowpass', de: 700, a: 200, dura: 0.1, vol: 0.3 }),
  ],
  kart_turbo: [
    ruido({ filtro: 'bandpass', de: 500, a: 3000, q: 0.9, dura: 0.5, vol: 0.4 }),
    tono({ tipo: 'sawtooth', de: 130, a: 420, dura: 0.4, vol: 0.12 }),
  ],
  // Cada nivel de turbo suena más agudo.
  kart_turbo2: [
    ruido({ filtro: 'bandpass', de: 700, a: 3800, q: 0.9, dura: 0.55, vol: 0.42 }),
    tono({ tipo: 'sawtooth', de: 175, a: 560, dura: 0.42, vol: 0.13 }),
  ],
  kart_turbo3: [
    ruido({ filtro: 'bandpass', de: 900, a: 4800, q: 0.9, dura: 0.65, vol: 0.45 }),
    tono({ tipo: 'sawtooth', de: 235, a: 750, dura: 0.5, vol: 0.14 }),
    tono({ tipo: 'square', de: 470, a: 1500, dura: 0.3, vol: 0.04 }),
  ],
  kart_rebufo: [
    ruido({ filtro: 'bandpass', de: 300, a: 2200, q: 1.6, dura: 0.6, vol: 0.5 }),
    tono({ de: 220, a: 520, dura: 0.35, vol: 0.12 }),
  ],
  kart_truco: [660, 880, 1175].map((de, i) =>
    tono({ tipo: 'triangle', de, dura: 0.08, vol: 0.14, en: i * 0.05 }),
  ),
  kart_fuera: [
    ...[392, 330, 262].map((de, i) =>
      tono({ tipo: 'square', de, dura: 0.16, vol: 0.09, en: i * 0.15 }),
    ),
    ruido({ filtro: 'lowpass', de: 2400, a: 200, dura: 0.35, vol: 0.5 }),
  ],
  kart_ahogado: [0, 0.09, 0.2].flatMap((en, i) => [
    tono({ tipo: 'square', de: 120 - i * 22, a: 50, dura: 0.08, vol: 0.16, en }),
    ruido({ filtro: 'lowpass', de: 900, a: 200, dura: 0.09, vol: 0.4, en }),
  ]),
  kart_choque: [
    tono({ tipo: 'triangle', de: 220, a: 90, dura: 0.1, vol: 0.35 }),
    ruido({ filtro: 'bandpass', de: 1300, a: 500, q: 1, dura: 0.09, vol: 0.4 }),
  ],
  kart_caja: [
    ruido({ filtro: 'highpass', de: 2200, dura: 0.08, vol: 0.4 }),
    tono({ tipo: 'triangle', de: 520, a: 1040, dura: 0.12, vol: 0.2 }),
    tono({ tipo: 'triangle', de: 780, a: 1560, dura: 0.12, vol: 0.14, en: 0.07 }),
  ],
  kart_empanada: [
    tono({ tipo: 'triangle', de: 880, dura: 0.06, vol: 0.14 }),
    tono({ tipo: 'triangle', de: 1320, dura: 0.09, vol: 0.13, en: 0.05 }),
  ],
  kart_poder: [
    tono({ tipo: 'square', de: 784, dura: 0.07, vol: 0.07 }),
    tono({ tipo: 'square', de: 1175, dura: 0.16, vol: 0.07, en: 0.07 }),
  ],
  kart_tira: [
    ruido({ filtro: 'bandpass', de: 700, a: 2600, q: 1.1, dura: 0.24, vol: 0.4 }),
    tono({ de: 420, a: 140, dura: 0.2, vol: 0.25 }),
  ],
  kart_golpe: [
    tono({ de: 170, a: 40, dura: 0.32, vol: 0.8 }),
    ruido({ filtro: 'lowpass', de: 3200, a: 300, dura: 0.24, vol: 0.7 }),
    ...[0.12, 0.24, 0.36].map((en, i) =>
      tono({ de: 760 - i * 160, a: 420 - i * 90, dura: 0.12, vol: 0.13, en }),
    ),
  ],
  kart_escudo: [1200, 1610, 2140].map((de, i) =>
    tono({ tipo: 'triangle', de, a: de * 0.97, dura: 0.4 - i * 0.08, vol: 0.12 }),
  ),
  // La conexión que se va: tres pitidos del módem.
  kart_lag: [0, 0.12, 0.24, 0.4].flatMap((en, i) => [
    tono({
      tipo: 'square',
      de: i % 2 ? 1400 : 2100,
      a: i % 2 ? 900 : 1500,
      dura: 0.1,
      vol: 0.05,
      en,
    }),
    ruido({ filtro: 'bandpass', de: 1700 + i * 300, q: 4, dura: 0.1, vol: 0.2, en }),
  ]),
  kart_vuelta: [523, 659, 784].map((de, i) =>
    tono({ tipo: 'square', de, dura: 0.12, vol: 0.08, en: i * 0.08 }),
  ),
  kart_alarma: [0, 0.14].map((en) =>
    tono({ tipo: 'square', de: 980, a: 760, dura: 0.09, vol: 0.09, en }),
  ),
  kart_gana: [523, 659, 784, 1047, 784, 1047].map((de, i) =>
    tono({ tipo: 'square', de, dura: i === 5 ? 0.5 : 0.12, vol: 0.1, en: i * 0.13 }),
  ),
};
