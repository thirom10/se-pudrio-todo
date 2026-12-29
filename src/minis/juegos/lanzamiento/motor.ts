/**
 * Lanzamiento de teclado: tres tiros cada uno, todos a la vez, y vale el mejor. La fuerza sale del gesto y el ángulo,
 * de una flecha que sube y baja: hay que tirar en el momento justo.
 */
import { QUIETO } from '../../mando';
import type { Entrada } from '../../mando';
import {
  DT,
  acotar,
  capricho,
  contar,
  cuerpo,
  empezarTick,
  entre,
  partida,
  puestosPor,
  terminar,
} from '../../motor/comun';
import type { Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';

/** Desde dónde tiran, y hasta dónde puede llegar. */
export const PISTA = { salida: -7.4, fin: 8.6 };
export const TIRADAS = 3;
/** Lo que hay para tirar, y lo que se miran las marcas. */
const TURNO = 9 * TICKS;
const MARCAS = 2.4 * TICKS;
const ANGULO = { min: 6, max: 78, vuelta: 2.8 };
const SALE = { x: 0.5, y: 1.55, minima: 3.4, suma: 7 };
const CAE = 9.8;
/** Si pica en la franja dorada, suma. */
export const FRANJA = { medio: 0.6, suma: 2 };
/** Con el botón: la barra va y viene en este tiempo (ticks). */
const BARRA = 80;

export interface Teclado {
  x: number;
  y: number;
  vx: number;
  vy: number;
  giro: number;
  piques: number;
  quieto: boolean;
}
export interface Tirador extends Cuerpo {
  mejor: number;
  /** Lo de esta tirada, cuando quedó quieto. */
  marca: number | null;
  premio: boolean;
  /** Tiene el celular agarrado y listo. */
  prepara: boolean;
  /** Ticks cargando con el botón. */
  carga: number;
  teclado: Teclado | null;
  /** Ticks desde que lo tiró. */
  hace: number;
  /** La flecha de cada uno va a su tiempo. */
  desfase: number;
}
export interface Lanzamiento extends Partida {
  gente: Tirador[];
  tirada: number;
  momento: 'apunta' | 'marcas';
  lleva: number;
  /** Dónde está la franja dorada en esta tirada. */
  franja: number;
}

/** Para dónde apunta la flecha, en grados desde el piso. */
export const anguloDe = (s: Lanzamiento, c: Tirador): number =>
  ANGULO.min +
  (ANGULO.max - ANGULO.min) *
    (0.5 - 0.5 * Math.cos(((s.lleva / TICKS / ANGULO.vuelta) * 2 + c.desfase) * Math.PI));
/** La barra del que juega con el botón, de 0 a 1. */
export const fuerzaDe = (carga: number): number => {
  const k = (carga % BARRA) / BARRA;
  return Math.max(0.05, k < 0.5 ? k * 2 : 2 - k * 2);
};

function preparar(s: Lanzamiento): void {
  s.momento = 'apunta';
  s.lleva = 0;
  s.quedan = TURNO;
  s.franja = entre(s, PISTA.salida + 6.5, PISTA.salida + 12.5);
  for (const c of s.gente)
    Object.assign(c, { marca: null, premio: false, carga: 0, teclado: null, hace: 0 });
}

function tirar(s: Lanzamiento, i: number, fuerza: number): void {
  const c = s.gente[i]!;
  const a = (anguloDe(s, c) * Math.PI) / 180;
  const v = SALE.minima + SALE.suma * acotar(fuerza, 0, 1);
  c.teclado = {
    x: c.x + SALE.x,
    y: SALE.y,
    vx: Math.cos(a) * v,
    vy: Math.sin(a) * v,
    giro: 0,
    piques: 0,
    quieto: false,
  };
  c.carga = 0;
  c.hace = 0;
  contar(s, { que: 'tira', quien: i });
}

function volar(s: Lanzamiento, i: number, k: Teclado): void {
  const c = s.gente[i]!;
  c.hace++;
  if (k.quieto) return;
  k.x += k.vx * DT;
  if (k.y > 0 || k.vy > 0) {
    k.vy -= CAE * DT;
    k.y += k.vy * DT;
    k.giro += k.vx * DT * 1.6;
    if (k.y <= 0) {
      if (k.piques === 0) {
        c.premio = Math.abs(k.x - s.franja) < FRANJA.medio;
        contar(s, { que: c.premio ? 'agarra' : 'rompe', quien: i, x: k.x, z: c.z });
      }
      k.piques++;
      k.y = 0;
      k.vy = k.piques < 3 ? -k.vy * 0.32 : 0;
      k.vx *= 0.6;
    }
  } else k.vx -= Math.min(k.vx, 5 * DT);
  if (k.x >= PISTA.fin) [k.x, k.vx] = [PISTA.fin, 0];
  if (k.y > 0 || k.vy > 0 || k.vx > 0.05) return;
  k.quieto = true;
  c.marca = Math.round((k.x - PISTA.salida + (c.premio ? FRANJA.suma : 0)) * 10) / 10;
  c.mejor = Math.max(c.mejor, c.marca);
}

function avanzar(s: Lanzamiento, entradas: readonly Entrada[]): void {
  if (!empezarTick(s)) return;
  if (s.tirada < 0) {
    s.tirada = 0;
    preparar(s);
  }
  s.lleva++;
  if (s.momento === 'marcas') {
    if (s.lleva < MARCAS) return;
    if (++s.tirada >= TIRADAS) return terminar(s, puestosPor(s.gente.map((c) => c.mejor)));
    return preparar(s);
  }
  s.gente.forEach((c, i) => {
    if (c.teclado) return volar(s, i, c.teclado);
    if (s.quedan === 0 && c.carga === 0) return;
    const e = entradas[i] ?? QUIETO;
    c.prepara = e.y > 0.5 || e.a;
    // Con el gesto llega la fuerza en `x`, junto con el toque.
    if (e.tocoB && e.x > 0.03) return tirar(s, i, e.x);
    if (e.a && s.quedan !== 0) c.carga++;
    else if (c.carga > 0) tirar(s, i, fuerzaDe(c.carga));
  });
  const todos = s.gente.every((c) => c.teclado?.quieto || (s.quedan === 0 && !c.teclado));
  if (!todos) return;
  s.momento = 'marcas';
  s.lleva = 0;
  s.quedan = 0;
  s.gente.forEach((c, i) => {
    c.marca ??= 0;
    c.prepara = false;
    if (c.marca > 0 && c.marca === Math.max(...s.gente.map((o) => o.marca ?? 0)))
      contar(s, { que: 'acierto', quien: i });
  });
}

function pilotear(s: Lanzamiento, i: number): Entrada {
  const c = s.gente[i]!;
  if (s.momento !== 'apunta' || c.teclado) return QUIETO;
  const suerte = (k: number) => capricho({ ...s, tick: s.tirada * 10 + k }, i, 1);
  const fuerza = 0.45 + suerte(1) * 0.5;
  const listo = s.lleva > 40 + suerte(2) * 170;
  // Le apunta a unos cuarenta grados, con más o menos ojo.
  const quiere = 22 + suerte(3) * 42;
  const tocoB = listo && Math.abs(anguloDe(s, c) - quiere) < 2.5;
  return { ...QUIETO, x: fuerza, y: 1, b: tocoB, tocoB };
}

export const lanzamiento: Mini<Lanzamiento> = {
  id: 'lanzamiento',
  nombre: 'Lanzamiento de teclado',
  lema: 'Tres tiros: gana el que lo manda más lejos.',
  como: [
    'Agarrá fuerte el celular y mantené el dedo en el botón: si lo soltás, no vale',
    'Hacé el gesto de tirar, corto y SIN SOLTAR EL CELULAR. Con poca fuerza alcanza',
    'Tirá cuando la flecha apunte a la mitad: ni muy arriba ni muy abajo',
    'Si pica en la franja dorada, suma dos metros',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  sensor: 'movimiento',
  mando: { palanca: false, a: 'Mantené y soltá', gesto: 'lanzar' },
  crear: (n, semilla) => {
    const p = partida(semilla);
    const separa = Math.min(1.15, 7.4 / n);
    const gente = Array.from({ length: n }, (_, i): Tirador => ({
      ...cuerpo(PISTA.salida, (i - (n - 1) / 2) * separa, Math.PI / 2),
      mejor: 0,
      marca: null,
      premio: false,
      prepara: false,
      carga: 0,
      teclado: null,
      hace: 0,
      desfase: entre(p, 0, 2),
    }));
    return { ...p, gente, tirada: -1, momento: 'apunta' as const, lleva: 0, franja: 0 };
  },
  avanzar,
  pilotear,
  celular: (s, i) => {
    const c = s.gente[i]!;
    const mejor = c.mejor > 0 ? `Tu mejor: ${metros(c.mejor)}` : '';
    if (s.momento === 'marcas' || c.teclado)
      return {
        titulo: c.marca === null ? '¡Ahí va!' : metros(c.marca),
        detalle: mejor,
        mando: { palanca: false },
      };
    return { titulo: `Tiro ${Math.max(0, s.tirada) + 1} de ${TIRADAS}`, detalle: mejor };
  },
};
export const metros = (m: number): string => `${m.toFixed(1).replace('.', ',')} m`;
