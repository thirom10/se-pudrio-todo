/**
 * Poses procedurales del modelo de bloques (portadas del prototipo): rotaciones por
 * articulación según el estado del motor, la ranura de ataque y su fase (startup/activo).
 * Puro: no toca Three, solo devuelve números.
 */
import type { Ficha } from '../characters/ficha';
import type { FighterSnapshot } from '../engine/types';

export const ARTICULACIONES = [
  'lS',
  'lE',
  'rS',
  'rE',
  'lH',
  'lK',
  'rH',
  'rK',
  'torso',
  'head',
] as const;
export type Articulacion = (typeof ARTICULACIONES)[number];
export type Rot = readonly [number, number?, number?];

export type Gesto = 'furia' | 'dolor' | 'feliz';

export interface Pose extends Partial<Record<Articulacion, Rot>> {
  /** Desplazamiento de la cadera (agacharse). */
  hy?: number;
  /** Acostado en el piso. */
  lie?: boolean;
  /** Boca abierta. */
  open?: boolean;
  /** Expresión de la cara (cejas y ojos). Sin nada, cara neutra. */
  gesto?: Gesto;
  /** No apoya los pies en el piso (lo sostiene otro): ver `pies.ts`. */
  suelto?: boolean;
}

/** Poses fuera de pelea: cinemáticas y finales. */
export type PoseEscena =
  | 'stand'
  | 'sit'
  | 'point'
  | 'shout'
  | 'win'
  | 'hug'
  | 'wave'
  | 'stroll'
  | 'ko'
  | 'drink'
  | 'cheers'
  // X-ray (issue #30)
  | 'agarrar'
  | 'agarrar_carga'
  | 'agarrar_pina'
  | 'colgado'
  | 'tirar'
  | 'sostener'
  | 'tomar_barril'
  | 'sostener_camina'
  | 'aplastar'
  | 'pina_der'
  | 'pina_izq'
  | 'aturdido'
  | 'sacudido'
  | 'sacar';

const POSES_ESCENA: readonly string[] = [
  'stand',
  'sit',
  'point',
  'shout',
  'win',
  'hug',
  'wave',
  'stroll',
  'ko',
  'drink',
  'cheers',
  'agarrar',
  'agarrar_carga',
  'agarrar_pina',
  'colgado',
  'tirar',
  'sostener',
  'tomar_barril',
  'sostener_camina',
  'aplastar',
  'pina_der',
  'pina_izq',
  'aturdido',
  'sacudido',
  'sacar',
];

/** Poses rápidas (piñas, golpes) que tienen que llegar en pocos ticks. */
const RAPIDAS: readonly string[] = [
  'agarrar_carga',
  'agarrar_pina',
  'aplastar',
  'pina_der',
  'pina_izq',
  'sacudido',
  'aturdido',
];

/** Rapidez de interpolación de una pose de guion. */
export function rapidezDeGuion(nombre: string): number {
  if (nombre === 'ko') return 7;
  return RAPIDAS.includes(nombre) ? 42 : 10;
}

const GUARD: Pose = { lS: [-1.1, 0, 0.3], lE: [-1.9], rS: [-1, 0, -0.3], rE: [-2] };
const STANCE: Pose = { lH: [-0.35, 0, 0.06], lK: [0.35], rH: [0.3, 0, -0.06], rK: [0.3] };
const SIT: Pose = {
  hy: -0.45,
  lH: [-1.57, 0, 0.08],
  lK: [1.57],
  rH: [-1.57, 0, -0.08],
  rK: [1.57],
};
const CROUCH: Pose = {
  hy: -0.46,
  lH: [-1.25, 0, 0.12],
  lK: [2.05],
  rH: [-0.55, 0, -0.12],
  rK: [1.7],
  torso: [0.3],
  head: [-0.2],
};
const LIE: Pose = {
  lS: [-2.8, 0, 0.7],
  rS: [-2.8, 0, -0.7],
  lE: [-0.3],
  rE: [-0.3],
  head: [-0.3],
  lH: [-0.25, 0, 0.2],
  rH: [0.1, 0, -0.2],
  lK: [0.4],
  lie: true,
};
const DOWN: Pose = { lS: [0.02, 0, 0.12], rS: [0.02, 0, -0.12], lE: [-0.15], rE: [-0.15] };
const BLOCK: Pose = { lS: [-1.45, 0, 0.45], lE: [-2.35], rS: [-1.45, 0, -0.45], rE: [-2.35] };

