/**
 * Evaluador puro de guiones de cinemática (`Guion` de `characters/ficha.ts`): dado un tick,
 * devuelve dónde está y qué hace cada actor, qué frase se ve, la utilería, la cámara y los
 * efectos. No toca React ni Three: la escena lo llama cada frame y lo dibuja.
 *
 * Coordenadas locales del guion (metros): origen = `yo` al empezar, +x hacia el rival.
 */
import type {
  ActorGuion,
  AgarreGuion,
  CamaraGuion,
  EfectoGuion,
  Guion,
  HuesoGuion,
  PasoGuion,
  PuntoGuion,
  RitmoGuion,
  TipoImpacto,
} from '../../characters/ficha';

export type V3 = [number, number, number];

export interface EstadoActor {
  id: ActorGuion;
  x: number;
  /** Altura de los pies sobre el piso. */
  y: number;
  z: number;
  /** 1 adelante (+x), -1 atrás, 0 a cámara. */
  mira: number;
  /** Pose actual; `caminar` mientras camina. */
  pose: string;
  /** Ticks desde que empezó la pose (para animaciones que no son loop). */
  poseTicks: number;
  caminando: boolean;
  visible: boolean;
  /** Giro extra sobre sí mismo, en radianes. */
  giro: number;
  /** Volcado entero hacia adelante (+) o atrás (-), en radianes. */
  vuelco: number;
  /** Chamuscado, de 0 a 1. */
  tizne: number;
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
  agarre: AgarreGuion;
  cuelga: boolean;
  /** Giro hacia adelante, en radianes. */
  giro: number;
  /** Para dónde apunta si está suelto, en radianes: 0 adelante. */
  rumbo: number;
  /** Tick en que apareció. */
  desde: number;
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
  /** Campo visual en grados; sin esto, el de la pelea. */
  fov?: number;
  /** Inclinación en radianes. */
  inclina?: number;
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
  /** Ticks que se ve en rayos X. */
  rayos?: number;
}

export interface ImpactoActivo {
  /** Tick del paso: lo identifica y le da su dibujo. */
  desde: number;
  pos: V3;
  tipo: TipoImpacto;
  fuerza: number;
  /** Onda expansiva; 0 si no tiene. */
  onda: number;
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
  impactos: ImpactoActivo[];
  /** Cuánto está abierta la puerta del frente, de 0 a 1. */
  puerta: number;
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
  fundido: 20,
};
/** Lo más que dura un `flash`. */
const FLASH_MAX = 12;
/** Ticks que un impacto sigue en pantalla. */
export const DURACION_IMPACTO = 60;
/** Con onda expansiva sigue hasta que se apaga el temblor y cae el polvillo del techo. */
const DURACION_CON_ONDA = 160;
/** Rapidez de una cámara que va exacta (cortes, órbitas y viajes): no se atrasa. */
export const RAPIDEZ_EXACTA = 1000;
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
  ritmo?: RitmoGuion | undefined;
  /** Altura extra a mitad de camino. */
  arco?: number | undefined;
}
const fija = (p: V3): Pista => ({ de: p, a: p, t0: 0, t1: 0 });

/** Avance de 0 a 1 según el ritmo del paso. */
export function conRitmo(k: number, ritmo: RitmoGuion = 'parejo'): number {
  const x = Math.min(1, Math.max(0, k));
  switch (ritmo) {
    case 'frena':
      return 1 - (1 - x) ** 3;
    case 'acelera':
      return x * x;
    case 'suave':
      return x * x * (3 - 2 * x);
    default:
      return x;
  }
}

function enPista(p: Pista, t: number): V3 {
  if (t >= p.t1 || p.t1 <= p.t0) return p.a;
  if (t <= p.t0) return p.de;
  const x = (t - p.t0) / (p.t1 - p.t0);
  const k = conRitmo(x, p.ritmo);
  const v = [0, 1, 2].map((i) => p.de[i]! + (p.a[i]! - p.de[i]!) * k) as V3;
  if (p.arco) v[1] += p.arco * 4 * x * (1 - x);
  return v;
}
const RAD = Math.PI / 180;

