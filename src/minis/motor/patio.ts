/**
 * El patio: caminar, saltar, empujarse, agarrarse y lanzarse (entre ellos o con lo que haya en el piso) sin que
 * nadie pierda. Es la sala mientras se espera, y el podio del final con los tres primeros en sus tarimas.
 */
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import {
  CON_AIRE,
  DT,
  GRAVEDAD,
  RADIO,
  acotar,
  caminar,
  capricho,
  correr,
  cuerpo,
  despedir,
  direccion,
  distancia,
  encerrar,
  enfrente,
  esforzarse,
  haciaPunto,
  mover,
  separar,
  volar,
} from './comun';
import type { ConAire, Cuerpo } from './comun';
import type { Partida, Suceso } from './tipos';

export const PATIO = { x: 6.2, z: 2.9 };
const VELOCIDAD = 3.6;
const SALTO = 7.2;
const EMPUJON = { alcance: 1.35, fuerza: 7.5, tumba: 40, cuesta: 0.3 };
/** Agarrar: a cuánto llega, a qué altura se lo lleva, cuántos toques hacen falta para zafar y cuánto se aguanta. */
export const AGARRE = { alcance: 1.35, alto: 1.35, lento: 0.72, zafa: 7, dura: 300 };
/** Lanzar: qué tan fuerte sale, cuánto sube, y lo que queda en el piso el que cae. */
const LANZA = { fuerza: 8.5, sube: 4.4, tumba: 45, pose: 16 };
/** Ticks sin tocar nada para volver a su gesto (bailar, llorar). */
export const QUIETUD = 70;
/** Lo que dura un emote si no se toca nada más. */
export const DURA_EMOTE = 330;

export interface Tarima {
  x: number;
  z: number;
  /** Medio ancho y medio fondo. */
  mx: number;
  mz: number;
  alto: number;
}
/** Primero al medio, segundo a su derecha y tercero a la izquierda, como en cualquier podio. */
export const TARIMAS: readonly Tarima[] = [
  { x: 0, z: -1.5, mx: 0.8, mz: 0.7, alto: 1.05 },
  { x: -1.75, z: -1.5, mx: 0.8, mz: 0.7, alto: 0.7 },
  { x: 1.75, z: -1.5, mx: 0.8, mz: 0.7, alto: 0.42 },
];

/** Lo que hay tirado para agarrar. `pesa` de 0 a 1: lo pesado sale más lento y voltea por más tiempo. */
export const SUELTOS = {
  taza: { radio: 0.14, pesa: 0.1 },
  pelota: { radio: 0.24, pesa: 0.05 },
  teclado: { radio: 0.1, pesa: 0.3 },
  caja: { radio: 0.3, pesa: 0.5 },
  maceta: { radio: 0.28, pesa: 0.8 },
  silla: { radio: 0.42, pesa: 1 },
} as const;
export type TipoSuelto = keyof typeof SUELTOS;
export interface Suelto {
  tipo: TipoSuelto;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rumbo: number;
  /** Radianes que lleva dando vueltas en el aire; en el piso vuelve a quedar parado. */
  vuelta: number;
  /** El que la lanzó, mientras todavía puede pegarle a alguien, y hace cuánto. */
  tiro: { de: string; hace: number } | null;
}

/** Lo que tiene arriba de la cabeza: a alguien, o una cosa del piso. */
export type Agarrado = { id: string } | { cosa: number };
export interface Invitado extends Cuerpo, ConAire {
  id: string;
  tumbado: number;
  empuja: number;
  /** Ticks desde que tocó algo por última vez. */
  quieto: number;
  tiene: Agarrado | null;
  /** Ticks con eso arriba. */
  carga: number;
  /** Quién lo tiene agarrado, y cuántas veces forcejeó. */
  loTiene: string | null;
  forcejeo: number;
  /** Recién lanzó algo, para la pose. */
  lanzo: number;
  /** Lo lanzaron y todavía no tocó el piso. */
  vuela: boolean;
  /** Cuál de los suyos (`emotes.ts`) y hace cuánto. */
  emote: { cual: number; hace: number } | null;
  /** Lo pidió con un botón del menú: se hace en el próximo tick. */
  pide: 'empujar' | null;
}
export interface Patio extends Pick<Partida, 'tick' | 'semilla'> {
  gente: Invitado[];
  tarimas: readonly Tarima[];
  sueltos: Suelto[];
  sucesos: Suceso[];
}