function caminar(fase: number, guardia: boolean): Pose {
  const w = Math.sin(fase) * 0.45;
  return {
    ...(guardia
      ? GUARD
      : { lS: [-w * 0.8, 0, 0.1], rS: [w * 0.8, 0, -0.1], lE: [-0.25], rE: [-0.25] }),
    lH: [-0.3 + w, 0, 0.05],
    lK: [0.3 + Math.max(0, -w) * 0.9],
    rH: [0.2 - w, 0, -0.05],
    rK: [0.3 + Math.max(0, w) * 0.9],
    hy: -0.05 + Math.abs(Math.cos(fase)) * 0.02,
    torso: [0.1],
  };
}

/**
 * Embestida con el hombro (`especial.pose: 'embestida'`): en startup baja el cuerpo y carga; en
 * la fase activa va inclinado adelante con el hombro de adelante (izq.) al frente y bajo, los
 * brazos recogidos y las piernas empujando como corriendo; en recovery se endereza.
 */
function poseEmbestida(wind: boolean, act: boolean, P: Pose): Pose {
  const brazos: Pose = { lS: [-0.45, 0, 0.55], lE: [-2.0], rS: [-1.2, 0, -0.35], rE: [-2.1] };
  if (wind)
    return {
      ...brazos,
      lH: [-0.75, 0, 0.06],
      lK: [1.1],
      rH: [0.45, 0, -0.06],
      rK: [0.7],
      torso: [0.5, -0.45],
      head: [-0.3],
      hy: -0.22,
    };
  if (act)
    return {
      ...brazos,
      lH: [-1.0, 0, 0.06],
      lK: [0.85],
      rH: [0.85, 0, -0.06],
      rK: [0.25],
      torso: [0.75, -0.7],
      head: [-0.45],
      hy: -0.24,
    };
  return { ...P, torso: [0.25, -0.2], hy: -0.1 };
}

/** Barrida baja (`especial.pose: 'barrida'`): al ras del piso con la pierna estirada adelante. */
function poseBarrida(act: boolean): Pose {
  const base: Pose = { ...GUARD, ...CROUCH, hy: -0.5, torso: [0.55] };
  return act ? { ...base, rH: [-1.5, 0, -0.5], rK: [0], lK: [2.2], lH: [-1.15, 0, 0.12] } : base;
}

/**
 * Tiro de la botella (`specialId: 'botella'`, S4): en startup lleva el brazo derecho atrás y
 * arriba con el torso echado hacia atrás; en la fase activa la suelta por arriba (brazo
 * estirado adelante, torso que acompaña); en recovery sigue el movimiento hacia abajo.
 */
function poseBotella(wind: boolean, act: boolean, P: Pose): Pose {
  if (wind)
    return {
      ...P,
      rS: [-2.7, 0, -0.35],
      rE: [-1.5],
      lS: [-1.2, 0, 0.4],
      lE: [-0.6],
      torso: [-0.25, -0.5],
      head: [-0.1],
    };
  if (act)
    return {
      ...P,
      rS: [-1.45, 0, 0.05],
      rE: [-0.1],
      lS: [-0.5, 0, 0.5],
      lE: [-0.9],
      torso: [0.35, 0.45],
      hy: -0.1,
    };
  return { ...P, rS: [-0.35, 0, 0.35], rE: [-0.3], torso: [0.3, 0.3], hy: -0.08 };
}

