/**
 * Poses procedurales del modelo de bloques (portadas del prototipo): rotaciones por
 * articulación según el estado del motor, la ranura de ataque y su fase (startup/activo).
 * Puro: no toca Three, solo devuelve números.
 */
import type { Ficha } from '../characters/ficha';
import { BACKDASH_TICKS, SIDESTEP_TICKS } from '../engine/constants';
import type { AttackData, FighterSnapshot } from '../engine/types';
import type { Zona } from '../ui/impacto';
import { POSES_PROPIAS } from './posesPropias';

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

export type Gesto = 'furia' | 'dolor' | 'feliz' | 'asombro' | 'amor' | 'dormido';

export interface Pose extends Partial<Record<Articulacion, Rot>> {
  /** Desplazamiento de la cadera (agacharse). */
  hy?: number;
  /** Cuánto se tira el cuerpo hacia adelante (m); solo visual, no mueve la caja. */
  av?: number;
  /** Cuerpo entero volcado de costado (radianes, + hacia su derecha): a punto de caerse. */
  ladeo?: number;
  /** Acostado en el piso. */
  lie?: boolean;
  /** Boca abierta. */
  open?: boolean;
  /** Manos abiertas en vez de puños (sólo los que tienen `palmas` en `cuerpo.ts`). */
  palmas?: boolean;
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
  | 'sacar'
  // X-ray cinematográficos
  | 'pina_der_baja'
  | 'pina_izq_baja'
  | 'doblado'
  | 'gancho_der_carga'
  | 'gancho_der'
  | 'gancho_izq_carga'
  | 'gancho_izq'
  | 'volteado_der'
  | 'volteado_izq'
  | 'tambaleo'
  | 'casi_cae'
  | 'reponerse'
  | 'cayendo'
  | 'ko_seco'
  | 'ko_sacudido'
  | 'mareado'
  | 'cargar_barril'
  | 'alzar_barril'
  | 'lanzar_barril_carga'
  | 'lanzar_barril'
  | 'bolsa_atras'
  | 'bolsa_arriba'
  | 'bolsa_carga'
  | 'bolsa_golpe'
  | 'jadear'
  | 'festejo_corto'
  | 'martillo_carga'
  | 'martillo'
  | 'acribillado'
  | 'como_si_nada'
  | 'agotado'
  // Finales
  | 'anonadado'
  | 'beso'
  | 'besado'
  | 'enamorado'
  | 'mano_der'
  | 'mano_izq'
  | 'paseo_der'
  | 'paseo_izq'
  | 'camina_ella'
  | 'paseo'
  | 'senalar'
  | 'botella_mostrar'
  | 'botella_destapar'
  | 'botella_beber'
  | 'botella_brindis'
  | 'botella_carga'
  | 'botella_tiro';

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
  'pina_der_baja',
  'pina_izq_baja',
  'doblado',
  'gancho_der_carga',
  'gancho_der',
  'gancho_izq_carga',
  'gancho_izq',
  'volteado_der',
  'volteado_izq',
  'tambaleo',
  'casi_cae',
  'reponerse',
  'cayendo',
  'ko_seco',
  'ko_sacudido',
  'mareado',
  'cargar_barril',
  'alzar_barril',
  'lanzar_barril_carga',
  'lanzar_barril',
  'bolsa_atras',
  'bolsa_arriba',
  'bolsa_carga',
  'bolsa_golpe',
  'jadear',
  'festejo_corto',
  'martillo_carga',
  'martillo',
  'acribillado',
  'como_si_nada',
  'agotado',
  'anonadado',
  'beso',
  'besado',
  'enamorado',
  'mano_der',
  'mano_izq',
  'paseo_der',
  'paseo_izq',
  'camina_ella',
  'paseo',
  'senalar',
  'botella_mostrar',
  'botella_destapar',
  'botella_beber',
  'botella_brindis',
  'botella_carga',
  'botella_tiro',
];

/** Rapidez con la que se llega a cada pose de guion; las que no están, 10. */
const RAPIDEZ: Readonly<Record<string, number>> = {
  agarrar_carga: 42,
  agarrar_pina: 42,
  aplastar: 42,
  pina_der: 62,
  pina_izq: 62,
  pina_der_baja: 62,
  pina_izq_baja: 62,
  sacudido: 42,
  aturdido: 42,
  doblado: 42,
  gancho_der: 34,
  gancho_izq: 34,
  volteado_der: 30,
  volteado_izq: 30,
  tambaleo: 7,
  casi_cae: 7,
  reponerse: 5,
  cayendo: 12,
  ko: 7,
  ko_seco: 12,
  ko_sacudido: 26,
  mareado: 6,
  gancho_der_carga: 8,
  gancho_izq_carga: 9,
  alzar_barril: 6,
  tomar_barril: 6,
  lanzar_barril_carga: 7,
  lanzar_barril: 26,
  bolsa_arriba: 8,
  bolsa_carga: 9,
  bolsa_golpe: 26,
  martillo_carga: 7,
  martillo: 13,
  acribillado: 45,
  como_si_nada: 9,
  agotado: 8,
  caminar: 20,
  stroll: 20,
  paseo: 20,
  paseo_der: 20,
  paseo_izq: 20,
  camina_ella: 20,
  anonadado: 7,
  beso: 7,
  besado: 12,
  enamorado: 5,
  mano_der: 7,
  mano_izq: 7,
  botella_mostrar: 8,
  botella_destapar: 14,
  botella_beber: 6,
  botella_brindis: 8,
  botella_carga: 9,
  botella_tiro: 30,
};

/** Rapidez de interpolación de una pose de guion. */
export function rapidezDeGuion(nombre: string): number {
  return POSES_PROPIAS[nombre]?.rapidez ?? RAPIDEZ[nombre] ?? 10;
}

/** Qué tan rápido se acuesta (o se para) en esa pose. */
export function caidaDeGuion(nombre: string): number {
  const propia = POSES_PROPIAS[nombre]?.caida;
  if (propia) return propia;
  return nombre === 'ko_seco' ? 11 : nombre === 'ko_sacudido' ? 20 : 6;
}

/** Pose intermedia entre `a` (k = 0) y `b` (k = 1). */
export function mezclar(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const n = (x = 0, y = 0) => x + (y - x) * k;
  const out: Pose = { ...(k < 0.5 ? a : b), hy: n(a.hy, b.hy), av: n(a.av, b.av) };
  if (a.ladeo || b.ladeo) out.ladeo = n(a.ladeo, b.ladeo);
  for (const j of ARTICULACIONES) {
    const p = a[j];
    const q = b[j];
    if (p || q) out[j] = [n(p?.[0], q?.[0]), n(p?.[1], q?.[1]), n(p?.[2], q?.[2])];
  }
  return out;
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
  // Las piernas un poco hacia arriba: si no, los talones tocan antes que la espalda y queda en el aire.
  lH: [-0.42, 0, 0.2],
  rH: [-0.2, 0, -0.2],
  lK: [0.44],
  rK: [0.08],
  lie: true,
};
const DOWN: Pose = { lS: [0.02, 0, 0.12], rS: [0.02, 0, -0.12], lE: [-0.15], rE: [-0.15] };
const BLOCK: Pose = { lS: [-1.45, 0, 0.45], lE: [-2.35], rS: [-1.45, 0, -0.45], rE: [-2.35] };