const invitado = (id: string, x: number, z: number): Invitado => ({
  ...cuerpo(x, z),
  ...CON_AIRE,
  id,
  tumbado: 0,
  empuja: 0,
  quieto: QUIETUD,
  tiene: null,
  carga: 0,
  loTiene: null,
  forcejeo: 0,
  lanzo: 0,
  vuela: false,
  emote: null,
  pide: null,
});
const suelto = (tipo: TipoSuelto, x: number, z: number, rumbo: number): Suelto => ({
  tipo,
  x,
  y: 0,
  z,
  vx: 0,
  vy: 0,
  vz: 0,
  rumbo,
  vuelta: 0,
  tiro: null,
});
/** Contra los bordes, para no estorbar a nadie de entrada. */
const desparramar = (): Suelto[] => [
  suelto('silla', -5.1, -1.6, 0.6),
  suelto('maceta', 4.6, -1.9, 0),
  suelto('caja', 5.3, 0.4, 0.4),
  suelto('taza', -2.6, 0.5, 0),
  suelto('teclado', 0.4, 0.4, 0.3),
  suelto('pelota', 2.4, 1.9, 0),
  suelto('silla', 3.9, 1.7, -0.8),
  suelto('caja', -5.2, 1.7, -0.3),
];

export const patioVacio = (semilla = 1): Patio => ({
  tick: 0,
  semilla,
  gente: [],
  tarimas: [],
  sueltos: desparramar(),
  sucesos: [],
});

const buscar = (p: Patio, id: string | null): Invitado | undefined =>
  id === null ? undefined : p.gente.find((c) => c.id === id);

