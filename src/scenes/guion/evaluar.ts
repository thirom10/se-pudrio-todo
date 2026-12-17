/**
 * Evaluador puro de guiones de cinemática (`Guion` de `characters/ficha.ts`): dado un tick,
 * devuelve dónde está y qué hace cada actor, qué frase se ve, la utilería, la cámara y los
 * efectos. No toca React ni Three: la escena lo llama cada frame y lo dibuja.
 *
 * Coordenadas locales del guion (metros): origen = `yo` al empezar, +x hacia el rival.
 */
import type {
  ActorGuion,
  CamaraGuion,
  EfectoGuion,
  Guion,
  HuesoGuion,
  PasoGuion,
  PuntoGuion,
} from '../../characters/ficha';

export type V3 = [number, number, number];

export interface EstadoActor {
  id: ActorGuion;
  x: number;
  z: number;
  /** 1 adelante (+x), -1 atrás, 0 a cámara. */
  mira: number;
  /** Pose actual; `caminar` mientras camina. */
  pose: string;
  /** Ticks desde que empezó la pose (para animaciones que no son loop). */
  poseTicks: number;
  caminando: boolean;
  visible: boolean;
}

export interface EstadoUtileria {
  id: string;
  tipo: string;
  visible: boolean;
  x: number;
  y: number;
  z: number;
  /** Actor en cuya mano está; la escena la cuelga de la mano y `x/y/z` es aproximado. */
  mano: ActorGuion | null;
  roto: boolean;
  /** Ticks desde que se rompió (0 si no está rota). */
  rotoTicks: number;
}

export interface Subtitulo {
  quien: ActorGuion;
  texto: string;
  voz?: string;
  desde: number;
  hasta: number;
}

export interface EncuadreLocal {
  pos: V3;
  mira: V3;
  rapidez: number;
}

export interface EfectoActivo {
  tipo: EfectoGuion;
  /** 0 al empezar, 1 al terminar. */
  progreso: number;
}

export interface GolpeActivo {
  actor: ActorGuion;
  a: ActorGuion;
  peso: number;
  hueso: HuesoGuion;
  /** Ticks desde el impacto. */
  hace: number;
}

export interface EstadoGuion {
  tick: number;
  terminado: boolean;
  actores: Record<ActorGuion, EstadoActor>;
  subtitulo: Subtitulo | null;
  utileria: EstadoUtileria[];
  camara: EncuadreLocal;
  efectos: EfectoActivo[];
  golpe: GolpeActivo | null;
}

/** Cómo arranca cada actor; lo que falte toma el default. */
export interface InicioActor {
  x?: number;
  z?: number;
  mira?: number;
  pose?: string;
  visible?: boolean;
}
export type InicioGuion = Partial<Record<ActorGuion, InicioActor>>;

/** Duración default de lo que no trae `duracion`, en ticks. */
export const DURACION_EFECTO: Readonly<Record<EfectoGuion, number>> = {
  flash: 8,
  camara_lenta: 24,
  temblor: 18,
};
export const DURACION_GOLPE = 20;
/** El guion avanza a este ritmo durante `camara_lenta`. */
export const RITMO_LENTO = 0.4;
/** Distancia default del rival al empezar. */
export const RIVAL_X = 1.6;

/** Ticks que se ve una frase sin `duracion`: según el largo, entre 1,2 y 4 s. */
export function ticksDeFrase(texto: string): number {
  return Math.round(60 * Math.min(4, 1.2 + texto.length * 0.05));
}

interface Pista {
  de: V3;
  a: V3;
  t0: number;
  t1: number;
}
const fija = (p: V3): Pista => ({ de: p, a: p, t0: 0, t1: 0 });
function enPista(p: Pista, t: number): V3 {
  if (t >= p.t1 || p.t1 <= p.t0) return p.a;
  if (t <= p.t0) return p.de;
  const k = (t - p.t0) / (p.t1 - p.t0);
  return [0, 1, 2].map((i) => p.de[i]! + (p.a[i]! - p.de[i]!) * k) as V3;
}

interface Actor {
  pista: Pista;
  mira: number;
  pose: string;
  poseDesde: number;
  visible: boolean;
  caminaDesde: number;
  caminaHasta: number;
}

interface Objeto {
  tipo: string;
  visible: boolean;
  pista: Pista;
  mano: ActorGuion | null;
  rotoDesde: number | null;
}

const ALTURA_MANO = 1.2;

/** Pasos ordenados por `desde`, estable (a igual tick, el que está más abajo en la lista gana). */
function ordenados(guion: Guion): PasoGuion[] {
  return [...guion.pasos].sort((a, b) => a.desde - b.desde);
}

/**
 * Estado del guion en `tick` (se acota a la duración). Un tick negativo devuelve el estado
 * inicial antes de cualquier paso (sirve para mostrar la escena quieta antes de arrancar).
 */