/** Pose de ataque: `wind` en startup, `act` en la fase activa (+4 ticks para que se lea). */
function poseAtaque(s: FighterSnapshot, ficha: Ficha | undefined): Pose {
  const slot = s.attackSlot;
  const frames =
    slot && ficha ? ficha.ataques[slot].frames : { startup: 8, active: 4, recovery: 10 };
  const wind = s.attackTick < frames.startup;
  const act = !wind && s.attackTick < frames.startup + frames.active + 4;
  const P: Pose = { ...GUARD, ...STANCE, hy: -0.06, torso: [0.1] };
  // Especial extra en curso (el motor manda `specialId`); sin él, lo de siempre por ranura.
  if (s.specialId === 'botella') return poseBotella(wind, act, P);
  switch (slot) {
    case 'punch_light':
      return wind
        ? { ...P, rS: [-1.25, 0, -0.15], rE: [-1.7], torso: [0.1, -0.2] }
        : act
          ? { ...P, rS: [-1.58, 0, 0.04], rE: [-0.05], torso: [0.15, 0.45] }
          : P;
    case 'punch_heavy':
      return wind
        ? { ...P, lS: [-0.9, 0, 1], lE: [-1.3], torso: [0.1, 0.5] }
        : act
          ? { ...P, lS: [-1.58, 0, -0.04], lE: [-0.05], torso: [0.15, -0.6], hy: -0.1 }
          : P;
    case 'kick_light':
      return wind
        ? { ...P, rH: [-0.9], rK: [1.4], lK: [0.25], torso: [-0.1] }
        : act
          ? { ...P, rH: [-1.55], rK: [0.05], lH: [0.15], lK: [0.15], torso: [-0.32] }
          : P;
    case 'special':
      if (ficha?.especial.pose === 'embestida') return poseEmbestida(wind, act, P);
      if (ficha?.especial.pose === 'barrida') return poseBarrida(act);
      // Sin pose (o `patada`): la patada alta de siempre.
      return wind
        ? { ...P, rH: [-1.1], rK: [1.6], torso: [-0.15] }
        : act
          ? { ...P, rH: [-2.1, 0, -0.1], rK: [0], lH: [0.2], lK: [0.1], torso: [-0.5], head: [0.3] }
          : P;
    case 'kick_heavy':
      return wind
        ? { ...P, rH: [-1.1], rK: [1.6], torso: [-0.15] }
        : act
          ? { ...P, rH: [-2.1, 0, -0.1], rK: [0], lH: [0.2], lK: [0.1], torso: [-0.5], head: [0.3] }
          : P;
    case 'crouch_punch':
      return wind
        ? { ...GUARD, ...CROUCH, rS: [-0.3, 0, -0.25], rE: [-0.5] }
        : act
          ? { ...P, rS: [-2.75, 0, -0.1], rE: [-0.5], torso: [-0.2, 0.45], hy: 0.03 }
          : { ...GUARD, ...CROUCH };
    case 'crouch_kick': {
      const base: Pose = { ...GUARD, ...CROUCH, hy: -0.5, torso: [0.55] };
      return act
        ? { ...base, rH: [-1.5, 0, -0.5], rK: [0], lK: [2.2], lH: [-1.15, 0, 0.12] }
        : base;
    }
    case 'grab':
      return wind || act
        ? {
            ...STANCE,
            lS: [-1.5, 0, 0.1],
            rS: [-1.5, 0, -0.1],
            lE: [-0.2],
            rE: [-0.2],
            torso: [0.25],
          }
        : P;
    default:
      return P;
  }
}

/** Lo tienen agarrado: colgando, con los brazos sueltos. */
const AGARRADO: Pose = {
  lS: [-0.2, 0, 1.1],
  lE: [-0.3],
  rS: [-0.2, 0, -1.1],
  rE: [-0.3],
  torso: [-0.5],
  head: [-0.6],
  lH: [-0.4, 0, 0.1],
  lK: [0.9],
  rH: [0.3, 0, -0.1],
  rK: [0.6],
  hy: 0.08,
  open: true,
  suelto: true,
};

