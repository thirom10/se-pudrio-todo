/**
 * Barra de X-ray (issue #6, S10): funciones puras y constantes de carga.
 *
 * La barra va de 0 a 1 por luchador. Carga en proporción al daño real aplicado (vida perdida
 * sobre la vida máxima del que lo recibe): quien recibe carga `METER_RECEIVE_GAIN` por cada
 * vida entera perdida y quien pega `METER_DEAL_GAIN`. Un bloqueo carga por el chip damage, así
 * que carga poco a los dos. Con estos números, un round parejo hasta el KO junta ~1 barra por
 * jugador (lo prueba `meter.test.ts`).
 *
 * La barra **se conserva entre rounds**: el que perdió el round suele llegar con ella llena, que
 * es la remontada clásica. El daño del propio X-ray no carga a nadie.
 */

/** Carga del que recibe: 0.75 barras por vida máxima perdida. */
export const METER_RECEIVE_GAIN = 0.75;
/** Carga del que pega: 0.35 barras por vida máxima quitada. */
export const METER_DEAL_GAIN = 0.35;
/** Barra llena: el X-ray solo sale con `meter >= METER_FULL`. */
export const METER_FULL = 1;

const ratio = (damage: number, maxHealth: number): number =>
  damage > 0 && maxHealth > 0 ? damage / maxHealth : 0;

/** Carga del que recibe `damage` puntos de vida (golpe o chip). */
export const meterGainReceived = (damage: number, maxHealth: number): number =>
  METER_RECEIVE_GAIN * ratio(damage, maxHealth);

/** Carga del que inflige `damage` a un rival de vida máxima `maxHealth`. */
export const meterGainDealt = (damage: number, maxHealth: number): number =>
  METER_DEAL_GAIN * ratio(damage, maxHealth);

/** Suma con tope: la barra nunca baja de 0 ni pasa de 1. */
export const addMeter = (meter: number, gain: number): number =>
  Math.min(METER_FULL, Math.max(0, meter + gain));

export const isMeterFull = (meter: number): boolean => meter >= METER_FULL;