const AGACHADO_CUBIERTO: Pose = { ...CROUCH, ...BLOCK, torso: [0.4], head: [0.1] };

/** Metros que avanza el cuerpo en un ciclo completo (un paso con cada pierna), caminando tranquilo. */
const ZANCADA = 1.5;
/** Fase de `caminar` a los `t` segundos yendo a `v` metros por segundo: así los pies no patinan. */
const faseA = (t: number, v: number) => (t * v * 2 * Math.PI) / ZANCADA;

/** Subida y bajada suave alrededor de `centro`, en vueltas (0 a 1, da la vuelta). */
function loma(p: number, centro: number, ancho: number): number {
  const d = Math.abs(((((p - centro) % 1) + 1.5) % 1) - 0.5);
  return d < ancho ? (1 + Math.cos((Math.PI * d) / ancho)) / 2 : 0;
}

/**
 * Una pierna en el momento `p` del ciclo (0 a 1): apoya adelante con el talón, pasa por abajo del
 * cuerpo casi estirada hasta quedar atrás y vuelve doblando la rodilla.
 */
function pierna(p: number, amplitud: number): { cadera: number; rodilla: number } {
  return {
    cadera: -0.07 - amplitud * Math.cos(2 * Math.PI * p) - 0.16 * loma(p, 0.78, 0.22),
    rodilla: 0.07 + 0.1 * loma(p, 0.14, 0.14) + 0.95 * loma(p, 0.7, 0.27),
  };
}

/**
 * Caminata: las dos piernas hacen exactamente lo mismo, corridas medio ciclo, así cada pie pasa
 * al otro. Con `Math.sin(fase)` en 1 la izquierda está bien atrás; los brazos van al revés.
 */
function caminar(fase: number, guardia: boolean): Pose {
  const w = Math.sin(fase);
  const p = fase / (2 * Math.PI) + 0.25;
  const amplitud = guardia ? 0.54 : 0.36;
  const izq = pierna(p, amplitud);
  const der = pierna(p + 0.5, amplitud);
  return {
    ...(guardia
      ? GUARD
      : { lS: [-w * 0.42, 0, 0.1], rS: [w * 0.42, 0, -0.1], lE: [-0.3], rE: [-0.3] }),
    lH: [izq.cadera, 0, 0.04],
    lK: [izq.rodilla],
    rH: [der.cadera, 0, -0.04],
    rK: [der.rodilla],
    hy: -0.04,
    torso: [guardia ? 0.12 : 0.03, w * 0.07],
  };
}

/** Pasitos de costado: abre una pierna, junta la otra, sin cruzarlas y sin bajar la guardia. */
function deCostado(fase: number, lado: number): Pose {
  const abre = Math.max(0, Math.sin(fase));
  const junta = Math.max(0, -Math.sin(fase));
  const [izq, der] = lado > 0 ? [abre, junta] : [junta, abre];
  return {
    ...caminar(0, true),
    ladeo: -0.09 * lado,
    hy: -0.07,
    lH: [-0.22 - izq * 0.16, 0, 0.12 + (lado > 0 ? abre * 0.42 : -junta * 0.05)],
    lK: [0.4 + izq * 0.34],
    rH: [0.02 - der * 0.16, 0, -0.12 - (lado > 0 ? -junta * 0.05 : abre * 0.42)],
    rK: [0.4 + der * 0.34],
  };
}

/** Pelea 3D: el avance no se puede leer de `x`, así que el paso sale del reloj y de la velocidad. */
function caminarEn3d(s: FighterSnapshot, t: number): Pose {
  if (s.dash === 'back')
    return mezclar(ESQUIVE, ESQUIVE_CAIDA, ((s.dashTicks ?? 0) / BACKDASH_TICKS - 0.35) / 0.4);
  if (s.dash === 'run') return correr(t * 60 * Math.abs(s.vx) * 2.5);
  // Al fondo es la izquierda del que mira a la derecha, y la derecha del otro.
  const costado = (s.depth?.side ?? 0) * s.facing;
  const lado = Math.sign(costado);
  if (s.dash === 'side')
    return deCostado((Math.PI * (s.dashTicks ?? 0)) / (SIDESTEP_TICKS / 2), lado);
  if (Math.abs(costado) > Math.abs(s.vx)) return deCostado(t * 13, lado);
  return caminar(t * 60 * s.vx * 3.1 * s.facing, true);
}

/** Corrida: zancada más larga que `caminar`, el cuerpo echado adelante y los brazos bombeando. */
function correr(fase: number): Pose {
  const w = Math.sin(fase);
  const p = fase / (2 * Math.PI) + 0.25;
  const izq = pierna(p, 0.95);
  const der = pierna(p + 0.5, 0.95);
  return {
    lS: [-0.45 - w * 0.85, 0, 0.16],
    lE: [-1.7],
    rS: [-0.45 + w * 0.85, 0, -0.16],
    rE: [-1.7],
    lH: [izq.cadera - 0.12, 0, 0.04],
    lK: [izq.rodilla * 1.25],
    rH: [der.cadera - 0.12, 0, -0.04],
    rK: [der.rodilla * 1.25],
    torso: [0.4, w * 0.16],
    head: [-0.28],
    hy: -0.08,
  };
}

/** Esquive para atrás: se tira con el cuerpo echado para atrás y cae amortiguando. */
const ESQUIVE: Pose = {
  ...GUARD,
  lH: [-0.95, 0, 0.06],
  lK: [0.4],
  rH: [0.12, 0, -0.06],
  rK: [0.95],
  torso: [-0.3],
  head: [0.2],
  hy: -0.1,
  av: -0.1,
};
const ESQUIVE_CAIDA: Pose = {
  ...GUARD,
  lH: [-0.75, 0, 0.08],
  lK: [1],
  rH: [0.2, 0, -0.08],
  rK: [1],
  torso: [0.24],
  hy: -0.2,
};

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
 * Palmazo de sumo (`especial.pose: 'palma'`): en startup se planta bien abajo con la mano abierta
 * atrás; en la fase activa pisa fuerte y empuja con la palma, todo el cuerpo detrás.
 */