/** Un número que va de donde está hasta `valor` en lo que dura el paso. */
const hasta = (previa: Pista, valor: number, p: PasoGuion): Pista => ({
  de: enPista(previa, p.desde),
  a: [valor, 0, 0],
  t0: p.desde,
  t1: p.desde + (p.duracion ?? 0),
  ritmo: p.ritmo,
});

interface Actor {
  pista: Pista;
  mira: number;
  pose: string;
  poseDesde: number;
  visible: boolean;
  caminaDesde: number;
  caminaHasta: number;
  /** Giro sobre sí mismo (grados) en la primera coordenada; el volcado y el tizne, igual. */
  giro: Pista;
  vuelco: Pista;
  tizne: Pista;
}

interface Objeto {
  tipo: string;
  visible: boolean;
  pista: Pista;
  mano: ActorGuion | null;
  agarre: AgarreGuion;
  cuelga: boolean;
  giro: Pista;
  rumbo: Pista;
  desde: number;
  rotoDesde: number | null;
}

const ALTURA_MANO = 1.2;

const listas = new WeakMap<Guion, PasoGuion[]>();
/** Pasos ordenados por `desde`, estable (a igual tick, el que está más abajo en la lista gana). */
function ordenados(guion: Guion): PasoGuion[] {
  let lista = listas.get(guion);
  if (!lista) {
    lista = [...guion.pasos].sort((a, b) => a.desde - b.desde);
    listas.set(guion, lista);
  }
  return lista;
}

/**
 * Estado del guion en `tick` (se acota a la duración). Un tick negativo devuelve el estado
 * inicial antes de cualquier paso (sirve para mostrar la escena quieta antes de arrancar).
 * `lado` es para dónde queda el rival en el mundo: define dónde cae la derecha de `yo` (`lat`).
 */