/** Agrega a los que entraron y saca a los que se fueron, sin mover a los demás. */
export function sincronizar(p: Patio, ids: readonly string[]): void {
  const habia = p.gente.length;
  for (const c of p.gente) if (!ids.includes(c.id)) desprender(p, c);
  p.gente = p.gente.filter((c) => ids.includes(c.id));
  for (const id of ids) {
    if (p.gente.some((c) => c.id === id)) continue;
    const libre = Array.from(
      { length: 9 },
      (_, k) => (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.95,
    ).find((x) => p.gente.every((c) => Math.hypot(c.x - x, c.z) > 0.8));
    p.gente.push(invitado(id, libre ?? 0, 0));
  }
  if (habia !== p.gente.length) p.gente.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}

/** Los que no entraron, a los costados para no tapar al que ganó. */
const ABAJO = [
  [-3.2, 0.2],
  [3.2, 0.2],
  [-1.5, 1.3],
  [1.5, 1.3],
  [-4.4, 0.9],
] as const;

/** El podio: los tres primeros en sus tarimas y los demás adelante, repartidos. */
export function armarPodio(
  ids: readonly string[],
  puestos: readonly number[],
  semilla: number,
): Patio {
  const orden = ids.map((_, i) => i).sort((a, b) => puestos[a]! - puestos[b]! || a - b);
  const gente = ids.map((id, i) => {
    const k = orden.indexOf(i);
    const t = TARIMAS[k];
    if (t) return { ...invitado(id, t.x, t.z), y: t.alto };
    const [x, z] = ABAJO[(k - TARIMAS.length) % ABAJO.length]!;
    return invitado(id, x, z);
  });
  return { ...patioVacio(semilla), gente, tarimas: TARIMAS };
}

type Punto = { x: number; y: number; z: number };
/** La altura del piso donde está parado: el de la sala, o la tarima que tenga abajo. */
function pisoDe(p: Patio, c: Punto): number {
  return p.tarimas.reduce((y, t) => {
    const adentro = Math.abs(c.x - t.x) < t.mx + 0.12 && Math.abs(c.z - t.z) < t.mz + 0.12;
    return adentro && c.y >= t.alto - 0.12 ? Math.max(y, t.alto) : y;
  }, 0);
}
/** Desde abajo no se atraviesan: hay que saltar. */
function chocarTarimas(p: Patio, c: Punto): void {
  for (const t of p.tarimas) {
    if (c.y >= t.alto - 0.12) continue;
    const [dx, dz] = [c.x - t.x, c.z - t.z];
    const [px, pz] = [t.mx + RADIO * 0.7 - Math.abs(dx), t.mz + RADIO * 0.7 - Math.abs(dz)];
    if (px <= 0 || pz <= 0) continue;
    if (px < pz) c.x += px * (Math.sign(dx) || 1);
    else c.z += pz * (Math.sign(dz) || 1);
  }
}

// ---------- Agarrar y lanzar ----------

/** Suelta lo que tenga y se suelta de quien lo tenga. Lo que estaba en el aire, cae ahí. */
function desprender(p: Patio, c: Invitado): void {
  if (c.tiene && 'id' in c.tiene) {
    const otro = buscar(p, c.tiene.id);
    if (otro) Object.assign(otro, { loTiene: null, forcejeo: 0 });
  }
  const dueno = buscar(p, c.loTiene);
  if (dueno) Object.assign(dueno, { tiene: null, carga: 0 });
  Object.assign(c, { tiene: null, carga: 0, loTiene: null, forcejeo: 0 });
}
function voltear(p: Patio, c: Invitado, ticks: number): void {
  desprender(p, c);
  c.tumbado = Math.max(c.tumbado, ticks);
  c.emote = null;
}

/** Lo que tiene a mano: el que esté adelante o la cosa que esté cerca, lo que quede más cerca. */
export function aMano(p: Patio, i: number): Agarrado | null {
  const c = p.gente[i]!;
  const j = enfrente(p.gente, i, AGARRE.alcance, (k) => !p.gente[k]!.loTiene && !p.gente[k]!.vuela);
  let cerca = j === null ? AGARRE.alcance : distancia(c, p.gente[j]!);
  let que: Agarrado | null = j === null ? null : { id: p.gente[j]!.id };
  p.sueltos.forEach((s, cosa) => {
    const lejos = distancia(c, s) - SUELTOS[s.tipo].radio;
    if (lejos >= cerca || Math.abs(s.y - c.y) > 0.8 || loLleva(p, cosa)) return;
    [que, cerca] = [{ cosa }, lejos];
  });
  return que;
}
export const loLleva = (p: Patio, cosa: number): Invitado | undefined =>
  p.gente.find((c) => c.tiene && 'cosa' in c.tiene && c.tiene.cosa === cosa);

function agarrar(p: Patio, i: number): void {
  const c = p.gente[i]!;
  const que = aMano(p, i);
  if (!que) return;
  if ('id' in que) {
    const otro = buscar(p, que.id)!;
    desprender(p, otro);
    Object.assign(otro, { loTiene: c.id, tumbado: 0, emote: null, vx: 0, vz: 0, vy: 0 });
  } else p.sueltos[que.cosa]!.tiro = null;
  Object.assign(c, { tiene: que, carga: 0 });
  p.sucesos.push({ que: 'agarra', quien: i });
}

/** Sale para donde apunta la palanca o, si está suelta, para donde mira. */
function lanzar(p: Patio, i: number, e: Entrada): void {
  const c = p.gente[i]!;
  const { tiene } = c;
  if (!tiene) return;
  const d = direccion(e);
  const [x, z] =
    d.largo > 0 ? [d.x / d.largo, d.z / d.largo] : [Math.sin(c.rumbo), Math.cos(c.rumbo)];
  const pesa = 'id' in tiene ? 0.7 : SUELTOS[p.sueltos[tiene.cosa]!.tipo].pesa;
  const fuerza = LANZA.fuerza * (1.45 - pesa * 0.45);
  // Una cosa sale casi derecho, a la altura de la cara; a una persona hay que revolearla.
  const sube = 'id' in tiene ? LANZA.sube : 1 + pesa * 2;
  const sale = { vx: x * fuerza, vz: z * fuerza, vy: sube };
  if ('id' in tiene) {
    const otro = buscar(p, tiene.id);
    desprender(p, c);
    if (otro) Object.assign(otro, sale, { vuela: true });
  } else {
    Object.assign(c, { tiene: null, carga: 0 });
    Object.assign(p.sueltos[tiene.cosa]!, sale, { tiro: { de: c.id, hace: 0 } });
  }
  c.lanzo = LANZA.pose;
  c.rumbo = Math.atan2(x, z);
  p.sucesos.push({ que: 'embiste', quien: i });
}

/** Lo que viene volando voltea al primero que encuentra. */
function pegar(
  p: Patio,
  que: Punto & { vx: number; vz: number; vy: number },
  radio: number,
  tumba: number,
  salvo: (c: Invitado) => boolean,
): boolean {
  if (Math.hypot(que.vx, que.vz) < 3) return false;
  const i = p.gente.findIndex(
    (c) =>
      !salvo(c) &&
      !c.vuela &&
      c.tumbado === 0 &&
      Math.abs(que.y - c.y - 0.8) < 1.15 &&
      distancia(que, c) < RADIO + radio,
  );
  if (i < 0) return false;
  const c = p.gente[i]!;
  voltear(p, c, tumba);
  Object.assign(c, { vx: que.vx * 0.55, vz: que.vz * 0.55, vy: 2.6, y: c.y + 0.01 });
  Object.assign(que, { vx: que.vx * -0.25, vz: que.vz * -0.25, vy: 2.2 });
  p.sucesos.push({ que: 'golpe', quien: i, fuerza: 0.8 });
  return true;
}

function avanzarSueltos(p: Patio): void {
  p.sueltos.forEach((s, k) => {
    const dueno = loLleva(p, k);
    if (dueno) {
      Object.assign(s, { x: dueno.x, y: dueno.y + 1.95, z: dueno.z, vuelta: 0, vx: 0, vy: 0 });
      Object.assign(s, { vz: 0, rumbo: dueno.rumbo });
      return;
    }
    const { radio, pesa } = SUELTOS[s.tipo];
    s.x += s.vx * DT;
    s.z += s.vz * DT;
    chocarTarimas(p, s);
    const [mx, mz] = [PATIO.x - radio, PATIO.z - radio];
    if (Math.abs(s.x) > mx) [s.x, s.vx] = [Math.sign(s.x) * mx, s.vx * -0.5];
    if (Math.abs(s.z) > mz) [s.z, s.vz] = [Math.sign(s.z) * mz, s.vz * -0.5];
    const piso = pisoDe(p, s);
    if (s.y > piso || s.vy > 0) {
      s.vy -= GRAVEDAD * DT;
      s.y += s.vy * DT;
      s.vuelta += Math.hypot(s.vx, s.vz) * DT * 1.6;
      if (s.y <= piso) {
        s.y = piso;
        const pica = -s.vy * (s.tipo === 'pelota' ? 0.7 : 0.3);
        s.vy = pica > 1.2 ? pica : 0;
        if (s.vy > 0) p.sucesos.push({ que: 'bollo', x: s.x, z: s.z });
      }
    } else {
      const roce = Math.exp(-(s.tipo === 'pelota' ? 0.9 : 5) * DT);
      s.vx *= roce;
      s.vz *= roce;
      // Termina la vuelta que venía dando y queda parado.
      s.vuelta *= Math.exp(-9 * DT);
      if (s.tiro && Math.hypot(s.vx, s.vz) < 1.5) s.tiro = null;
    }
    if (!s.tiro) return;
    s.tiro.hace++;
    const { de, hace } = s.tiro;
    if (pegar(p, s, radio + 0.12, 34 + pesa * 34, (c) => c.id === de && hace < 40)) s.tiro = null;
  });
}

// ---------- Lo que se pide con los botones ----------

export function pedirEmpujon(p: Patio, id: string): void {
  const c = buscar(p, id);
  if (c) c.pide = 'empujar';
}
export function pedirEmote(p: Patio, id: string, cual: number): void {
  const c = buscar(p, id);
  // En el piso, en el aire o en brazos de otro no se puede.
  if (!c || c.tumbado > 0 || c.loTiene || c.vuela) return;
  if (c.tiene) desprender(p, c);
  c.emote = { cual, hace: 0 };
}

function empujar(p: Patio, i: number): void {
  const c = p.gente[i]!;
  if (c.empuja > 0) return;
  const j = enfrente(p.gente, i, EMPUJON.alcance, (k) => !p.gente[k]!.loTiene);
  if (!esforzarse(c, EMPUJON.cuesta)) return;
  c.empuja = 16;
  if (j === null) return;
  const otro = p.gente[j]!;
  voltear(p, otro, EMPUJON.tumba);
  despedir(c, otro, EMPUJON.fuerza, 2.4);
  p.sucesos.push({ que: 'golpe', quien: j, fuerza: 0.6 });
}

export function avanzarPatio(p: Patio, entradas: readonly Entrada[]): void {
  p.tick++;
  p.sucesos = [];
  p.gente.forEach((c, i) => {
    const e = entradas[i] ?? QUIETO;
    const pide = c.pide;
    c.pide = null;
    const toca = Math.hypot(e.x, e.y) > 0.18 || e.a || e.b || !!pide;
    c.tumbado = Math.max(0, c.tumbado - 1);
    c.empuja = Math.max(0, c.empuja - 1);
    c.lanzo = Math.max(0, c.lanzo - 1);
    c.quieto = toca || c.tumbado > 0 || c.loTiene || c.vuela ? 0 : c.quieto + 1;
    if (toca || (c.emote && ++c.emote.hace > DURA_EMOTE)) c.emote = null;
    correr(c, false);
    if (c.loTiene) {
      if (e.tocoA && ++c.forcejeo >= AGARRE.zafa) {
        // Zafó: cae al lado, parado.
        desprender(p, c);
        Object.assign(c, { vy: 3, vx: 0, vz: 1.5 });
      }
      return;
    }
    const piso = pisoDe(p, c);
    const puede = c.tumbado === 0 && !c.vuela;
    if (puede) {
      if (e.tocoA && c.y <= piso + 0.01) {
        c.vy = c.tiene ? SALTO * 0.8 : SALTO;
        c.y = piso + 0.01;
        p.sucesos.push({ que: 'salta', quien: i });
      }
      if (e.tocoB && c.tiene) lanzar(p, i, e);
      else if (e.tocoB) agarrar(p, i);
      if (pide === 'empujar' && !c.tiene) empujar(p, i);
      // Pesa: a los segundos se le cae.
      if (c.tiene && ++c.carga > AGARRE.dura) desprender(p, c);
    }
    if (!c.vuela) {
      const ritmo = c.tiene ? AGARRE.lento : 1;
      caminar(c, puede ? e : QUIETO, VELOCIDAD * ritmo, puede ? 11 : 3);
    }
    mover(c);
    chocarTarimas(p, c);
    if (volar(c, pisoDe(p, c)) && c.vuela) {
      c.vuela = false;
      voltear(p, c, LANZA.tumba);
      p.sucesos.push({ que: 'choque', quien: i, fuerza: 0.7 });
    }
    // El que va por el aire se lleva puesto al que encuentra.
    if (c.vuela) pegar(p, c, RADIO, LANZA.tumba, (o) => o === c || o.lanzo > 0);
  });
  separar(p.gente.filter((c) => !c.loTiene && !c.vuela));
  for (const c of p.gente) {
    encerrar(c, PATIO.x, PATIO.z);
    c.y = acotar(c.y, 0, 6);
  }
  for (const c of p.gente) {
    const dueno = buscar(p, c.loTiene);
    if (dueno)
      Object.assign(c, { x: dueno.x, y: dueno.y + AGARRE.alto, z: dueno.z, rumbo: dueno.rumbo });
  }
  avanzarSueltos(p);
}

/** Un número de 0 a 1 para la CPU, que cambia cada `cada` ticks. */
const antojo = (p: Patio, i: number, cada: number): number =>
  capricho(p as unknown as Partida, i, cada);

/** La CPU en el podio: festeja un rato y después agarra algo, o a alguien, y lo lanza. */
export function pilotearPodio(p: Patio, i: number, ganador: number): Entrada {
  const yo = p.gente[i]!;
  if (yo.loTiene) return { ...QUIETO, tocoA: antojo(p, i, 9) < 0.35 };
  if (p.tick < 170 + i * 25) return QUIETO;
  // Va de a ratos: un rato arma lío y otro se queda con lo suyo.
  const picante = antojo(p, i + 40, 420) < (i === ganador ? 0.3 : 0.6);
  if (!yo.tiene && !picante) return QUIETO;
  const otros = p.gente.filter((c) => c !== yo && !c.loTiene);
  const presa = otros[Math.floor(antojo(p, i + 10, 260) * otros.length)];
  if (!presa) return QUIETO;
  const e = haciaPunto(yo, presa.x, presa.z, 0.9);
  if (yo.tiene) return { ...e, tocoB: yo.carga > 45 && antojo(p, i, 20) < 0.25 };
  const cosas = p.sueltos.filter((_, k) => !loLleva(p, k));
  const cosa = cosas[Math.floor(antojo(p, i + 20, 260) * cosas.length)];
  const [va, alto] =
    cosa && antojo(p, i + 30, 260) < 0.55
      ? [cosa, cosa.y]
      : [presa as { x: number; z: number }, presa.y];
  const lejos = distancia(yo, va);
  return {
    ...haciaPunto(yo, va.x, va.z, 0.9),
    tocoA: lejos < 2.2 && alto > yo.y + 0.2 && antojo(p, i, 20) < 0.2,
    tocoB: lejos < 1.2 && antojo(p, i, 16) < 0.3,
  };
}
/** Cada tanto, si no anda en otra cosa, la CPU también hace un emote. */
export function emoteDeCpu(p: Patio, i: number, cuantos: number): number | null {
  const c = p.gente[i]!;
  if (p.tick % 200 !== 60 + ((i * 23) % 120) || c.quieto < QUIETUD || c.emote) return null;
  const v = antojo(p, i + 50, 100);
  return v < 0.6 ? Math.floor((v / 0.6) * cuantos) : null;
}