function posePalma(wind: boolean, act: boolean, P: Pose): Pose {
  if (wind)
    return {
      ...P,
      rS: [0.55, 0, -0.42],
      rE: [-2.15],
      lS: [-1.15, 0, 0.2],
      lE: [-0.7],
      lH: [-0.95, 0, 0.42],
      lK: [1.35],
      rH: [-0.55, 0, -0.42],
      rK: [1.25],
      torso: [0.12, -0.6],
      head: [-0.05, 0.5],
      hy: -0.24,
      av: -0.08,
      palmas: true,
    };
  if (act)
    return {
      ...P,
      rS: [-1.6, 0, 0.12],
      rE: [-0.03],
      lS: [0.35, 0, 0.45],
      lE: [-1.9],
      lH: [-1.05, 0, 0.3],
      lK: [1.05],
      rH: [0.62, 0, -0.3],
      rK: [0.3],
      torso: [0.26, 0.7],
      head: [-0.1, -0.55],
      hy: -0.2,
      av: 0.16,
      open: true,
      palmas: true,
    };
  return P;
}

/**
 * Panzazo (`especial.pose: 'panzazo'`): en startup toma envión con el cuerpo para adelante y los
 * brazos atrás; en la fase activa mete la panza adelante de todo, a la carrera.
 */
function posePanzazo(wind: boolean, act: boolean, P: Pose): Pose {
  if (wind)
    return {
      ...P,
      ...{ lS: [0.75, 0, 0.55], lE: [-0.9], rS: [0.75, 0, -0.55], rE: [-0.9] },
      lH: [-0.9, 0, 0.16],
      lK: [1.15],
      rH: [0.1, 0, -0.16],
      rK: [0.95],
      torso: [0.5],
      head: [-0.4],
      hy: -0.2,
      av: -0.16,
    };
  if (act)
    return {
      ...P,
      ...{ lS: [0.35, 0, 1.15], lE: [-1.1], rS: [0.35, 0, -1.15], rE: [-1.1] },
      lH: [-0.5, 0, 0.2],
      lK: [0.75],
      rH: [0.75, 0, -0.2],
      rK: [0.25],
      torso: [-0.42],
      head: [0.3],
      hy: -0.1,
      av: 0.26,
      open: true,
    };
  return P;
}

/** El especial que está haciendo (el de la ranura o uno extra), si tira algo con la mano. */
export function tiroDe(
  s: Pick<FighterSnapshot, 'attackSlot' | 'specialId'>,
  ficha: Ficha | undefined,
): { pose: 'lanzar' | 'revolear'; datos: AttackData; tipo: string | null } | null {
  if (!ficha || s.attackSlot !== 'special') return null;
  const extra = ficha.especiales?.find((e) => e.id === s.specialId);
  const e = extra ?? ficha.especial;
  if (e.pose !== 'lanzar' && e.pose !== 'revolear') return null;
  const datos = extra?.datos ?? ficha.especial.datos ?? ficha.ataques.special;
  return { pose: e.pose, datos, tipo: e.proyectil?.tipo ?? null };
}

/** Con qué pega cada ranura, para la estela; `null` fuera de la fase activa. */
export function extremidad(s: FighterSnapshot, ficha: Ficha): 'lE' | 'rE' | 'rK' | null {
  const slot = s.state === 'attack' ? s.attackSlot : null;
  if (!slot || slot === 'grab' || tiroDe(s, ficha)) return null;
  const { startup, active } = ficha.ataques[slot].frames;
  if (s.attackTick < startup - 2 || s.attackTick > startup + active + 2) return null;
  if (slot === 'punch_heavy') return 'lE';
  if (slot === 'punch_light' || slot === 'crouch_punch') return 'rE';
  if (slot === 'special' && ficha.especial.pose === 'embestida') return null;
  if (slot === 'special' && ficha.especial.pose === 'panzazo') return null;
  if (slot === 'special' && ficha.especial.pose === 'palma') return 'rE';
  return 'rK';
}

/**
 * Tiro por arriba del hombro (`pose: 'lanzar'`, S4): en startup lleva el brazo derecho atrás y
 * arriba con el torso echado hacia atrás; en la fase activa la suelta por arriba (brazo
 * estirado adelante, torso que acompaña); en recovery sigue el movimiento hacia abajo.
 */