function levantarse(s: FighterSnapshot): Pose {
  switch (s.getupKind) {
    case 'roll':
      // Hecho una bolita, dando vueltas mientras rueda.
      return {
        ...CROUCH,
        lS: [-2, 0, 0.4],
        rS: [-2, 0, -0.4],
        lE: [-1.8],
        rE: [-1.8],
        lK: [2.4],
        rK: [2.4],
        torso: [0.9 + ((s.stateTicks * 0.35) % (Math.PI * 2))],
        head: [0.5],
      };
    case 'attack':
      // Barrida baja mientras se incorpora.
      return {
        ...GUARD,
        ...CROUCH,
        hy: -0.5,
        torso: [0.55],
        rH: [-1.5, 0, -0.5],
        rK: [0],
        lK: [2.2],
        lH: [-1.15, 0, 0.12],
      };
    default:
      return { ...GUARD, ...CROUCH };
  }
}

/** Brazos arriba sosteniendo un objeto sobre la cabeza. */
const SOSTIENE: Pose = { lS: [-2.8, 0, 0.2], lE: [-0.4], rS: [-2.8, 0, -0.2], rE: [-0.4] };

/** Pose de pelea a partir del snapshot del motor. `t` en segundos, para el balanceo. */
export function poseDe(s: FighterSnapshot, ficha: Ficha | undefined, t: number): Pose {
  if (s.grabbed) return { ...AGARRADO, gesto: 'dolor' };
  const golpeado = s.state === 'hit' || s.state === 'knockdown' || s.state === 'ko';
  const pose: Pose = { ...poseBase(s, ficha, t), gesto: golpeado ? 'dolor' : 'furia' };
  if (s.heldProp && (s.state === 'idle' || s.state === 'walk' || s.state === 'crouch'))
    return { ...pose, ...SOSTIENE };
  return pose;
}

function poseBase(s: FighterSnapshot, ficha: Ficha | undefined, t: number): Pose {
  switch (s.state) {
    case 'attack':
      return s.airborne ? { ...poseAtaque(s, ficha), lH: [-1], lK: [1.4] } : poseAtaque(s, ficha);
    case 'walk':
      return caminar(s.x * 6 * s.facing, true);
    case 'crouch':
      return { ...GUARD, ...CROUCH };
    case 'jump':
      return { ...GUARD, lH: [-1], lK: [1.5], rH: [-0.4], rK: [1.1], torso: [0.15] };
    case 'block':
      return s.guard.crouching
        ? { ...CROUCH, ...BLOCK, torso: [0.4], head: [0.1] }
        : { ...BLOCK, ...STANCE, lK: [0.6], rK: [0.6], hy: -0.14, torso: [0.25], head: [0.25] };
    case 'hit':
      return {
        lS: [-0.4, 0, 0.8],
        lE: [-0.6],
        rS: [-0.4, 0, -0.8],
        rE: [-0.6],
        torso: [-0.42],
        head: [-0.45],
        lH: [-0.1, 0, 0.05],
        rH: [0.25, 0, -0.05],
        rK: [0.4],
        hy: -0.04,
        open: true,
      };
    case 'knockdown':
    case 'ko':
      return { ...LIE, open: true };
    case 'getup':
      return levantarse(s);
    case 'idle':
    default:
      return {
        ...GUARD,
        ...STANCE,
        torso: [0.08],
        head: [-0.05],
        hy: -0.06 + Math.sin(t * 5) * 0.015,
      };
  }
}