export function evaluarGuion(guion: Guion, tick: number, inicio: InicioGuion = {}): EstadoGuion {
  const t = Math.min(guion.duracion, tick);
  const ids = ['yo', 'rival', ...(guion.invitados ?? [])];
  const actores = new Map<ActorGuion, Actor>();
  for (const id of ids) {
    const i = inicio[id] ?? {};
    const def =
      id === 'yo'
        ? { x: 0, mira: 1, pose: 'stand', visible: true }
        : id === 'rival'
          ? { x: RIVAL_X, mira: -1, pose: 'ko', visible: true }
          : { x: 0, mira: 1, pose: 'stand', visible: false };
    actores.set(id, {
      pista: fija([i.x ?? def.x, 0, i.z ?? 0]),
      mira: i.mira ?? def.mira,
      pose: i.pose ?? def.pose,
      poseDesde: 0,
      visible: i.visible ?? def.visible,
      caminaDesde: -1,
      caminaHasta: -1,
    });
  }
  const objetos = new Map<string, Objeto>();
  let subtitulo: Subtitulo | null = null;
  let camara: { spec: CamaraGuion; actor: ActorGuion } | null = null;
  const efectos: EfectoActivo[] = [];
  let golpe: GolpeActivo | null = null;

  const posDe = (id: ActorGuion | undefined, s: number): V3 => {
    const a = id ? actores.get(id) : undefined;
    return a ? enPista(a.pista, s) : [0, 0, 0];
  };
  const resolver = (p: PuntoGuion, s: number): V3 => {
    const b: V3 = p.desde ? posDe(p.desde, s) : [0, 0, 0];
    return [b[0] + p.x, p.y ?? 0, b[2] + (p.z ?? 0)];
  };

  for (const p of ordenados(guion)) {
    const s = p.desde;
    if (s > t) break;
    const quien = p.actor ?? 'yo';
    const a = actores.get(quien);
    if (a) {
      if (p.visible !== undefined) a.visible = p.visible;
      if (p.pose) {
        a.pose = p.pose;
        a.poseDesde = s;
      }
      if (p.mover) {
        const de = enPista(a.pista, s);
        const hacia = resolver(p.mover.a, s);
        hacia[1] = 0;
        a.pista = { de, a: hacia, t0: s, t1: s + (p.duracion ?? 0) };
        const dx = hacia[0] - de[0];
        if (!p.mirar && p.mover.caminando && Math.abs(dx) > 1e-6) a.mira = Math.sign(dx);
        a.caminaDesde = p.mover.caminando ? s : -1;
        a.caminaHasta = p.mover.caminando ? s + (p.duracion ?? 0) : -1;
      }
      if (p.mirar) {
        if (p.mirar === 'adelante') a.mira = 1;
        else if (p.mirar === 'atras') a.mira = -1;
        else if (p.mirar === 'camara') a.mira = 0;
        else {
          const dx = posDe(p.mirar.a, s)[0] - enPista(a.pista, s)[0];
          if (Math.abs(dx) > 1e-6) a.mira = Math.sign(dx);
        }
      }
    }
    if (p.linea) {
      // La última frase empezada reemplaza a la anterior; se ve hasta que termina su duración.
      subtitulo = {
        quien: p.linea.quien ?? quien,
        texto: p.linea.texto,
        desde: s,
        hasta: s + (p.duracion ?? ticksDeFrase(p.linea.texto)),
        ...(p.linea.voz ? { voz: p.linea.voz } : {}),
      };
    }
    if (p.camara) camara = { spec: p.camara, actor: p.actor ?? 'yo' };
    for (const e of p.efectos ?? []) {
      const d = p.duracion ?? DURACION_EFECTO[e];
      if (t < s + d) efectos.push({ tipo: e, progreso: d > 0 ? (t - s) / d : 1 });
    }
    if (p.golpe && t < s + (p.duracion ?? DURACION_GOLPE)) {
      const { peso, hueso } = p.golpe;
      golpe = { actor: quien, a: p.golpe.a ?? 'rival', peso, hueso, hace: t - s };
    }
    if (p.utileria) aplicarUtileria(p, quien, s, objetos, resolver, posDe);
  }
  if (subtitulo && subtitulo.hasta <= t) subtitulo = null;

  const estados: Record<ActorGuion, EstadoActor> = {};
  for (const [id, a] of actores) {
    const [x, , z] = enPista(a.pista, t);
    const caminando = t >= a.caminaDesde && t < a.caminaHasta;
    estados[id] = {
      id,
      x,
      z,
      mira: a.mira,
      pose: caminando ? 'caminar' : a.pose,
      poseTicks: caminando ? t - a.caminaDesde : t - a.poseDesde,
      caminando,
      visible: a.visible,
    };
  }

  const utileria: EstadoUtileria[] = [];
  for (const [id, o] of objetos) {
    const mano = o.mano ? estados[o.mano] : undefined;
    const [x, y, z] = mano ? [mano.x, ALTURA_MANO, mano.z] : enPista(o.pista, t);
    utileria.push({
      id,
      tipo: o.tipo,
      visible: o.visible,
      x,
      y,
      z,
      mano: o.mano,
      roto: o.rotoDesde !== null,
      rotoTicks: o.rotoDesde !== null ? t - o.rotoDesde : 0,
    });
  }

  return {
    tick: t,
    terminado: t >= guion.duracion,
    actores: estados,
    subtitulo,
    utileria,
    camara: resolverCamara(camara?.spec ?? { encuadre: 'general' }, camara?.actor, estados),
    efectos,
    golpe,
  };
}

