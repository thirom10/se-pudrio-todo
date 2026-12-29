/**
 * Cosas para agarrar: cada tanto cae una y la usa el primero que la pisa.
 *  - Café: un rato más rápido, y con todo el aire.
 *  - Matafuegos: despide a todos los que tenga cerca.
 *  - Cinta: deja pegado al piso al rival que tenga más cerca.
 */
import { QUIETO } from '../mando';
import {
  DT,
  capricho,
  contar,
  despedir,
  distancia,
  entre,
  haciaPunto,
  jugado,
  sortear,
} from './comun';
import type { ConAire, Cuerpo } from './comun';
import { TICKS } from './tipos';
import type { Mini, Partida } from './tipos';

export const TIPOS = ['cafe', 'matafuegos', 'cinta'] as const;
export type TipoDeCosa = (typeof TIPOS)[number];
export const NOMBRE_DE_COSA: Readonly<Record<TipoDeCosa, string>> = {
  cafe: '¡Café!',
  matafuegos: '¡Matafuegos!',
  cinta: '¡Cinta!',
};
const DURA = { cafe: 5 * TICKS, cinta: 1.5 * TICKS };
const CAFE = 0.4;
export const SOPLIDO = { radio: 2.7, fuerza: 9 };
/** Cada cuánto cae una, cuánto espera en el piso y a cuánto se agarra. */
const CAEN = { desde: 4 * TICKS, min: 4.5, max: 8 };
export const COSA = { cae: 30, queda: 9 * TICKS, alcance: 0.75, juntas: 2 };

export interface Cosa {
  tipo: TipoDeCosa;
  x: number;
  z: number;
  hace: number;
}
export interface Cosas {
  lista: Cosa[];
  falta: number;
  /** Ticks que le quedan a cada uno de lo que agarró o le pusieron. */
  cafe: number[];
  pegado: number[];
}
type ConGente = Partida & { gente: (Cuerpo & Partial<ConAire>)[] };

/** `lugar` dice dónde puede caer una, o `null` si ahora no hay dónde. */
export function conCosas<P extends Partida>(
  mini: Mini<P>,
  lugar: (p: P, a: number, b: number) => { x: number; z: number } | null,
): Mini<P> {
  const agarrar = (p: ConGente, i: number, cosa: Cosa): void => {
    const cosas = p.cosas!;
    const c = p.gente[i]!;
    contar(p, { que: 'agarra', quien: i, x: cosa.x, z: cosa.z });
    if (cosa.tipo === 'cafe') {
      cosas.cafe[i] = DURA.cafe;
      if (c.aire !== undefined) Object.assign(c, { aire: 1, agotado: false });
      return;
    }
    const rivales = p.gente
      .map((o, j) => ({ o, j, lejos: distancia(c, o) }))
      .filter(({ o, j }) => j !== i && o.afuera === null)
      .sort((a, b) => a.lejos - b.lejos);
    if (cosa.tipo === 'cinta') {
      if (rivales[0]) cosas.pegado[rivales[0].j] = DURA.cinta;
      return;
    }
    contar(p, { que: 'sopla', quien: i, x: c.x, z: c.z, fuerza: 1 });
    for (const { o, j, lejos } of rivales) {
      if (lejos > SOPLIDO.radio) continue;
      despedir(c, o, SOPLIDO.fuerza * (1 - (lejos / SOPLIDO.radio) * 0.4));
      const extra = o as Cuerpo & { tropieza?: number; mareo?: number };
      if (extra.tropieza !== undefined) extra.tropieza = 22;
      if (extra.mareo !== undefined) extra.mareo = 22;
      contar(p, { que: 'golpe', quien: j, fuerza: 0.5 });
    }
  };
  return {
    ...mini,
    como: [...mini.como, 'Pisá lo que cae: el café apura, el matafuegos empuja y la cinta pega'],
    crear: (n, semilla) => {
      const p = mini.crear(n, semilla);
      const ceros = () => Array.from({ length: n }, () => 0);
      p.cosas = { lista: [], falta: CAEN.desde, cafe: ceros(), pegado: ceros() };
      return p;
    },
    avanzar: (p, entradas) => {
      const cosas = p.cosas!;
      mini.avanzar(
        p,
        entradas.map((e, i) => (cosas.pegado[i]! > 0 ? QUIETO : e)),
      );
      if (p.fase !== 'juego') return;
      const q = p as unknown as ConGente;
      q.gente.forEach((c, i) => {
        cosas.pegado[i] = Math.max(0, cosas.pegado[i]! - 1);
        if (cosas.cafe[i]! === 0 || c.afuera !== null) return;
        cosas.cafe[i]!--;
        // Lo que camina de más por el café.
        c.x += c.vx * DT * CAFE;
        c.z += c.vz * DT * CAFE;
      });
      if (jugado(p) > 0 && --cosas.falta <= 0) {
        cosas.falta = Math.round(entre(p, CAEN.min, CAEN.max) * TICKS);
        const donde = lugar(p, sortear(p), sortear(p));
        const tipo = TIPOS[Math.floor(sortear(p) * TIPOS.length)]!;
        if (donde && cosas.lista.length < COSA.juntas)
          cosas.lista.push({ tipo, ...donde, hace: 0 });
      }
      cosas.lista = cosas.lista.filter((cosa) => {
        cosa.hace++;
        if (cosa.hace < COSA.cae) return true;
        const i = q.gente.findIndex(
          (c) => c.afuera === null && c.y < 0.8 && distancia(c, cosa) < COSA.alcance,
        );
        if (i >= 0) agarrar(q, i, cosa);
        return i < 0 && cosa.hace < COSA.cae + COSA.queda;
      });
    },
    pilotear: (p, i) => {
      const e = mini.pilotear(p, i);
      const c = (p as unknown as ConGente).gente[i]!;
      if (c.afuera !== null || capricho(p, i + 70, 100) > 0.5) return e;
      const cerca = p.cosas!.lista.find((x) => distancia(x, c) < 2.2);
      return cerca ? { ...haciaPunto(c, cerca.x, cerca.z), tocoA: e.tocoA } : e;
    },
    celular: (p, i) => {
      const suyo = mini.celular?.(p, i) ?? {};
      const { cafe, pegado } = p.cosas!;
      if (pegado[i]! > 0) return { ...suyo, titulo: '¡Te pegaron con cinta!' };
      return cafe[i]! > 0 ? { ...suyo, titulo: '¡Café! Vas más rápido' } : suyo;
    },
  };
}