export function evaluarGuion(
  guion: Guion,
  tick: number,
  inicio: InicioGuion = {},
  lado: 1 | -1 = 1,
): EstadoGuion {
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
      giro: fija([0, 0, 0]),
      vuelco: fija([0, 0, 0]),
      tizne: fija([0, 0, 0]),
    });
  }
  const objetos = new Map<string, Objeto>();
  let subtitulo: Subtitulo | null = null;
  let camara: PasoGuion | null = null;
  const impactos: ImpactoActivo[] = [];
  let puerta: Pista = fija([0, 0, 0]);
  const efectos: EfectoActivo[] = [];
  let golpe: GolpeActivo | null = null;

  const posDe = (id: ActorGuion | undefined, s: number): V3 => {
    const a = id ? actores.get(id) : undefined;
    return a ? enPista(a.pista, s) : [0, 0, 0];
  };
  const resolver = (p: PuntoGuion, s: number): V3 => {
    const b: V3 = p.desde ? posDe(p.desde, s) : [0, 0, 0];
    return [b[0] + (p.x ?? 0), p.y ?? 0, b[2] + (p.z ?? 0) + (p.lat ?? 0) * lado];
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
        a.pista = { de, a: hacia, t0: s, t1: s + (p.duracion ?? 0), ritmo: p.ritmo };
        const dx = hacia[0] - de[0];
        if (!p.mirar && p.mover.caminando && Math.abs(dx) > 1e-6) a.mira = Math.sign(dx);
        a.caminaDesde = p.mover.caminando ? s : -1;
        a.caminaHasta = p.mover.caminando ? s + (p.duracion ?? 0) : -1;
      }
      if (p.girar !== undefined) a.giro = hasta(a.giro, p.girar, p);
      if (p.volcar !== undefined) a.vuelco = hasta(a.vuelco, p.volcar, p);
      if (p.tizne !== undefined) a.tizne = hasta(a.tizne, p.tizne, p);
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
    if (p.puerta !== undefined) puerta = hasta(puerta, p.puerta, p);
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
    if (p.camara) camara = p;
    if (p.impacto && t < s + (p.impacto.onda ? DURACION_CON_ONDA : DURACION_IMPACTO)) {
      const { en, tipo = 'chispas', fuerza = 1, onda = 0 } = p.impacto;
      impactos.push({ desde: s, pos: resolver(en, s), tipo, fuerza, onda });
    }
    for (const e of p.efectos ?? []) {
      const pedida = p.duracion ?? DURACION_EFECTO[e];
      // El destello es un golpe de luz: por más que el paso dure, no tapa la escena.
      const d = e === 'flash' ? Math.min(pedida, FLASH_MAX) : pedida;
      if (t < s + d) efectos.push({ tipo: e, progreso: d > 0 ? (t - s) / d : 1 });
    }
    if (p.golpe && t < s + (p.golpe.rayos ?? p.duracion ?? DURACION_GOLPE)) {
      const { peso, hueso, rayos } = p.golpe;
      golpe = {
        actor: quien,
        a: p.golpe.a ?? 'rival',
        peso,
        hueso,
        hace: t - s,
        ...(rayos ? { rayos } : {}),
      };
    }
    if (p.utileria) aplicarUtileria(p, quien, s, objetos, resolver, posDe);
  }
  if (subtitulo && subtitulo.hasta <= t) subtitulo = null;

  const estados: Record<ActorGuion, EstadoActor> = {};
  for (const [id, a] of actores) {
    const [x, y, z] = enPista(a.pista, t);
    const caminando = t >= a.caminaDesde && t < a.caminaHasta;
    estados[id] = {
      id,
      x,
      y,
      z,
      mira: a.mira,
      pose: caminando ? 'caminar' : a.pose,
      poseTicks: caminando ? t - a.caminaDesde : t - a.poseDesde,
      caminando,
      visible: a.visible,
      giro: enPista(a.giro, t)[0] * RAD,
      vuelco: enPista(a.vuelco, t)[0] * RAD,
      tizne: enPista(a.tizne, t)[0],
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
      agarre: o.agarre,
      cuelga: o.cuelga,
      giro: enPista(o.giro, t)[0] * RAD,
      rumbo: enPista(o.rumbo, t)[0] * RAD,
      desde: o.desde,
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
    camara: resolverCamara(camara?.camara ?? { encuadre: 'general' }, camara?.actor, estados, {
      avance: camara?.duracion
        ? conRitmo((t - camara.desde) / camara.duracion, camara.ritmo)
        : camara
          ? 1
          : 0,
      lado,
      utileria,
    }),
    efectos,
    golpe,
    impactos,
    puerta: enPista(puerta, t)[0],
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
  const girar = (o: Objeto) => {
    if (u.giro !== undefined) o.giro = hasta(o.giro, u.giro, p);
    if (u.rumbo !== undefined) o.rumbo = hasta(o.rumbo, u.rumbo, p);
  };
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
        agarre: u.agarre ?? 'derecha',
        cuelga: u.cuelga ?? false,
        giro: fija([u.giro ?? 0, 0, 0]),
        rumbo: fija([u.rumbo ?? 0, 0, 0]),
        desde: s,
        rotoDesde: null,
      });
      return;
    }
    case 'mover':
      if (!previo || !u.en) return;
      previo.pista = {
        de: u.salida ? resolver(u.salida, s) : dondeEsta(previo),
        a: resolver(u.en, s),
        t0: s,
        t1: s + (p.duracion ?? 0),
        ritmo: p.ritmo,
        arco: u.arco,
      };
      previo.mano = null;
      girar(previo);
      return;
    case 'mano':
      if (!previo) return;
      previo.mano = u.de ?? quien;
      previo.agarre = u.agarre ?? previo.agarre;
      previo.cuelga = u.cuelga ?? previo.cuelga;
      return;
    case 'ajustar':
      if (!previo) return;
      girar(previo);
      return;
    case 'romper':
      if (!previo) return;
      previo.pista = fija(u.en ? resolver(u.en, s) : dondeEsta(previo));
      previo.mano = null;
      previo.rotoDesde = s;
      return;
    case 'desaparecer':
      if (previo) previo.visible = false;
      return;
  }
}