function aplicarUtileria(
  p: PasoGuion,
  quien: ActorGuion,
  s: number,
  objetos: Map<string, Objeto>,
  resolver: (p: PuntoGuion, s: number) => V3,
  posDe: (id: ActorGuion | undefined, s: number) => V3,
): void {
  const u = p.utileria!;
  const previo = objetos.get(u.id);
  const dondeEsta = (o: Objeto): V3 => {
    if (!o.mano) return enPista(o.pista, s);
    const m = posDe(o.mano, s);
    return [m[0], ALTURA_MANO, m[2]];
  };
  switch (u.accion) {
    case 'aparecer': {
      const enMano = !u.en;
      objetos.set(u.id, {
        tipo: u.tipo ?? previo?.tipo ?? 'caja',
        visible: true,
        pista: fija(u.en ? resolver(u.en, s) : [0, 0, 0]),
        mano: enMano ? (u.de ?? quien) : null,
        rotoDesde: null,
      });
      return;
    }
    case 'mover':
      if (!previo || !u.en) return;
      previo.pista = {
        de: dondeEsta(previo),
        a: resolver(u.en, s),
        t0: s,
        t1: s + (p.duracion ?? 0),
      };
      previo.mano = null;
      return;
    case 'mano':
      if (previo) previo.mano = u.de ?? quien;
      return;
    case 'romper':
      if (!previo) return;
      previo.pista = fija(dondeEsta(previo));
      previo.mano = null;
      previo.rotoDesde = s;
      return;
    case 'desaparecer':
      if (previo) previo.visible = false;
      return;
  }
}

/** Convierte un encuadre del guion a posición y mira locales, siguiendo a los actores. */
export function resolverCamara(
  spec: CamaraGuion,
  actorPaso: ActorGuion | undefined,
  actores: Record<ActorGuion, EstadoActor>,
): EncuadreLocal {
  const rapidez = spec.rapidez ?? 2.5;
  const de = actores[spec.de ?? actorPaso ?? 'yo'] ?? actores.yo!;
  const x = de.x;
  let pos: V3;
  let mira: V3;
  switch (spec.encuadre) {
    case 'plano':
      pos = [x + 1.5, 1.65, 2.6];
      mira = [x + 0.4, 1.3, 0];
      break;
    case 'primer_plano':
      pos = [x + 1.1, 1.75, 1.9];
      mira = [x, 1.6, 0];
      break;
    case 'seguir':
      pos = [x + 1.5, 1.7, 3.4];
      mira = [x, 1.2, 0];
      break;
    case 'dos': {
      const otro = actores[spec.con ?? 'rival'] ?? de;
      const m = (x + otro.x) / 2;
      pos = [m, 1.6, Math.max(2.4, Math.abs(x - otro.x) + 2.4)];
      mira = [m, 1.2, 0];
      break;
    }
    case 'general':
    default: {
      const xs = Object.values(actores)
        .filter((a) => a.visible)
        .map((a) => a.x);
      const min = Math.min(...xs, x);
      const max = Math.max(...xs, x);
      const m = (min + max) / 2;
      pos = [m, 1.7, Math.max(2.6, (max - min + 3) * 0.9)];
      mira = [m, 1, 0];
    }
  }
  if (spec.pos || spec.mira) {
    const base: V3 = spec.de ? [de.x, 0, de.z] : [0, 0, 0];
    const suma = (v: readonly [number, number, number]): V3 => [
      base[0] + v[0],
      base[1] + v[1],
      base[2] + v[2],
    ];
    if (spec.pos) pos = suma(spec.pos);
    if (spec.mira) mira = suma(spec.mira);
  }
  return { pos, mira, rapidez };
}

/** Ritmo al que avanza el guion en ese tick: 1 normal, `RITMO_LENTO` con cámara lenta. */
export function ritmoDeGuion(guion: Guion, tick: number): number {
  const lento = guion.pasos.some(
    (p) =>
      p.efectos?.includes('camara_lenta') &&
      tick >= p.desde &&
      tick < p.desde + (p.duracion ?? DURACION_EFECTO.camara_lenta),
  );
  return lento ? RITMO_LENTO : 1;
}

/** Pasos que arrancan en el intervalo (a, b]: para disparar sonidos y voces una sola vez. */
export function pasosEntre(guion: Guion, a: number, b: number): PasoGuion[] {
  return ordenados(guion).filter((p) => p.desde > a && p.desde <= b);
}