function poseLanzar(wind: boolean, act: boolean, P: Pose): Pose {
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

/**
 * Tiro desde abajo (`pose: 'revolear'`): agachado, el brazo va bien para atrás y sube de un envión
 * que lo deja con la mano en alto. Es el que sale en arco.
 */
function poseRevolear(wind: boolean, act: boolean, P: Pose): Pose {
  if (wind)
    return {
      ...P,
      rS: [1.15, 0, -0.3],
      rE: [-0.25],
      lS: [-1.0, 0, 0.35],
      lE: [-0.5],
      lH: [-0.95, 0, 0.1],
      lK: [1.2],
      rH: [0.15, 0, -0.1],
      rK: [0.95],
      torso: [0.55, -0.4],
      head: [-0.45, 0.3],
      hy: -0.2,
    };
  if (act)
    return {
      ...P,
      rS: [-1.95, 0, 0.05],
      rE: [-0.1],
      lS: [0.4, 0, 0.6],
      lE: [-0.8],
      lH: [-0.3, 0, 0.08],
      lK: [0.3],
      rH: [0.3, 0, -0.08],
      rK: [0.2],
      torso: [-0.18, 0.4],
      head: [-0.2, -0.3],
      hy: -0.02,
    };
  return { ...P, rS: [-2.5, 0, 0.1], rE: [-0.5], torso: [-0.12, 0.3], head: [-0.15, -0.2] };
}

/**
 * Golpe en salto: junta el cuerpo en el aire y lo estira para abajo y adelante, a donde apunta la
 * caja. La pose queda puesta hasta que cae, y ahí amortigua doblando las rodillas.
 */
function poseAerea(s: FighterSnapshot): Pose {
  if (!s.airborne) return { ...GUARD, ...CROUCH, hy: -0.2, lK: [1.2], rH: [-0.7], rK: [1.3] };
  const slot = s.attackSlot;
  const pega = s.attackTick >= (slot === 'punch_light' || slot === 'kick_light' ? 3 : 5);
  const base: Pose = { ...GUARD, lH: [-1.25, 0, 0.1], lK: [1.9], rH: [-0.75], rK: [1.7] };
  switch (slot) {
    case 'punch_light':
      return pega
        ? { ...base, rS: [-0.95, 0, 0.05], rE: [-0.04], torso: [0.42, 0.5], head: [-0.1, -0.25] }
        : { ...base, rS: [-1.5, 0, -0.4], rE: [-2.2], torso: [0, -0.35] };
    case 'punch_heavy':
      // Martillazo a dos manos desde arriba.
      return pega
        ? {
            ...base,
            lS: [-1, 0, -0.12],
            lE: [-0.1],
            rS: [-1, 0, 0.12],
            rE: [-0.1],
            torso: [0.6],
            head: [-0.35],
          }
        : {
            ...base,
            lS: [-3, 0, 0.05],
            lE: [-0.7],
            rS: [-3, 0, -0.05],
            rE: [-0.7],
            torso: [-0.3],
          };
    case 'kick_light':
      return pega
        ? { ...base, rH: [-0.85], rK: [0.05], torso: [0.12, 0.2], rS: [0.2, 0, -0.5], rE: [-0.8] }
        : { ...base, rH: [-1.4], rK: [2], torso: [0.1] };
    default:
      // Voladora: la pierna de adelante bien estirada y el cuerpo echado para atrás.
      return pega
        ? {
            ...base,
            lH: [-0.5, 0, 0.1],
            lK: [2.1],
            rH: [-1.2, 0, -0.05],
            rK: [0],
            torso: [-0.3, 0.35],
            head: [0.2, -0.2],
            lS: [-0.5, 0, 0.9],
            rS: [0.5, 0, -0.6],
            rE: [-0.4],
          }
        : { ...base, rH: [-1.6], rK: [2.1], torso: [0.25, -0.4] };
  }
}

/** Pose de ataque: `wind` en startup, `act` en la fase activa (+4 ticks para que se lea). */
function poseAtaque(s: FighterSnapshot, ficha: Ficha | undefined): Pose {
  const slot = s.attackSlot;
  const tiro = tiroDe(s, ficha);
  const frames = tiro
    ? tiro.datos.frames
    : slot && ficha
      ? ficha.ataques[slot].frames
      : { startup: 8, active: 4, recovery: 10 };
  const wind = s.attackTick < frames.startup;
  const act = !wind && s.attackTick < frames.startup + frames.active + 4;
  const P: Pose = { ...GUARD, ...STANCE, hy: -0.06, torso: [0.1] };
  const pose = articularAtaque(s, ficha, wind, act, P);
  // Los tiros ya traen su propio final de movimiento.
  if (wind || act || tiro) return pose;
  // Recuperación: el golpe vuelve de a poco a la guardia en vez de cortarse.
  const desde = frames.startup + frames.active + 4;
  const largo = Math.max(1, frames.recovery - 6);
  const r = Math.min(1, (s.attackTick - desde) / largo);
  return mezclar(articularAtaque(s, ficha, false, true, P), pose, r * r * (3 - 2 * r));
}

function articularAtaque(
  s: FighterSnapshot,
  ficha: Ficha | undefined,
  wind: boolean,
  act: boolean,
  P: Pose,
): Pose {
  const slot = s.attackSlot;
  const tiro = tiroDe(s, ficha);
  if (tiro) return (tiro.pose === 'lanzar' ? poseLanzar : poseRevolear)(wind, act, P);
  switch (slot) {
    case 'punch_light':
      return wind
        ? { ...P, rS: [-0.95, 0, -0.35], rE: [-2.1], torso: [0.08, -0.35], av: -0.04 }
        : act
          ? {
              ...P,
              rS: [-1.62, 0, 0.1],
              rE: [-0.02],
              torso: [0.18, 0.62],
              head: [-0.05, -0.3],
              av: 0.1,
            }
          : P;
    case 'punch_heavy':
      return wind
        ? {
            ...P,
            lS: [-0.35, 0, 0.9],
            lE: [-2.1],
            torso: [-0.05, 0.75],
            head: [0, -0.45],
            rH: [0.42, 0, -0.08],
            rK: [0.55],
            hy: -0.13,
            av: -0.1,
          }
        : act
          ? {
              ...P,
              lS: [-1.66, 0, -0.2],
              lE: [-0.02],
              rS: [-0.7, 0, -0.4],
              torso: [0.3, -0.9],
              head: [-0.15, 0.5],
              lH: [-0.75, 0, 0.06],
              lK: [0.6],
              rH: [0.62, 0, -0.06],
              rK: [0.15],
              hy: -0.14,
              av: 0.2,
            }
          : P;
    case 'kick_light':
      return wind
        ? { ...P, rH: [-1.05], rK: [1.75], lK: [0.35], torso: [0.05, -0.25], av: -0.03 }
        : act
          ? {
              ...P,
              rH: [-1.6],
              rK: [0.02],
              lH: [0.2],
              lK: [0.12],
              torso: [-0.36, 0.3],
              rS: [0.3, 0, -0.5],
              rE: [-0.7],
              av: 0.12,
            }
          : P;
    case 'special':
      if (ficha?.especial.pose === 'embestida') return poseEmbestida(wind, act, P);
      if (ficha?.especial.pose === 'barrida') return poseBarrida(act);
      if (ficha?.especial.pose === 'palma') return posePalma(wind, act, P);
      if (ficha?.especial.pose === 'panzazo') return posePanzazo(wind, act, P);
      // Sin pose (o `patada`): la patada alta de siempre.
      return wind
        ? { ...P, rH: [-1.1], rK: [1.6], torso: [-0.15] }
        : act
          ? { ...P, rH: [-2.1, 0, -0.1], rK: [0], lH: [0.2], lK: [0.1], torso: [-0.5], head: [0.3] }
          : P;
    case 'kick_heavy':
      return wind
        ? {
            ...P,
            rH: [0.35, 0, -0.1],
            rK: [1.5],
            lK: [0.5],
            torso: [0.22, -0.6],
            head: [-0.1, 0.4],
            hy: -0.12,
            av: -0.08,
          }
        : act
          ? {
              ...P,
              rH: [-2.15, 0, -0.1],
              rK: [0],
              lH: [0.25],
              lK: [0.08],
              torso: [-0.55, 0.45],
              head: [0.35, -0.3],
              lS: [-0.5, 0, 0.9],
              rS: [0.5, 0, -0.6],
              rE: [-0.4],
              hy: 0.02,
              av: 0.16,
            }
          : P;
    case 'crouch_punch':
      return wind
        ? { ...GUARD, ...CROUCH, rS: [0.25, 0, -0.25], rE: [-1.1], torso: [0.4, -0.5] }
        : act
          ? {
              ...P,
              rS: [-2.8, 0, -0.05],
              rE: [-0.55],
              torso: [-0.28, 0.65],
              head: [-0.3],
              lH: [-0.1],
              lK: [0.05],
              rH: [0.1],
              rK: [0.05],
              hy: 0.05,
              av: 0.12,
            }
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
export function poseDe(
  s: FighterSnapshot,
  ficha: Ficha | undefined,
  t: number,
  zona: Zona = 'alta',
): Pose {
  if (s.grabbed) return { ...AGARRADO, gesto: 'dolor' };
  const golpeado = s.state === 'hit' || s.state === 'knockdown' || s.state === 'ko';
  const pose: Pose = { ...poseBase(s, ficha, t, zona), gesto: golpeado ? 'dolor' : 'furia' };
  if (s.heldProp && (s.state === 'idle' || s.state === 'walk' || s.state === 'crouch'))
    return { ...pose, ...SOSTIENE };
  return pose;
}

const PIERNAS_GOLPEADO: Pose = {
  lH: [-0.1, 0, 0.05],
  rH: [0.35, 0, -0.05],
  rK: [0.5],
  hy: -0.05,
};
/** Reacción según dónde pegó: la cabeza gira, se dobla del estómago, vuela para atrás... */
const REACCIONES: Readonly<Record<Zona, Pose>> = {
  alta: {
    ...PIERNAS_GOLPEADO,
    lS: [-0.4, 0, 0.8],
    lE: [-0.6],
    rS: [-0.4, 0, -0.8],
    rE: [-0.6],
    torso: [-0.42, 0.35],
    head: [-0.5, 0.65],
    av: -0.12,
  },
  media: {
    ...PIERNAS_GOLPEADO,
    lS: [-0.75, 0, 0.1],
    lE: [-1.7],
    rS: [-0.75, 0, -0.1],
    rE: [-1.7],
    torso: [0.75],
    head: [0.35],
    lK: [0.45],
    hy: -0.12,
    av: -0.18,
  },
  gancho: {
    ...PIERNAS_GOLPEADO,
    lS: [-0.7, 0, 1.2],
    lE: [-0.3],
    rS: [-0.7, 0, -1.2],
    rE: [-0.3],
    torso: [-0.62],
    head: [-0.8],
    hy: 0.02,
    av: -0.08,
  },
  baja: {
    lS: [-1.2, 0, 0.7],
    lE: [-0.5],
    rS: [-1.2, 0, -0.7],
    rE: [-0.5],
    torso: [0.5],
    head: [-0.2],
    lH: [-0.7],
    lK: [1.1],
    rH: [0.5],
    rK: [0.8],
    hy: -0.14,
  },
};

/** Guardia en movimiento: el rápido va a los saltitos, el pesado se hamaca. */
function guardia(ficha: Ficha | undefined, t: number): Pose {
  const v = ficha?.stats.velocidad ?? 6;
  const paso = t * (3.2 + v * 0.32);
  const salto = Math.abs(Math.sin(paso));
  const vaiven = Math.sin(paso * 0.5);
  return {
    lS: [-1.1 + vaiven * 0.09, 0, 0.3],
    lE: [-1.9 - salto * 0.08],
    rS: [-1 - vaiven * 0.09, 0, -0.3],
    rE: [-2 + salto * 0.08],
    lH: [-0.35 - salto * 0.05, 0, 0.06],
    lK: [0.35 + (1 - salto) * 0.14],
    rH: [0.3 - salto * 0.05, 0, -0.06],
    rK: [0.3 + (1 - salto) * 0.16],
    torso: [0.1, vaiven * 0.1],
    head: [-0.05, -vaiven * 0.08],
    hy: -0.075 + salto * (0.006 + v * 0.0035),
    av: vaiven * 0.025,
  };
}

function poseBase(s: FighterSnapshot, ficha: Ficha | undefined, t: number, zona: Zona): Pose {
  switch (s.state) {
    case 'attack':
      return s.airAttack ? poseAerea(s) : poseAtaque(s, ficha);
    case 'walk':
      if (s.depth) return caminarEn3d(s, t);
      if (s.dash === 'run') return correr(s.x * 2.5 * s.facing);
      if (s.dash === 'back')
        return mezclar(ESQUIVE, ESQUIVE_CAIDA, ((s.dashTicks ?? 0) / BACKDASH_TICKS - 0.35) / 0.4);
      // Con la distancia recorrida: para atrás, el paso va al revés.
      return caminar(s.x * 3.1 * s.facing, true);
    case 'crouch':
      return s.crouchGuard ? AGACHADO_CUBIERTO : { ...GUARD, ...CROUCH };
    case 'jump':
      return { ...GUARD, lH: [-1], lK: [1.5], rH: [-0.4], rK: [1.1], torso: [0.15] };
    case 'block':
      return s.guard.crouching
        ? AGACHADO_CUBIERTO
        : { ...BLOCK, ...STANCE, lK: [0.6], rK: [0.6], hy: -0.14, torso: [0.25], head: [0.25] };
    case 'hit':
      // Pega de lleno y se va recomponiendo a medida que se le pasa el aturdimiento.
      return {
        ...mezclar({ ...GUARD, ...STANCE }, REACCIONES[zona], Math.min(1, 0.25 + s.hitstun / 9)),
        open: true,
      };
    case 'knockdown':
    case 'ko':
      return { ...LIE, open: true };
    case 'getup':
      return levantarse(s);
    case 'idle':
    default:
      return guardia(ficha, t);
  }
}

const GESTOS: Partial<Record<PoseEscena, Gesto>> = {
  point: 'furia',
  senalar: 'furia',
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
  pina_der_baja: 'furia',
  pina_izq_baja: 'furia',
  doblado: 'dolor',
  gancho_der_carga: 'furia',
  gancho_der: 'furia',
  gancho_izq_carga: 'furia',
  gancho_izq: 'furia',
  volteado_der: 'dolor',
  volteado_izq: 'dolor',
  tambaleo: 'dolor',
  casi_cae: 'dolor',
  reponerse: 'dolor',
  cayendo: 'dolor',
  ko_seco: 'dolor',
  ko_sacudido: 'dolor',
  mareado: 'dolor',
  tomar_barril: 'feliz',
  lanzar_barril_carga: 'furia',
  lanzar_barril: 'furia',
  bolsa_arriba: 'feliz',
  bolsa_carga: 'furia',
  bolsa_golpe: 'furia',
  festejo_corto: 'feliz',
  martillo_carga: 'furia',
  martillo: 'furia',
  agotado: 'dolor',
  anonadado: 'asombro',
  beso: 'amor',
  besado: 'asombro',
  enamorado: 'amor',
  mano_der: 'amor',
  mano_izq: 'feliz',
  paseo_der: 'amor',
  paseo_izq: 'feliz',
  camina_ella: 'feliz',
  paseo: 'feliz',
  botella_mostrar: 'feliz',
  botella_beber: 'feliz',
  botella_brindis: 'feliz',
  botella_carga: 'furia',
  botella_tiro: 'furia',
};

/** Bien parado, con las piernas abiertas. */
const PLANTADO: Pose = {
  lH: [-0.22, 0, 0.16],
  lK: [0.24],
  rH: [0.06, 0, -0.16],
  rK: [0.22],
};

/** Brazo que va de la mano con el de al lado (`s`: 1 el izquierdo, -1 el derecho). */
const mano = (s: 1 | -1, vaiven: number): Pose => {
  const brazo: Rot = [-0.05 + vaiven, 0, s * 0.15];
  return s > 0 ? { lS: brazo, lE: [-0.06] } : { rS: brazo, rE: [-0.06] };
};

/** La misma pose del otro lado: cambia izquierda por derecha. */
function espejar(p: Pose): Pose {
  const dar = (r: Rot | undefined): Rot => (r ? [r[0], -(r[1] ?? 0), -(r[2] ?? 0)] : [0]);
  return {
    ...p,
    lS: dar(p.rS),
    rS: dar(p.lS),
    lE: dar(p.rE),
    rE: dar(p.lE),
    lH: dar(p.rH),
    rH: dar(p.lH),
    lK: dar(p.rK),
    rK: dar(p.lK),
    torso: dar(p.torso),
    head: dar(p.head),
    ladeo: -(p.ladeo ?? 0),
  };
}

const GANCHO_IZQ_CARGA: Pose = {
  lS: [0.3, 0, 0.95],
  lE: [-1.75],
  rS: [-1.15, 0, -0.35],
  rE: [-2.1],
  torso: [0.16, 0.85, 0.12],
  head: [0, -0.6],
  lH: [0.25, 0, 0.14],
  lK: [0.75],
  rH: [-0.45, 0, -0.12],
  rK: [0.55],
  av: -0.08,
};
const GANCHO_IZQ: Pose = {
  lS: [-0.12, 0, 1.5],
  lE: [-1.2],
  rS: [-0.75, 0, -0.45],
  rE: [-2.2],
  torso: [0.2, -1.15, -0.12],
  head: [0, 0.7],
  lH: [0.55, 0, 0.12],
  lK: [0.5],
  rH: [-0.65, 0, -0.1],
  rK: [0.55],
  av: 0.12,
  open: true,
};
/** Cabeza y torso girados de un sopapo, el cuerpo volcado para la derecha. */
const VOLTEADO: Pose = {
  lS: [-0.9, 0, 1.35],
  lE: [-0.4],
  rS: [-0.3, 0, -0.9],
  rE: [-0.5],
  torso: [-0.1, -0.7, 0.38],
  head: [-0.15, -0.85, 0.4],
  lH: [-0.1, 0, 0.42],
  lK: [0.25],
  rH: [-0.2, 0, -0.2],
  rK: [0.6],
  ladeo: 0.28,
  open: true,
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
    case 'senalar':
      // Al que está en el piso: brazo estirado para abajo y la mirada ahí.
      return {
        ...PLANTADO,
        rS: [-1.02 + Math.sin(t * 9) * 0.05, 0, -0.02],
        rE: [-0.04],
        lS: [0.35, 0, 0.62],
        lE: [-1.75, 0, -0.5],
        torso: [0.1, 0.22],
        head: [0.24 + Math.sin(t * 8) * 0.05, -0.12],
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
      // Bien echado para atrás, con el barril volcado sobre la boca.
      return {
        ...PLANTADO,
        lS: [-2.4, 0, 0.16],
        lE: [-0.14],
        rS: [-2.4, 0, -0.16],
        rE: [-0.14],
        head: [-0.6 + Math.sin(t * 11) * 0.035],
        torso: [-0.14 + Math.sin(t * 5.5) * 0.015],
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
    case 'pina_der_baja':
    case 'pina_izq_baja': {
      // Al cuerpo: agachado, el puño entra a la altura de las costillas.
      const r = p === 'pina_der_baja';
      const pega: Rot = [-0.8, 0, r ? 0.06 : -0.06];
      return {
        ...STANCE,
        lH: [-0.85, 0, 0.06],
        lK: [0.95],
        rH: [0.25, 0, -0.06],
        rK: [0.95],
        torso: [0.42, r ? 0.55 : -0.55],
        head: [-0.3, r ? -0.3 : 0.3],
        rS: r ? pega : [-1.0, 0, -0.35],
        rE: r ? [-0.9] : [-2.1],
        lS: r ? [-1.0, 0, 0.35] : pega,
        lE: r ? [-2.1] : [-0.9],
      };
    }
    case 'doblado':
      return {
        lS: [-0.75, 0, 0.15],
        lE: [-1.6],
        rS: [-0.75, 0, -0.15],
        rE: [-1.6],
        torso: [0.62],
        head: [-0.1],
        lH: [-0.5, 0, 0.08],
        lK: [0.7],
        rH: [0.1, 0, -0.08],
        rK: [0.6],
        open: true,
      };
    // --- Ganchos de Thiago: van de costado, por eso el brazo sale a la altura del hombro ---
    case 'gancho_der_carga':
      return espejar(GANCHO_IZQ_CARGA);
    case 'gancho_der':
      return espejar(GANCHO_IZQ);
    case 'gancho_izq_carga':
      return GANCHO_IZQ_CARGA;
    case 'gancho_izq':
      return GANCHO_IZQ;
    // --- El que los recibe: sale despedido para su derecha (o su izquierda) ---
    case 'volteado_der':
      return VOLTEADO;
    case 'volteado_izq':
      return espejar(VOLTEADO);
    case 'tambaleo': {
      const w = Math.sin(t * 13) * 0.25;
      return {
        lS: [-0.3 + w, 0, 1.7],
        lE: [-0.35],
        rS: [-0.2 - w, 0, -1.1],
        rE: [-0.3],
        torso: [0.12, 0.35, 0.28],
        head: [0.05, 0.1, 0.25],
        lH: [-0.25, 0, 0.62],
        lK: [0.55],
        rH: [-0.35 + w * 0.6, 0, -0.32],
        rK: [0.75],
        ladeo: 0.42,
        open: true,
      };
    }
    case 'casi_cae':
      // Queda en una pata, con la mano derecha apoyada en el piso.
      return {
        lS: [-0.35 + Math.sin(t * 15) * 0.12, 0, 2.0],
        lE: [-0.25],
        rS: [-0.12, 0, -1.22],
        rE: [-0.12],
        torso: [0.22, 0.12, 0.5],
        head: [-0.15, 0.25, -0.2],
        lH: [-0.15, 0, 0.72 + Math.sin(t * 9) * 0.05],
        lK: [0.35],
        rH: [-1.0, 0, -0.42],
        rK: [1.5],
        ladeo: 0.6,
        open: true,
      };
    case 'reponerse':
      return {
        lS: [-0.35, 0, 0.75],
        lE: [-0.6],
        rS: [-0.75, 0, -0.35],
        rE: [-1.3],
        torso: [0.42, 0.1, 0.12],
        head: [0.22, 0, 0.1],
        lH: [-0.45, 0, 0.24],
        lK: [0.7],
        rH: [-0.35, 0, -0.16],
        rK: [0.8],
        ladeo: 0.06,
        open: true,
      };
    case 'mareado': {
      // Parado de milagro: se hamaca y la cabeza le da vueltas.
      const v = Math.sin(t * 5);
      return {
        lS: [-0.15, 0, 0.3 + v * 0.06],
        lE: [-0.35],
        rS: [-0.15, 0, -0.3 + v * 0.06],
        rE: [-0.35],
        torso: [0.1, 0, v * 0.07],
        head: [0.12 + Math.cos(t * 5) * 0.12, 0, v * 0.16],
        lH: [-0.18, 0, 0.12],
        lK: [0.32],
        rH: [0.06, 0, -0.12],
        rK: [0.34],
        ladeo: v * 0.05,
        open: true,
      };
    }
    case 'cayendo':
      return {
        lS: [-0.9, 0, 1.5],
        lE: [-0.3],
        rS: [-1.6, 0, -0.8],
        rE: [-0.4],
        torso: [-0.35, -0.3, -0.25],
        head: [-0.4, -0.5, -0.25],
        lH: [-0.7, 0, 0.2],
        lK: [0.8],
        rH: [-0.25, 0, -0.45],
        rK: [0.5],
        ladeo: -0.55,
        open: true,
      };
    case 'ko_seco':
    case 'ko':
      return LIE;
    case 'ko_sacudido':
      // Ya en el piso: el golpe le hace saltar brazos y piernas.
      return {
        ...LIE,
        lS: [-1.9, 0, 0.9],
        rS: [-1.9, 0, -0.9],
        lE: [-0.7],
        rE: [-0.7],
        torso: [0.28],
        head: [0.3],
        lH: [-0.95, 0, 0.25],
        lK: [0.5],
        rH: [-0.7, 0, -0.25],
        rK: [0.35],
        open: true,
      };
    // --- El barril ---
    case 'cargar_barril':
      return {
        ...PLANTADO,
        lH: [-0.85, 0, 0.2],
        lK: [1.2],
        rH: [-0.6, 0, -0.2],
        rK: [1.15],
        lS: [-0.75, 0, 0.1],
        lE: [-0.7],
        rS: [-0.75, 0, -0.1],
        rE: [-0.7],
        torso: [0.4],
        head: [0.1],
      };
    case 'alzar_barril':
      return {
        ...PLANTADO,
        lS: [-2.75, 0, 0.16],
        lE: [-0.35],
        rS: [-2.75, 0, -0.16],
        rE: [-0.35],
        torso: [-0.12],
        head: [-0.35],
      };
    case 'jadear':
      return {
        ...PLANTADO,
        lS: [-1.25, 0, 0.12],
        lE: [-0.95],
        rS: [-1.25, 0, -0.12],
        rE: [-0.95],
        torso: [-0.1 + Math.sin(t * 7) * 0.03],
        head: [-0.2],
        open: true,
      };
    case 'lanzar_barril_carga':
      return {
        ...PLANTADO,
        lH: [-0.5, 0, 0.1],
        lK: [0.45],
        rH: [0.45, 0, -0.1],
        rK: [0.5],
        lS: [-3.0, 0, 0.16],
        lE: [-1.05],
        rS: [-3.0, 0, -0.16],
        rE: [-1.05],
        torso: [-0.42],
        head: [0.1],
        open: true,
      };
    case 'lanzar_barril':
      return {
        ...PLANTADO,
        lH: [-0.95, 0, 0.1],
        lK: [0.85],
        rH: [0.6, 0, -0.1],
        rK: [0.25],
        lS: [-1.45, 0, 0.16],
        lE: [-0.08],
        rS: [-1.45, 0, -0.16],
        rE: [-0.08],
        torso: [0.5],
        head: [-0.35],
        av: 0.14,
        open: true,
      };
    // --- La bolsa de papas: siempre en la mano derecha ---
    case 'bolsa_atras':
      return {
        ...PLANTADO,
        rS: [0.75, 0, -0.35],
        rE: [-0.35],
        lS: [-0.5, 0, 0.3],
        lE: [-1.2],
        torso: [0.12, -0.6],
        head: [0, 0.5],
      };
    case 'bolsa_arriba':
      return {
        ...PLANTADO,
        rS: [-2.5 + Math.sin(t * 4) * 0.02, 0, -0.78],
        rE: [-0.18],
        lS: [-0.25, 0, 0.55],
        lE: [-1.75],
        torso: [-0.06, 0.12],
        head: [0.3, -0.12],
        open: true,
      };
    case 'bolsa_carga':
      return {
        ...PLANTADO,
        lH: [-0.5, 0, 0.08],
        lK: [0.45],
        rH: [0.4, 0, -0.08],
        rK: [0.55],
        rS: [-3.1, 0, -0.35],
        rE: [-1.0],
        lS: [-1.2, 0, 0.35],
        lE: [-0.7],
        torso: [-0.3, -0.5],
        head: [0.05, 0.4],
        open: true,
      };
    case 'bolsa_golpe':
      return {
        ...PLANTADO,
        lH: [-0.85, 0, 0.08],
        lK: [0.8],
        rH: [0.55, 0, -0.08],
        rK: [0.25],
        rS: [-1.75, 0, 0.32],
        rE: [-0.06],
        lS: [0.2, 0, 0.5],
        lE: [-0.9],
        torso: [0.42, 0.5],
        head: [-0.3, -0.4],
        av: 0.1,
        open: true,
      };
    // --- Barrilazo de arriba hacia abajo, parado encima del otro ---
    case 'martillo_carga':
      return {
        ...PLANTADO,
        lH: [-0.12, 0, 0.24],
        lK: [0.1],
        rH: [0.04, 0, -0.24],
        rK: [0.1],
        lS: [-2.95, 0, 0.14],
        lE: [-0.2],
        rS: [-2.95, 0, -0.14],
        rE: [-0.2],
        torso: [-0.12],
        head: [0.32],
        open: true,
      };
    case 'martillo':
      return {
        ...PLANTADO,
        lH: [-1.0, 0, 0.3],
        lK: [1.15],
        rH: [-0.75, 0, -0.3],
        rK: [1.1],
        lS: [-1.62, 0, 0.12],
        lE: [-0.12],
        rS: [-1.62, 0, -0.12],
        rE: [-0.12],
        torso: [1.08],
        head: [-0.55],
        open: true,
      };
    // --- El chiste de Juan: mil piñas y el otro ni se entera ---
    case 'acribillado': {
      const v = Math.sin(t * 62);
      const w = Math.sin(t * 47 + 1);
      return {
        lS: [-0.12 + w * 0.05, 0, 0.2 + v * 0.04],
        lE: [-0.25],
        rS: [-0.12 - w * 0.05, 0, -0.2 + v * 0.04],
        rE: [-0.25],
        torso: [-0.04 + v * 0.05, w * 0.09],
        head: [-0.05 + w * 0.08, v * 0.16, w * 0.05],
        lH: [-0.12, 0, 0.12],
        lK: [0.14],
        rH: [0.1, 0, -0.12],
        rK: [0.14],
      };
    }
    case 'como_si_nada':
      // Manos en la cintura y que no con la cabeza.
      return {
        lS: [0.28, 0, 0.82],
        lE: [-1.35, 0, -0.95],
        rS: [0.28, 0, -0.82],
        rE: [-1.35, 0, 0.95],
        torso: [-0.05],
        head: [0.08, Math.sin(t * 7.5) * 0.34],
        lH: [-0.08, 0, 0.13],
        lK: [0.08],
        rH: [0.06, 0, -0.13],
        rK: [0.08],
      };
    case 'agotado':
      // Doblado, con las manos en las rodillas, sin aire.
      return {
        lS: [-0.95, 0, 0.12],
        lE: [-0.3],
        rS: [-0.95, 0, -0.12],
        rE: [-0.3],
        torso: [0.82 + Math.sin(t * 9) * 0.05],
        head: [-0.42 + Math.sin(t * 9) * 0.06],
        lH: [-0.55, 0, 0.16],
        lK: [0.72],
        rH: [-0.45, 0, -0.16],
        rK: [0.7],
        open: true,
      };
    // --- Final de Juan ---
    case 'anonadado':
      // Se le cae la mandíbula y se le aflojan los brazos.
      return {
        lS: [0.06, 0, 0.09],
        rS: [0.06, 0, -0.09],
        lE: [-0.12],
        rE: [-0.12],
        torso: [-0.07 + Math.sin(t * 2.2) * 0.012],
        head: [0.02 + Math.sin(t * 1.7) * 0.03, Math.sin(t * 0.9) * 0.05, 0.05],
        lH: [-0.05, 0, 0.05],
        lK: [0.06],
        rH: [0.04, 0, -0.05],
        rK: [0.06],
        open: true,
      };
    case 'beso':
      // De costado a él: se estira, le apoya una mano en el hombro y le da el beso en el cachete.
      return {
        lS: [-1.18, 0, 0.12],
        lE: [-0.75],
        rS: [0.25, 0, -0.2],
        rE: [-0.5],
        torso: [0.24],
        head: [-0.12, 0, 0.06],
        lH: [-0.08, 0, 0.03],
        rH: [0.3, 0, -0.03],
        rK: [0.75],
      };
    case 'besado':
      return {
        lS: [0.02, 0, 0.16],
        rS: [0.02, 0, -0.1],
        lE: [-0.3],
        rE: [-0.2],
        torso: [-0.02, 0, 0.05],
        head: [-0.03, 0.1, 0.1],
        lH: [-0.04, 0, 0.05],
        rH: [0.04, 0, -0.05],
      };
    case 'enamorado': {
      const v = Math.sin(t * 2.6);
      return {
        lS: [-0.05, 0, 0.12 + v * 0.03],
        rS: [-0.05, 0, -0.12 + v * 0.03],
        lE: [-0.25],
        rE: [-0.25],
        torso: [-0.03, 0, v * 0.045],
        head: [-0.08, -0.12, 0.1 + v * 0.05],
        lH: [-0.04, 0, 0.05],
        rH: [0.04, 0, -0.05],
      };
    }
    case 'mano_der':
      return { ...DOWN, ...mano(-1, 0), head: [0.02, -0.3, 0.06], hy: br };
    case 'mano_izq':
      return { ...DOWN, ...mano(1, 0), head: [0.02, 0.3, -0.06], hy: br };
    case 'paseo_der': {
      const f = faseA(t, 1.38);
      return {
        ...caminar(f, false),
        ...mano(-1, Math.sin(f) * 0.12),
        torso: [0.02, 0, Math.sin(f) * 0.02],
        head: [-0.02, -0.28 + Math.sin(t * 1.1) * 0.16, 0.07],
      };
    }
    case 'paseo_izq': {
      const f = faseA(t, 1.38);
      return {
        ...caminar(f, false),
        ...mano(1, Math.sin(f) * 0.12),
        torso: [0.02, 0, Math.sin(f) * 0.05],
        head: [0, 0.3 + Math.sin(t * 0.8) * 0.12, -0.05],
      };
    }
    case 'camina_ella': {
      // Paso de pasarela: cadera que se hamaca y brazos sueltos.
      const f = faseA(t, 1.44);
      const w = Math.sin(f);
      const paso = caminar(f, false);
      return {
        ...paso,
        lS: [-w * 0.34, 0, 0.14],
        rS: [w * 0.34, 0, -0.14],
        lE: [-0.3],
        rE: [-0.3],
        lH: [paso.lH![0], 0, -0.02],
        rH: [paso.rH![0], 0, 0.02],
        torso: [-0.02, w * 0.1, w * 0.075],
        head: [0, -w * 0.08, -w * 0.05],
      };
    }
    // --- Final de Thiago ---
    case 'paseo': {
      const f = faseA(t, 1.45);
      const w = Math.sin(f);
      return {
        ...caminar(f, false),
        lS: [-w * 0.42, 0, 0.2],
        rS: [w * 0.42, 0, -0.2],
        lE: [-0.35],
        rE: [-0.35],
        torso: [-0.03, w * 0.09, w * 0.05],
        head: [0, -w * 0.06],
      };
    }
    case 'botella_mostrar':
      return {
        ...PLANTADO,
        rS: [-0.44, 0.05, 0.39],
        rE: [-1.07, 0.42],
        lS: [0.02, 0, 0.2],
        lE: [-0.4],
        torso: [0.03],
        head: [0.25, -0.18],
      };
    case 'botella_destapar':
      return {
        ...PLANTADO,
        rS: [-0.44, 0.05, 0.39],
        rE: [-1.07, 0.42],
        lS: [-1.69, -0.36, -0.74],
        lE: [-0.55, -0.25],
        torso: [0.03],
        head: [0.25, -0.18],
      };
    case 'botella_beber':
      // El brazo sale de una cuenta (cinemática inversa): el pico cae justo en la boca.
      return {
        ...PLANTADO,
        rS: [-1.82, 0.97, -0.33],
        rE: [-1.31],
        lS: [0.15, 0, 0.32],
        lE: [-0.5],
        torso: [-0.24],
        head: [-0.9],
        open: true,
      };
    case 'botella_brindis':
      // Brazo estirado al frente: la botella queda parada, brindándole a la cámara.
      return {
        ...PLANTADO,
        rS: [-1.62 + Math.sin(t * 6) * 0.04, 0.05, -0.2],
        rE: [-0.12],
        lS: [0.12, 0, 0.42],
        lE: [-1.0],
        torso: [-0.1, 0.16],
        head: [-0.14 + Math.sin(t * 6) * 0.03, -0.24],
        open: true,
      };
    case 'botella_carga':
      return {
        ...PLANTADO,
        lH: [-0.6, 0, 0.12],
        lK: [0.55],
        rH: [0.3, 0, -0.12],
        rK: [0.4],
        rS: [-2.95, 0, -0.3],
        rE: [-0.85],
        lS: [-0.9, 0, 0.55],
        lE: [-0.5],
        torso: [-0.28, -0.42],
        head: [0.2, 0.35],
        open: true,
      };
    case 'botella_tiro':
      return {
        ...PLANTADO,
        lH: [-0.85, 0, 0.12],
        lK: [0.95],
        rH: [0.35, 0, -0.12],
        rK: [0.7],
        rS: [-0.75, 0, 0.12],
        rE: [-0.06],
        lS: [0.45, 0, 0.5],
        lE: [-0.5],
        torso: [0.62, 0.38],
        head: [0.05, -0.25],
        open: true,
      };
    case 'festejo_corto':
      return {
        ...PLANTADO,
        lS: [-2.7, 0, 0.45],
        lE: [-0.55 + Math.sin(t * 9) * 0.12],
        rS: [-2.7, 0, -0.45],
        rE: [-0.55 + Math.sin(t * 9) * 0.12],
        torso: [-0.12],
        head: [-0.25],
        open: true,
      };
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
  const propia = POSES_PROPIAS[nombre];
  if (propia) return propia.pose(t);
  return poseEscena(POSES_ESCENA.includes(nombre) ? (nombre as PoseEscena) : 'stand', t);
}
