/**
 * Golpes en salto. Salen de los mismos ataques del piso (daño, si es fuerte), pero con sus propios
 * tiempos y su propia caja, que apunta para abajo: así funcionan para cualquier personaje sin tocar
 * su ficha. Son `overhead`: se bloquean de pie y le entran al que se cubre agachado.
 */
import type { AttackData, AttackSlot, Box } from './types';

/** Ranuras que se pueden usar en el aire. */
export type AirSlot = 'punch_light' | 'punch_heavy' | 'kick_light' | 'kick_heavy';

/** Ticks de recuperación al tocar el piso después de un golpe en salto. */
export const AIR_LANDING_TICKS = 4;

/** El golpe dura hasta que cae: hay uno solo por salto. */
const HASTA_EL_PISO = 90;

interface Aereo {
  readonly startup: number;
  readonly active: number;
  readonly pushback: number;
  /** Aturdimiento: alcanza para seguir con un liviano al caer. */
  readonly hitstun: number;
  readonly blockstun: number;
  readonly box: Box;
}

const PINA: Box = { x: 0.1, y: 0.1, w: 0.75, h: 0.95 };
// Baja un poco más que el pie: el agachado se ve más alto que su caja.
const PATADA: Box = { x: 0.1, y: -0.35, w: 0.9, h: 0.85 };

const AEREOS: Readonly<Record<AirSlot, Aereo>> = {
  punch_light: { startup: 4, active: 10, pushback: 0.35, hitstun: 16, blockstun: 9, box: PINA },
  kick_light: { startup: 5, active: 10, pushback: 0.35, hitstun: 16, blockstun: 9, box: PATADA },
  punch_heavy: { startup: 6, active: 8, pushback: 0.6, hitstun: 21, blockstun: 13, box: PINA },
  kick_heavy: { startup: 7, active: 8, pushback: 0.6, hitstun: 21, blockstun: 13, box: PATADA },
};

const armados = new WeakMap<AttackData, AttackData>();

/** Versión en salto de un ataque del piso. La arma una sola vez por ataque. */
export const ataqueAereo = (base: AttackData, slot: AttackSlot): AttackData => {
  const a = AEREOS[slot as AirSlot];
  if (a === undefined) return base;
  let aereo = armados.get(base);
  if (aereo === undefined) {
    aereo = Object.freeze({
      frames: { startup: a.startup, active: a.active, recovery: HASTA_EL_PISO },
      damage: base.damage,
      pushback: a.pushback,
      hitstun: a.hitstun,
      blockstun: a.blockstun,
      level: 'overhead',
      heavy: base.heavy,
      hitboxes: [{ from: a.startup, to: a.startup + a.active - 1, box: a.box }],
    });
    armados.set(base, aereo);
  }
  return aereo;
};
