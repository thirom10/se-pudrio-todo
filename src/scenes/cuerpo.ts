/**
 * Proporciones del modelo de bloques del prototipo. Thiago es grandote, Juan flaco, Esmeralda
 * más chica con pelo largo. Un personaje nuevo sin entrada acá se arma a partir de su fuerza.
 */
import type { Ficha } from '../characters/ficha';

export interface Cuerpo {
  /** Ancho y profundidad del torso. */
  w: number;
  d: number;
  /** Radios de brazo y pierna. */
  brazo: number;
  pierna: number;
  cuello: number;
  peinado: 'rodete' | 'largo' | 'corto';
  barba?: boolean;
  panza?: boolean;
  aros?: boolean;
  capucha?: boolean;
  /** Color de los labios, si los tiene pintados. */
  labios?: string;
  /** Dibujo en el pecho (texto corto). */
  estampa?: string;
}

const PROTOTIPO: Record<string, Cuerpo> = {
  thiago: {
    w: 0.52,
    d: 0.32,
    brazo: 0.075,
    pierna: 0.095,
    cuello: 1.25,
    peinado: 'rodete',
    barba: true,
    panza: true,
    estampa: '</>',
  },
  juan: {
    w: 0.36,
    d: 0.21,
    brazo: 0.05,
    pierna: 0.07,
    cuello: 0.9,
    peinado: 'corto',
    capucha: true,
  },
  esmeralda: {
    w: 0.32,
    d: 0.2,
    brazo: 0.045,
    pierna: 0.066,
    cuello: 0.85,
    peinado: 'largo',
    aros: true,
    capucha: true,
    labios: '#c22f55',
  },
};

export function cuerpoDe(ficha: Ficha): Cuerpo {
  const conocido = PROTOTIPO[ficha.id];
  if (conocido) return conocido;
  const k = (ficha.stats.fuerza - 1) / 9;
  return {
    w: 0.34 + k * 0.16,
    d: 0.2 + k * 0.1,
    brazo: 0.05 + k * 0.02,
    pierna: 0.07 + k * 0.02,
    cuello: 1,
    peinado: 'corto',
  };
}