/** Lo que la cámara necesita saber además de los actores. */
export interface MomentoCamara {
  /** Avance del viaje o la órbita, de 0 a 1 (ya con el ritmo aplicado). */
  avance: number;
  lado: 1 | -1;
  utileria: readonly EstadoUtileria[];
}

const entre = (a: number, b: number, k: number) => a + (b - a) * k;

/** Convierte un encuadre del guion a posición y mira locales, siguiendo a los actores. */
export function resolverCamara(
  spec: CamaraGuion,
  actorPaso: ActorGuion | undefined,
  actores: Record<ActorGuion, EstadoActor>,
  { avance, lado, utileria }: MomentoCamara = { avance: 1, lado: 1, utileria: [] },
): EncuadreLocal {
  const exacta = spec.corte || spec.hasta || spec.orbita || spec.objeto;
  const rapidez = spec.rapidez ?? (exacta ? RAPIDEZ_EXACTA : 2.5);
  const k = avance;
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
  const objeto = spec.objeto ? utileria.find((u) => u.id === spec.objeto) : undefined;
  if (objeto) mira = [objeto.x, objeto.y, objeto.z];
  if (spec.pos || spec.mira) {
    const base: V3 = objeto
      ? [objeto.x, objeto.y, objeto.z]
      : spec.de
        ? [de.x, 0, de.z]
        : [0, 0, 0];
    const otro = spec.miraDe ? actores[spec.miraDe] : undefined;
    const baseMira: V3 = otro ? [otro.x, 0, otro.z] : base;
    const suma = (b: V3, v: readonly [number, number, number]): V3 => [
      b[0] + v[0],
      b[1] + v[1],
      b[2] + v[2] * (spec.lateral ? lado : 1),
    ];
    const viaje = (
      b: V3,
      v: readonly [number, number, number],
      fin: readonly [number, number, number] | undefined,
    ): V3 => suma(b, fin ? ([0, 1, 2].map((i) => entre(v[i]!, fin[i]!, k)) as unknown as V3) : v);
    if (spec.pos) pos = viaje(base, spec.pos, spec.hasta?.pos);
    if (spec.mira) mira = viaje(baseMira, spec.mira, spec.hasta?.mira);
  }
  if (spec.orbita) {
    const o = spec.orbita;
    const otro = actores[spec.con ?? 'rival'] ?? de;
    const cx = (de.x + otro.x) / 2;
    const cz = (de.z + otro.z) / 2;
    const ang = entre(o.desde, o.hasta, k) * RAD;
    const radio = entre(o.radio, o.radioHasta ?? o.radio, k);
    pos = [
      cx + Math.sin(ang) * radio,
      entre(o.altura, o.alturaHasta ?? o.altura, k),
      cz + Math.cos(ang) * radio,
    ];
    mira = [cx, o.mira ?? 1.3, cz];
  }
  const fov = spec.fov && entre(spec.fov, spec.hasta?.fov ?? spec.fov, k);
  return {
    pos,
    mira,
    rapidez,
    ...(fov ? { fov } : {}),
    ...(spec.inclina ? { inclina: spec.inclina * RAD } : {}),
  };
}

/** Tramos con cámara lenta de cada guion, para no recorrer todos los pasos en cada tick. */
const lentos = new WeakMap<Guion, readonly (readonly [number, number])[]>();

/** Ritmo al que avanza el guion en ese tick: 1 normal, `RITMO_LENTO` con cámara lenta. */
export function ritmoDeGuion(guion: Guion, tick: number): number {
  let tramos = lentos.get(guion);
  if (!tramos) {
    tramos = guion.pasos
      .filter((p) => p.efectos?.includes('camara_lenta'))
      .map((p) => [p.desde, p.desde + (p.duracion ?? DURACION_EFECTO.camara_lenta)] as const);
    lentos.set(guion, tramos);
  }
  return tramos.some(([a, b]) => tick >= a && tick < b) ? RITMO_LENTO : 1;
}

/** Pasos que arrancan en el intervalo (a, b]: para disparar sonidos y voces una sola vez. */
export function pasosEntre(guion: Guion, a: number, b: number): PasoGuion[] {
  return ordenados(guion).filter((p) => p.desde > a && p.desde <= b);
}
