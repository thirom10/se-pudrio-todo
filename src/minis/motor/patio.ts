/**
 * El patio: caminar, saltar y empujarse sin que nadie pierda. Es la sala mientras se espera, y el podio cuando
 * termina una ronda, con los tres primeros arriba de sus tarimas.
 */
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import {
  CON_AIRE,
  RADIO,
  acotar,
  caminar,
  capricho,
  correr,
  cuerpo,
  despedir,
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
/** Ticks sin tocar nada para volver a su gesto (bailar, llorar). */
export const QUIETUD = 70;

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

/** Los que no entraron, a los costados para no tapar al que ganó. */
const ABAJO = [
  [-3.2, 0.2],
  [3.2, 0.2],
  [-1.5, 1.3],
  [1.5, 1.3],
  [-4.4, 0.9],
] as const;

export interface Invitado extends Cuerpo, ConAire {
  id: string;
  tumbado: number;
  empuja: number;
  /** Ticks desde que tocó algo por última vez. */
  quieto: number;
}
export interface Patio extends Pick<Partida, 'tick' | 'semilla'> {
  gente: Invitado[];
  tarimas: readonly Tarima[];
  sucesos: Suceso[];
}

const invitado = (id: string, x: number, z: number): Invitado => ({
  ...cuerpo(x, z),
  ...CON_AIRE,
  id,
  tumbado: 0,
  empuja: 0,
  quieto: QUIETUD,
});
/** Dónde se para cada uno en la sala: en dos filas si son muchos. */
export function lugarEnLaSala(i: number, n: number): { x: number; z: number } {
  const atras = n > 4 && i % 2 === 1;
  return { x: (i - (n - 1) / 2) * (n > 4 ? 0.8 : 1.2), z: atras ? -1.3 : 0.1 };
}

export const patioVacio = (semilla = 1): Patio => ({
  tick: 0,
  semilla,
  gente: [],
  tarimas: [],
  sucesos: [],
});

/** Agrega a los que entraron y saca a los que se fueron, sin mover a los demás. */
export function sincronizar(p: Patio, ids: readonly string[]): void {
  const habia = p.gente.length;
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

/** La altura del piso donde está parado: el de la sala, o la tarima que tenga abajo. */
function pisoDe(p: Patio, c: Cuerpo): number {
  return p.tarimas.reduce((y, t) => {
    const adentro = Math.abs(c.x - t.x) < t.mx + 0.12 && Math.abs(c.z - t.z) < t.mz + 0.12;
    return adentro && c.y >= t.alto - 0.12 ? Math.max(y, t.alto) : y;
  }, 0);
}
/** Desde abajo no se atraviesan: hay que saltar. */
function chocarTarimas(p: Patio, c: Cuerpo): void {
  for (const t of p.tarimas) {
    if (c.y >= t.alto - 0.12) continue;
    const [dx, dz] = [c.x - t.x, c.z - t.z];
    const [px, pz] = [t.mx + RADIO * 0.7 - Math.abs(dx), t.mz + RADIO * 0.7 - Math.abs(dz)];
    if (px <= 0 || pz <= 0) continue;
    if (px < pz) c.x += px * (Math.sign(dx) || 1);
    else c.z += pz * (Math.sign(dz) || 1);
  }
}

export function avanzarPatio(p: Patio, entradas: readonly Entrada[]): void {
  p.tick++;
  p.sucesos = [];
  p.gente.forEach((c, i) => {
    const e = entradas[i] ?? QUIETO;
    const toca = Math.hypot(e.x, e.y) > 0.18 || e.a || e.b;
    c.tumbado = Math.max(0, c.tumbado - 1);
    c.empuja = Math.max(0, c.empuja - 1);
    c.quieto = toca || c.tumbado > 0 ? 0 : c.quieto + 1;
    correr(c, false);
    const piso = pisoDe(p, c);
    const puede = c.tumbado === 0;
    if (puede && e.tocoA && c.y <= piso + 0.01) {
      c.vy = SALTO;
      c.y = piso + 0.01;
      p.sucesos.push({ que: 'salta', quien: i });
    }
    if (puede && e.tocoB && c.empuja === 0) {
      const j = enfrente(p.gente, i, EMPUJON.alcance);
      if (j !== null && esforzarse(c, EMPUJON.cuesta)) {
        c.empuja = 16;
        const otro = p.gente[j]!;
        despedir(c, otro, EMPUJON.fuerza, 2.4);
        otro.tumbado = EMPUJON.tumba;
        p.sucesos.push({ que: 'golpe', quien: j, fuerza: 0.6 });
      }
    }
    caminar(c, puede ? e : QUIETO, VELOCIDAD, puede ? 11 : 3);
    mover(c);
    chocarTarimas(p, c);
    volar(c, pisoDe(p, c));
  });
  separar(p.gente);
  for (const c of p.gente) {
    encerrar(c, PATIO.x, PATIO.z);
    c.y = acotar(c.y, 0, 6);
  }
}

/** La CPU en el podio: festeja un rato y después alguno va a bajar al que ganó. */
export function pilotearPodio(p: Patio, i: number, ganador: number): Entrada {
  const yo = p.gente[i]!;
  const picante = capricho({ tick: 0, semilla: p.semilla } as Partida, i, 1) < 0.45;
  if (i === ganador || !picante || p.tick < 170 + i * 25) return QUIETO;
  const rey = p.gente[ganador]!;
  const lejos = distancia(yo, rey);
  const e = haciaPunto(yo, rey.x, rey.z, 0.9);
  const azar = capricho(p as unknown as Partida, i, 20);
  return {
    ...e,
    tocoA: lejos < 2.2 && rey.y > yo.y + 0.2 && azar < 0.2,
    tocoB: lejos < 1.2 && azar < 0.3,
  };
}
