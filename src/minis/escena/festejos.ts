/**
 * Cómo festeja cada uno: lo suyo (Thiago la birra, Juan el paf, Mateo la Biblia, Mariano la llave, Workill el
 * latón) y un rato de baile. Y lo que hacen los que perdieron. Puro.
 */
import { poseDeSeleccion } from '../../scenes/posesSeleccion';
import { mezclar, poseEscena } from '../../scenes/poses';
import type { Pose } from '../../scenes/poses';
import type { IdEmote } from '../emotes';

/** Cuánto dura lo suyo y cuánto el baile (s). */
export const TURNO = { suyo: 2.6, baile: 3.4 };
/** `gestoDe` arranca un rato después de aparecer: acá tiene que arrancar ya. */
const YA = 1.4;

/** En qué anda a los `t` segundos de festejo, y cuánto lleva con eso. */
export function momento(t: number): { baila: boolean; lleva: number } {
  const v =
    ((t % (TURNO.suyo + TURNO.baile)) + TURNO.suyo + TURNO.baile) % (TURNO.suyo + TURNO.baile);
  return v < TURNO.suyo ? { baila: false, lleva: v } : { baila: true, lleva: v - TURNO.suyo };
}
/** El reloj de lo que tiene en la mano (`EnLaMano`): el gesto una vez por vuelta, y quieto mientras baila. */
export function relojDeMano(t: number): number {
  const { baila, lleva } = momento(t);
  return baila ? 0 : YA + lleva;
}

/** La Biblia abierta a la altura de la cara: lee, asiente y pasa la vista por el renglón. */
const lee = (t: number): Pose => ({
  lH: [-0.12, 0, 0.16],
  lK: [0.14],
  rH: [0.02, 0, -0.16],
  rK: [0.14],
  lS: [-0.62, -0.1, 0.12],
  lE: [-1.35, 0, -0.32],
  rS: [-0.62, 0.1, -0.12],
  rE: [-1.35, 0, 0.32],
  torso: [0.05 + Math.sin(t * 1.8) * 0.03],
  head: [0.24 + Math.sin(t * 3.6) * 0.07, Math.sin(t * 2.3) * 0.16],
  gesto: 'feliz',
  open: Math.sin(t * 9) > 0,
});

const PASOS = 7.4;
/** Un baile por personaje, todos al mismo ritmo así el podio va junto. */
export function bailar(id: string, t: number): Pose {
  const w = Math.sin(t * PASOS);
  const doble = Math.sin(t * PASOS * 2);
  const piernas: Pose = {
    lH: [-0.18 - Math.max(0, w) * 0.45, 0, 0.14],
    lK: [0.3 + Math.max(0, w) * 0.7],
    rH: [-0.18 - Math.max(0, -w) * 0.45, 0, -0.14],
    rK: [0.3 + Math.max(0, -w) * 0.7],
    hy: -0.05 - Math.abs(doble) * 0.03,
    gesto: 'feliz',
    open: true,
  };
  switch (id) {
    // Cumbia: la cadera, y el vaso arriba.
    case 'thiago':
      return {
        ...piernas,
        torso: [-0.05, w * 0.3, w * 0.12],
        head: [-0.1, -w * 0.2],
        rS: [-2.3, 0, -0.25],
        rE: [-0.7],
        lS: [-0.7, 0, 0.35 + w * 0.2],
        lE: [-1.5],
      };
    // Cuarteto: los codos para los costados.
    case 'juan':
      return {
        ...piernas,
        torso: [0.1, w * 0.4],
        head: [doble * 0.08, -w * 0.3],
        lS: [-0.5 - w * 0.5, 0, 0.5],
        lE: [-1.9],
        rS: [-0.5 + w * 0.5, 0, -0.5],
        rE: [-1.9],
      };
    // El robot: los brazos en escuadra, a los tirones.
    case 'mariano': {
      const paso = Math.floor(t * 2.4) % 4;
      const arriba = paso === 0 || paso === 3;
      return {
        ...piernas,
        lH: [-0.1, 0, 0.12],
        lK: [0.15],
        rH: [-0.1, 0, -0.12],
        rK: [0.15],
        hy: -0.03,
        torso: [0, paso < 2 ? 0.35 : -0.35],
        head: [0, paso % 2 ? 0.4 : -0.4],
        lS: [-0.1, 0, 1.45],
        lE: [arriba ? -1.5 : 0, 0, arriba ? 0 : 1.5],
        rS: [-0.1, 0, -1.45],
        rE: [arriba ? 0 : -1.5, 0, arriba ? -1.5 : 0],
        open: false,
      };
    }
    // Alabado sea: las manos al cielo, meciéndose.
    case 'mateo':
      return {
        ...piernas,
        ladeo: w * 0.09,
        torso: [-0.12, 0, w * 0.14],
        head: [-0.25, 0, w * 0.12],
        lS: [-2.75, 0, 0.35 + w * 0.25],
        lE: [-0.25],
        rS: [-2.75, 0, -0.35 + w * 0.25],
        rE: [-0.25],
      };
    // La panza primero.
    case 'workill':
      return {
        ...piernas,
        torso: [-0.22 - Math.max(0, doble) * 0.16, w * 0.12],
        head: [0.12],
        lS: [0.2, 0, 0.9],
        lE: [-1.5, 0, -0.9],
        rS: [-1.6 - doble * 0.25, 0, -0.35],
        rE: [-1.2],
      };
    default:
      return {
        ...piernas,
        torso: [0, w * 0.25],
        lS: [-2.4 + w * 0.4, 0, 0.3],
        lE: [-0.7],
        rS: [-2.4 - w * 0.4, 0, -0.3],
        rE: [-0.7],
      };
  }
}

