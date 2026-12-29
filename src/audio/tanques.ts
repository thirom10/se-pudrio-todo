/** Efectos de los tanques, hechos con las mismas capas que los de la pelea. */
import type { Capa } from './blips';

const tono = (o: Omit<Extract<Capa, { t: 'tono' }>, 't'>): Capa => ({ t: 'tono', ...o });
const ruido = (o: Omit<Extract<Capa, { t: 'ruido' }>, 't'>): Capa => ({ t: 'ruido', ...o });

export const TANQUES: Readonly<Record<string, readonly Capa[]>> = {
  tanque_tiro: [
    tono({ de: 190, a: 48, dura: 0.2, vol: 0.7 }),
    ruido({ filtro: 'lowpass', de: 2600, a: 300, dura: 0.16, vol: 0.6 }),
  ],
  /** El de otro: más apagado, para no confundirlo con el propio. */
  tanque_tiro_lejos: [
    tono({ de: 130, a: 45, dura: 0.2, vol: 0.32 }),
    ruido({ filtro: 'lowpass', de: 900, a: 200, dura: 0.18, vol: 0.28 }),
  ],
  tanque_rafaga: [
    tono({ de: 260, a: 120, dura: 0.05, vol: 0.28 }),
    ruido({ filtro: 'bandpass', de: 1800, a: 800, q: 0.9, dura: 0.05, vol: 0.35 }),
  ],
  tanque_laser: [
    tono({ tipo: 'sawtooth', de: 1900, a: 160, dura: 0.42, vol: 0.16 }),
    tono({ tipo: 'square', de: 950, a: 80, dura: 0.36, vol: 0.08 }),
  ],
  tanque_misil: [
    ruido({ filtro: 'bandpass', de: 400, a: 2200, q: 0.8, dura: 0.6, vol: 0.45 }),
    tono({ tipo: 'sawtooth', de: 90, a: 220, dura: 0.5, vol: 0.12 }),
  ],
  tanque_granada: [
    tono({ de: 300, a: 150, dura: 0.12, vol: 0.35 }),
    ruido({ filtro: 'bandpass', de: 700, a: 1500, q: 1, dura: 0.14, vol: 0.3 }),
  ],
  tanque_mina: [0, 0.09].map((en) =>
    tono({ tipo: 'square', de: 620 - en * 1800, dura: 0.05, vol: 0.09, en }),
  ),
  tanque_rebote: [
    tono({ tipo: 'triangle', de: 1250, a: 760, dura: 0.07, vol: 0.14 }),
    ruido({ filtro: 'highpass', de: 3000, dura: 0.03, vol: 0.14 }),
  ],
  tanque_estalla: [
    tono({ de: 120, a: 28, dura: 0.55, vol: 0.9 }),
    ruido({ filtro: 'lowpass', de: 2400, a: 120, dura: 0.5, vol: 0.85 }),
    ruido({ filtro: 'highpass', de: 2600, dura: 0.06, vol: 0.3 }),
  ],
  tanque_caja: [
    tono({ tipo: 'triangle', de: 520, a: 1040, dura: 0.12, vol: 0.2 }),
    tono({ tipo: 'square', de: 1175, dura: 0.14, vol: 0.06, en: 0.08 }),
  ],
  /** Algo te viene de atrás. */
  tanque_alarma: [0, 0.12].map((en) =>
    tono({ tipo: 'square', de: 1080, a: 860, dura: 0.07, vol: 0.08, en }),
  ),
  tanque_ronda: [523, 659, 784].map((de, i) =>
    tono({ tipo: 'square', de, dura: 0.12, vol: 0.08, en: i * 0.09 }),
  ),
};