const GESTOS: Partial<Record<PoseEscena, Gesto>> = {
  point: 'furia',
  shout: 'furia',
  win: 'feliz',
  hug: 'feliz',
  wave: 'feliz',
  drink: 'feliz',
  cheers: 'feliz',
  ko: 'dolor',
  agarrar: 'furia',
  agarrar_carga: 'furia',
  agarrar_pina: 'furia',
  colgado: 'dolor',
  tirar: 'furia',
  aplastar: 'furia',
  pina_der: 'furia',
  pina_izq: 'furia',
  aturdido: 'dolor',
  sacudido: 'dolor',
};

/** Poses de cinemática (intro y finales), con la expresión que les toca. */
export function poseEscena(p: PoseEscena, t: number): Pose {
  const gesto = GESTOS[p];
  const pose = articularEscena(p, t);
  return gesto ? { ...pose, gesto } : pose;
}

function articularEscena(p: PoseEscena, t: number): Pose {
  const br = Math.sin(t * 3.5) * 0.012;
  switch (p) {
    case 'sit':
      return {
        ...SIT,
        torso: [0.12],
        head: [0.18],
        lS: [-0.72 + Math.sin(t * 21) * 0.07, 0, 0.1],
        lE: [-0.95],
        rS: [-0.72 + Math.sin(t * 24 + 1) * 0.07, 0, -0.1],
        rE: [-0.95],
      };
    case 'point':
      return {
        rS: [-1.55, 0, -0.05],
        rE: [-0.05],
        lS: [-0.2, 0, 0.5],
        lE: [-1.9],
        torso: [-0.08, 0.25],
        head: [-0.1 + Math.sin(t * 8) * 0.06],
        open: true,
      };
    case 'shout': {
      const k = Math.sin(t * 16) * 0.15;
      return {
        lS: [-0.9 + k, 0, 0.9],
        lE: [-0.7],
        rS: [-0.9 - k, 0, -0.9],
        rE: [-0.7],
        torso: [-0.15],
        head: [-0.25 + Math.sin(t * 9) * 0.08],
        open: true,
      };
    }
    case 'win':
      return {
        lS: [-2.9, 0, 0.25],
        lE: [-0.3],
        rS: [-2.9, 0, -0.25],
        rE: [-0.3],
        torso: [-0.15],
        head: [-0.2],
        hy: Math.abs(Math.sin(t * 6)) * 0.04,
      };
    case 'hug':
      return {
        lS: [-1.35, 0, 0.05],
        lE: [-0.2, 0, -1.25],
        rS: [-1.35, 0, -0.05],
        rE: [-0.2, 0, 1.25],
        torso: [0.08],
        head: [0.1],
        hy: br,
      };
    case 'wave':
      return { ...DOWN, rS: [-2.8, 0, -0.35], rE: [-0.4 + Math.sin(t * 10) * 0.45], hy: br };
    case 'stroll':
      return caminar(t * 8, false);
    case 'drink':
      // La mano derecha (con la lata) en la boca y la cabeza para atrás.
      return {
        ...DOWN,
        rS: [-2.1, 0, 0.35],
        rE: [-1.9],
        head: [-0.4 + Math.sin(t * 9) * 0.05],
        torso: [-0.08],
        open: true,
        hy: br,
      };
    case 'cheers':
      return {
        ...DOWN,
        rS: [-2.9, 0, -0.2],
        rE: [-0.2],
        torso: [-0.1],
        head: [-0.2],
        open: true,
        hy: br,
      };
    // --- X-ray (portadas de `xrayThiago` / `xrayJuan` del prototipo) ---
    case 'agarrar':
      return {
        ...STANCE,
        rS: [-2.3, 0, -0.15],
        rE: [-0.25],
        lS: [-1.1, 0, 0.3],
        lE: [-1.9],
        torso: [-0.1],
        hy: -0.04,
      };
    case 'agarrar_carga':
      return {
        ...STANCE,
        rS: [-2.3, 0, -0.15],
        rE: [-0.25],
        lS: [-1.2, 0, 0.25],
        lE: [-1.7],
        torso: [0, 0.3],
        hy: -0.04,
      };
    case 'agarrar_pina':
      return {
        ...STANCE,
        rS: [-2.3, 0, -0.15],
        rE: [-0.25],
        lS: [-1.8, 0, -0.05],
        lE: [-0.08],
        torso: [0.05, -0.5],
        hy: -0.04,
      };
    case 'colgado':
      return {
        lS: [-2.5, 0, 0.35],
        lE: [-1.7],
        rS: [-2.5, 0, -0.35],
        rE: [-1.7],
        head: [-0.35 + Math.sin(t * 7) * 0.05],
        lH: [-0.15, 0, 0.08],
        rH: [0.25, 0, -0.08],
        lK: [0.3],
        rK: [0.5],
        hy: 0.45,
        open: true,
        suelto: true,
      };
    case 'tirar':
      return {
        ...STANCE,
        rS: [-0.9, 0, -0.1],
        rE: [-0.1],
        lS: [-0.6, 0, 0.3],
        lE: [-1],
        torso: [0.45],
        hy: -0.1,
      };
    case 'sostener':
      return {
        ...DOWN,
        lS: [-2.9, 0, 0.3],
        lE: [-0.35],
        rS: [-2.9, 0, -0.3],
        rE: [-0.35],
        torso: [-0.15],
        head: [-0.2],
        hy: br,
      };
    case 'tomar_barril':
      return {
        ...DOWN,
        lS: [-2.75, 0, 0.35],
        lE: [-0.5],
        rS: [-2.75, 0, -0.35],
        rE: [-0.5],
        head: [-0.55 + Math.sin(t * 9) * 0.05],
        torso: [-0.25],
        open: true,
      };
    case 'sostener_camina':
      return {
        ...caminar(t * 7, false),
        lS: [-3.05, 0, 0.3],
        lE: [-0.3],
        rS: [-3.05, 0, -0.3],
        rE: [-0.3],
        torso: [-0.2],
        head: [-0.2],
      };
    case 'aplastar':
      return {
        ...STANCE,
        lS: [-1.3, 0, 0.2],
        lE: [-0.1],
        rS: [-1.3, 0, -0.2],
        rE: [-0.1],
        torso: [0.7],
        hy: -0.22,
        head: [0.3],
      };
    case 'pina_der':
    case 'pina_izq': {
      const r = p === 'pina_der';
      return {
        ...STANCE,
        hy: -0.08,
        torso: [0.15, r ? 0.45 : -0.45],
        rS: r ? [-1.6, 0, 0.04] : [-1.1, 0, -0.3],
        rE: r ? [-0.05] : [-1.9],
        lS: r ? [-1.1, 0, 0.3] : [-1.6, 0, -0.04],
        lE: r ? [-1.9] : [-0.05],
      };
    }
    case 'aturdido':
    case 'sacudido': {
      const k = p === 'sacudido' ? 1 : -1;
      return {
        lS: [-0.4, 0, 0.5],
        lE: [-0.6],
        rS: [-0.4, 0, -0.5],
        rE: [-0.6],
        torso: [-0.3, 0.25 * k],
        head: [-0.45, 0.3 * k],
        lH: [-0.1, 0, 0.06],
        rH: [0.15, 0, -0.06],
        rK: [0.3],
        open: true,
      };
    }
    case 'sacar':
      return { ...DOWN, rS: [-1.3, 0, -0.2], rE: [-0.8], torso: [-0.05], hy: br };
    case 'ko':
      return LIE;
    case 'stand':
    default:
      return { ...DOWN, hy: br };
  }
}

/**
 * Pose de un guion de cinemática (`PasoGuion.pose`): las del modelo de bloques por nombre;
 * `caminar` es la de caminar; un nombre desconocido (animación del `.glb`) queda parado.
 */
export function poseDeGuion(nombre: string, t: number): Pose {
  if (nombre === 'caminar') return poseEscena('stroll', t);
  return poseEscena(POSES_ESCENA.includes(nombre) ? (nombre as PoseEscena) : 'stand', t);
}