/** `t`: segundos desde que empezó a festejar. */
export function festejar(id: string, t: number): Pose {
  const { baila, lleva } = momento(t);
  if (baila) return bailar(id, t);
  if (id === 'mateo') return lee(lleva);
  // El final de lo suyo ya se va soltando para bailar.
  const suyo = poseDeSeleccion(id, YA + lleva, lleva > 1.9);
  const suelta = Math.max(0, (lleva - (TURNO.suyo - 0.25)) / 0.25);
  return suelta > 0 ? mezclar(suyo, bailar(id, t), suelta) : suyo;
}

/** De rodillas, con la cara entre las manos. */
export const llorar = (t: number): Pose => {
  const hipo = Math.sin(t * 13) * 0.05 * (0.5 + 0.5 * Math.sin(t * 1.7));
  return {
    hy: -0.42,
    lH: [-0.35, 0, 0.12],
    lK: [1.95],
    rH: [-0.35, 0, -0.12],
    rK: [1.95],
    torso: [0.42 + hipo],
    head: [0.42 + hipo],
    lS: [-1.25, -0.25, 0.1],
    lE: [-1.95],
    rS: [-1.25, 0.25, -0.1],
    rE: [-1.95],
    gesto: 'dolor',
    open: Math.sin(t * 5) > 0.2,
  };
};
/** Tirado en el piso, golpeándolo de bronca. */
export const tirado = (t: number): Pose => ({
  ...poseEscena('ko', t),
  lS: [-2.8, 0, 0.7 + Math.max(0, Math.sin(t * 7)) * 0.3],
  gesto: 'dolor',
  open: Math.sin(t * 4) > 0,
});

/** Los de arriba festejan; el último y los que quedaron fuera del podio, no. */
export function animoDe(puesto: number, peor: number): 'festeja' | 'llora' | 'tirado' {
  if (puesto === 1 || (puesto <= 3 && puesto < peor)) return 'festeja';
  return puesto <= 3 || puesto % 2 === 0 ? 'llora' : 'tirado';
}

// ---------- Los emotes ----------

export interface Gesto {
  pose: Pose;
  /** Vueltas sobre sí mismo, volcado hacia adelante y cuánto sube o baja. */
  giro?: number;
  vuelco?: number;
  y?: number;
  caida?: number;
  /** El reloj de lo suyo (`relojDeMano`); 0 lo tiene en la mano, quieto. Sin esto, no lo tiene. */
  mano?: number;
}
const PARADO: Pose = { lH: [-0.05, 0, 0.12], lK: [0.08], rH: [-0.05, 0, -0.12], rK: [0.08] };

