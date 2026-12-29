/** El piso se cae: cada pisada gasta la baldosa, y al final no queda dónde pararse. */
import { QUIETO } from '../../mando';
import type { Entrada } from '../../mando';
import {
  DT,
  acotar,
  caminar,
  capricho,
  contar,
  empezarTick,
  enRonda,
  haciaPunto,
  jugado,
  mover,
  partida,
  puestosPorCaida,
  separar,
  siguen,
  sortear,
  terminar,
  volar,
} from '../../motor/comun';
import type { Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';

export const COLUMNAS = 10;
export const FILAS = 6;
/** Lado de una baldosa (m). */
export const LADO = 1.35;
const VELOCIDAD = 3.5;
const SALTO = 6.4;
/** Parado en la misma, se gasta igual. */
const QUIETUD = 40;
/** Rota, tarda esto en caerse. */
export const TIEMBLA = 32;
/** Desde cuándo se caen solas, y cada cuánto al principio. */
const SOLAS = { desde: 18 * TICKS, cada: 50 };

export interface Baldosa {
  /** Pisadas que aguanta; en 0 empieza a temblar. */
  vida: number;
  /** Ticks desde que tiembla; pasado `TIEMBLA`, ya no está. */
  tiembla: number;
}
export interface Saltarin extends Cuerpo {
  en: number;
  parado: number;
}
export interface Piso extends Partida {
  gente: Saltarin[];
  baldosas: Baldosa[];
  vida: number;
}

export const centroDe = (i: number): { x: number; z: number } => ({
  x: ((i % COLUMNAS) - (COLUMNAS - 1) / 2) * LADO,
  z: (Math.floor(i / COLUMNAS) - (FILAS - 1) / 2) * LADO,
});
export function baldosaEn(x: number, z: number): number {
  const c = Math.floor(x / LADO + COLUMNAS / 2);
  const f = Math.floor(z / LADO + FILAS / 2);
  return c >= 0 && c < COLUMNAS && f >= 0 && f < FILAS ? f * COLUMNAS + c : -1;
}
const firme = (b: Baldosa | undefined): boolean => !!b && b.tiembla <= TIEMBLA;

function gastar(s: Piso, i: number): void {
  const b = s.baldosas[i]!;
  if (b.vida <= 0) return;
  b.vida--;
  if (b.vida === 0) contar(s, { que: 'rompe', ...centroDe(i) });
}

function avanzar(s: Piso, entradas: readonly Entrada[]): void {
  const juega = empezarTick(s);
  s.gente.forEach((c, i) => {
    if (c.afuera !== null) {
      if (s.tick - c.afuera < 120) {
        c.vy -= 20 * DT;
        c.y += c.vy * DT;
        mover(c);
      }
      return;
    }
    if (!juega) return;
    const e = entradas[i] ?? QUIETO;
    const enPiso = c.y === 0;
    if (e.tocoA && enPiso) {
      c.vy = SALTO;
      contar(s, { que: 'salta', quien: i });
    }
    caminar(c, e, VELOCIDAD, enPiso ? 14 : 5);
    mover(c);
    volar(c);
  });
  if (!juega) return;
  separar(s.gente);
  for (const b of s.baldosas) if (b.vida <= 0) b.tiembla++;
  s.gente.forEach((c, i) => {
    if (c.afuera !== null) return;
    // Un poco de ayuda: del borde del agujero todavía no se cae.
    const margen = 0.16;
    const pisa = [
      [0, 0],
      [margen, 0],
      [-margen, 0],
      [0, margen],
      [0, -margen],
    ]
      .map(([dx, dz]) => baldosaEn(c.x + dx!, c.z + dz!))
      .find((b) => firme(s.baldosas[b]));
    if (c.y > 0) {
      c.en = -1;
      return;
    }
    if (pisa === undefined) {
      c.afuera = s.tick;
      c.vy = 0;
      return contar(s, { que: 'cae', quien: i });
    }
    c.parado = pisa === c.en ? c.parado + 1 : 0;
    if (pisa !== c.en || c.parado % QUIETUD === QUIETUD - 1) gastar(s, pisa);
    c.en = pisa;
  });
  const va = jugado(s) - SOLAS.desde;
  // Cada vez más seguido: a los 50 segundos no queda nada.
  const cada = Math.round(acotar(SOLAS.cada - va / 45, 6, SOLAS.cada));
  if (va > 0 && s.tick % cada === 0) {
    const enteras = s.baldosas.flatMap((b, i) => (b.vida > 0 ? [i] : []));
    const cual = enteras[Math.floor(sortear(s) * enteras.length)];
    if (cual !== undefined) {
      s.baldosas[cual]!.vida = 1;
      gastar(s, cual);
    }
  }
  if (siguen(s.gente).length <= 1) terminar(s, puestosPorCaida(s.gente));
}

function pilotear(s: Piso, i: number): Entrada {
  const yo = s.gente[i]!;
  if (yo.afuera !== null) return QUIETO;
  const aca = baldosaEn(yo.x, yo.z);
  // Va a la mejor de las de alrededor: la más entera, más cerca del medio y sin nadie.
  let mejor = -1;
  let cuanto = -Infinity;
  s.baldosas.forEach((b, j) => {
    if (b.vida <= 0) return;
    const c = centroDe(j);
    const lejos = Math.hypot(c.x - yo.x, c.z - yo.z);
    if (lejos > LADO * 2.6 || j === aca) return;
    const ocupada = s.gente.some((o, k) => k !== i && o.afuera === null && o.en === j) ? 3 : 0;
    const vale = b.vida - lejos * 1.3 - Math.hypot(c.x, c.z) * 0.12 - ocupada;
    const duda = capricho(s, i * 61 + j, 45) * 1.6;
    if (vale + duda > cuanto) [mejor, cuanto] = [j, vale + duda];
  });
  if (mejor < 0) return QUIETO;
  const c = centroDe(mejor);
  const e = haciaPunto(yo, c.x, c.z);
  // Si en el camino hay un agujero, salta.
  const adelante = s.baldosas[baldosaEn(yo.x + e.x * 0.55, yo.z + e.y * 0.55)];
  return { ...e, tocoA: yo.y === 0 && !firme(adelante) && capricho(s, i, 12) < 0.85 };
}

export const piso: Mini<Piso> = {
  id: 'piso',
  nombre: 'El piso se cae',
  lema: 'Las baldosas se rompen al pisarlas. No te caigas.',
  como: [
    'Palanca: moverte',
    'SALTAR: pasa por arriba de un agujero',
    'Cuanto más oscura la baldosa, menos aguanta',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  mando: { palanca: true, a: 'Saltar' },
  crear: (n, semilla) => {
    // Con más gente aguantan más, así dura parecido.
    const vida = 4 + Math.ceil(n * 0.75);
    return {
      ...partida(semilla),
      vida,
      baldosas: Array.from({ length: COLUMNAS * FILAS }, () => ({ vida, tiembla: 0 })),
      gente: enRonda(n, 4.4, 2.6).map((c) => ({ ...c, en: -1, parado: 0 })),
    };
  },
  avanzar,
  pilotear,
};
