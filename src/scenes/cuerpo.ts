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
  peinado: 'rodete' | 'largo' | 'corto' | 'ondas' | 'melena' | 'flequillo';
  barba?: boolean | 'larga';
  panza?: boolean;
  aros?: boolean;
  capucha?: boolean;
  /** Color del armazón de los anteojos. */
  anteojos?: string;
  /** Remera de manga corta y bermudas: se ven los brazos y las canillas. */
  mangaCorta?: boolean;
  bermudas?: boolean;
  /** Remera un par de talles más grande: manga ancha hasta el codo y tapa el cinto. */
  over?: boolean;
  /** Jean ancho que cae arriba de la zapatilla. */
  baggy?: boolean;
  /** Antebrazos tatuados. */
  tatuajes?: boolean;
  /** Color de las zapatillas; sin esto, negras. */
  zapatos?: string;
  /** Túnica larga con mangas anchas, soga en la cintura y sandalias; el valor es el color del manto. */
  tunica?: string;
  /** Aureola flotando arriba de la cabeza. */
  aureola?: boolean;
  /** Tiene manos abiertas para las poses que las usan (`Pose.palmas`). */
  palmas?: boolean;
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
  // Ni flaco ni grandote; pelo con volumen, anteojos azules, remera y bermudas grises.
  mateo: {
    w: 0.42,
    d: 0.25,
    brazo: 0.058,
    pierna: 0.078,
    cuello: 0.98,
    peinado: 'ondas',
    anteojos: '#1f3f94',
    mangaCorta: true,
    bermudas: true,
    zapatos: '#8b9097',
    palmas: true,
  },
  // El más grandote: remera negra over, jean negro baggy, zapatillas blancas y los brazos tatuados.
  workill: {
    w: 0.56,
    d: 0.36,
    brazo: 0.08,
    pierna: 0.1,
    cuello: 1.45,
    peinado: 'flequillo',
    panza: true,
    mangaCorta: true,
    over: true,
    baggy: true,
    tatuajes: true,
    zapatos: '#e9e8e4',
    palmas: true,
  },
  // Toca la trompeta en el final de Mateo.
  jesus: {
    w: 0.42,
    d: 0.25,
    brazo: 0.056,
    pierna: 0.074,
    cuello: 0.95,
    peinado: 'melena',
    barba: 'larga',
    tunica: '#9c2f33',
    aureola: true,
    palmas: true,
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