/** Un emote (`emotes.ts`) a los `t` segundos de haberlo tocado. */
export function gestoDe(personaje: string, id: IdEmote, t: number): Gesto {
  const w = Math.sin(t * PASOS);
  switch (id) {
    case 'suyo': {
      const lleva = t % TURNO.suyo;
      return personaje === 'mateo'
        ? { pose: lee(t), mano: YA + lleva }
        : { pose: poseDeSeleccion(personaje, YA + lleva, false), mano: YA + lleva };
    }
    case 'baile':
      return { pose: bailar(personaje, t), mano: 0 };
    case 'siesta':
      return {
        pose: {
          ...poseEscena('ko', 0),
          lS: [-2.9, 0, 0.75],
          lE: [-2.1],
          rS: [-2.9, 0, -0.75],
          rE: [-2.1],
          torso: [Math.sin(t * 1.8) * 0.03],
          gesto: 'feliz',
          open: Math.sin(t * 1.8) > 0.3,
        },
        caida: 7,
      };
    case 'burla':
      // Las manos en las orejas y la cadera para los costados.
      return {
        pose: {
          ...PARADO,
          hy: -0.12 - Math.abs(w) * 0.04,
          lH: [-0.4, 0, 0.3 + w * 0.12],
          lK: [0.6],
          rH: [-0.4, 0, -0.3 + w * 0.12],
          rK: [0.6],
          torso: [0.25, 0, w * 0.3],
          head: [-0.2, 0, -w * 0.3],
          lS: [-1.6, 0, 1.25],
          lE: [-2.2],
          rS: [-1.6, 0, -1.25],
          rE: [-2.2],
          palmas: true,
          gesto: 'feliz',
          open: true,
        },
      };
    case 'flexiones': {
      const baja = 0.5 + 0.5 * Math.sin(t * 5);
      return {
        pose: {
          lH: [0.05],
          lK: [0.05],
          rH: [0.05],
          rK: [0.05],
          torso: [0],
          head: [-0.35],
          lS: [-1.5 + baja * 0.5, 0, 0.2 + baja * 0.4],
          lE: [-baja * 1.3],
          rS: [-1.5 + baja * 0.5, 0, -0.2 - baja * 0.4],
          rE: [-baja * 1.3],
          palmas: true,
          suelto: true,
          gesto: 'furia',
        },
        vuelco: 1.35,
        y: -0.42 - baja * 0.2,
      };
    }
    case 'dab': {
      const lado = Math.floor(t * 1.6) % 2 ? 1 : -1;
      const estira: Pose = { lS: [-0.3, 0, 2], lE: [0], rS: [-1.9, 0.5, 0.35], rE: [-1.9] };
      const otro: Pose = { rS: [-0.3, 0, -2], rE: [0], lS: [-1.9, -0.5, -0.35], lE: [-1.9] };
      return {
        pose: {
          ...PARADO,
          ...(lado > 0 ? estira : otro),
          torso: [0.15, 0, lado * -0.12],
          head: [0.5, lado * -0.5],
          gesto: 'feliz',
        },
      };
    }
    case 'llorar':
      return { pose: llorar(t) };
    case 'jadear':
      return { pose: { ...poseEscena('jadear', t), gesto: 'dolor' }, mano: 0 };
    case 'musculos': {
      const arriba = Math.floor(t * 0.9) % 2 === 0;
      const aprieta = Math.sin(t * 11) * 0.06;
      return {
        pose: {
          ...PARADO,
          hy: -0.04,
          lH: [-0.15, 0, 0.28],
          rH: [-0.15, 0, -0.28],
          torso: [arriba ? -0.08 : 0.2],
          head: [0, arriba ? 0.45 : 0],
          lS: arriba ? [-0.1, 0, 1.5] : [-0.75, 0, 0.6],
          lE: arriba ? [-2.1 + aprieta] : [-1.7 + aprieta],
          rS: arriba ? [-0.1, 0, -1.5] : [-0.75, 0, -0.6],
          rE: arriba ? [-2.1 + aprieta] : [-1.7 + aprieta],
          gesto: 'furia',
        },
      };
    }
    case 'senalar':
      return {
        pose: {
          ...PARADO,
          torso: [0.08],
          rS: [-1.5 + Math.max(0, w) * 0.25, 0, 0.05],
          rE: [-0.05],
          lS: [0.1, 0, 0.7],
          lE: [-1.6],
          gesto: 'furia',
          open: w > 0,
        },
      };
    case 'aplaudir': {
      const junta = Math.abs(Math.sin(t * 9)) * 0.45;
      return {
        pose: {
          ...PARADO,
          hy: -Math.abs(w) * 0.03,
          lS: [-1.15, 0, junta - 0.12],
          lE: [-0.85, 0, -0.25],
          rS: [-1.15, 0, 0.12 - junta],
          rE: [-0.85, 0, 0.25],
          palmas: true,
          gesto: 'feliz',
          open: true,
        },
      };
    }
    case 'rezar':
      return {
        pose: {
          ...llorar(0),
          torso: [0.12 + Math.sin(t * 1.6) * 0.04],
          head: [0.4],
          lS: [-0.95, -0.2, -0.08],
          lE: [-1.75, 0, -0.25],
          rS: [-0.95, 0.2, 0.08],
          rE: [-1.75, 0, 0.25],
          palmas: true,
          gesto: 'feliz',
          open: Math.sin(t * 6) > 0.4,
        },
      };
    case 'bendecir': {
      // La señal de la cruz, en el aire.
      const paso = Math.floor(t * 2) % 4;
      const [sube, cruza] = [
        [0.35, 0],
        [-0.3, 0],
        [0, 0.4],
        [0, -0.4],
      ][paso]! as [number, number];
      return {
        pose: {
          ...PARADO,
          torso: [0.05],
          head: [0.1],
          rS: [-1.6 - sube, 0, cruza],
          rE: [-0.35],
          lS: [-0.7, -0.3, 0],
          lE: [-1.7],
          palmas: true,
          gesto: 'feliz',
          open: true,
        },
      };
    }
    case 'trompo':
      return {
        pose: {
          ...PARADO,
          hy: -0.06,
          lS: [0, 0, 1.45],
          lE: [0],
          rS: [0, 0, -1.45],
          rE: [0],
          head: [-0.1, 0, Math.sin(t * 5) * 0.15],
          gesto: 'feliz',
          open: true,
        },
        giro: t * 11,
      };
  }
}
