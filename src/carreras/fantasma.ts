/**
 * El fantasma de la mejor vuelta contra el reloj: por dónde pasó, guardado en el navegador. Son lugares y
 * no volantes, así sigue sirviendo aunque cambie cómo se maneja.
 */
import { obtenerPersonaje } from '../characters/registro';
import { vueltaCorta } from './motor/azar';
import type { Kart } from './motor/tipos';

export interface Fantasma {
  corredor: string;
  /** Lo que tardó la vuelta, en ticks. */
  ticks: number;
  /** De a `CAMPOS` números: x, y, z, rumbo y cuánto iba cruzado, cada `CADA` ticks. */
  puntos: number[];
}

/** Cada cuántos ticks se anota un lugar. */
const CADA = 5;
const CAMPOS = 5;
const CLAVE = 'se-pudrio-todo:fantasma:';
/** Una vuelta más larga que esto (dos minutos) no es para guardar. */
const MAX_PUNTOS = (60 * 120) / CADA;

const redondo = (v: number) => Math.round(v * 1000) / 1000;

export function leerFantasma(texto: string | null): Fantasma | null {
  try {
    const f = JSON.parse(texto ?? 'null') as Partial<Fantasma> | null;
    if (!f || !obtenerPersonaje(f.corredor ?? '') || !Array.isArray(f.puntos)) return null;
    const n = f.puntos.length / CAMPOS;
    return Number.isInteger(n) &&
      n > 1 &&
      f.puntos.every(Number.isFinite) &&
      Number.isInteger(f.ticks) &&
      f.ticks! > 0
      ? { corredor: f.corredor!, ticks: f.ticks!, puntos: f.puntos }
      : null;
  } catch {
    return null;
  }
}

export function fantasmaDe(pista: string): Fantasma | null {
  try {
    return leerFantasma(localStorage.getItem(CLAVE + pista));
  } catch {
    return null;
  }
}

export function guardarFantasma(pista: string, f: Fantasma): void {
  try {
    localStorage.setItem(CLAVE + pista, JSON.stringify(f));
  } catch {
    // Sin permiso para guardar: vale mientras no se cierre.
  }
}

/** Dónde está a `ticks` de empezada la vuelta; `null` si ya la terminó. */
export function lugarDe(f: Fantasma, ticks: number) {
  if (ticks < 0 || ticks >= f.ticks) return null;
  const ultimo = f.puntos.length / CAMPOS - 1;
  const en = Math.min(ultimo, ticks / CADA);
  const i = Math.min(ultimo - 1, Math.floor(en));
  const m = (campo: number) => {
    const a = f.puntos[i * CAMPOS + campo]!;
    return a + (f.puntos[(i + 1) * CAMPOS + campo]! - a) * (en - i);
  };
  const giro = f.puntos[i * CAMPOS + 3]!;
  return {
    x: m(0),
    y: m(1),
    z: m(2),
    rumbo: giro + vueltaCorta(f.puntos[(i + 1) * CAMPOS + 3]! - giro) * (en - i),
    desvio: m(4),
  };
}

/** Va anotando por dónde pasa el kart. `anotar` devuelve la vuelta cuando la termina. */
export function crearGrabador() {
  let desde = -1;
  let puntos: number[] = [];
  return {
    anotar(k: Kart, tick: number): Fantasma | null {
      let hecha: Fantasma | null = null;
      if (k.desdeVuelta !== desde) {
        if (desde >= 0 && puntos.length > CAMPOS && puntos.length <= MAX_PUNTOS * CAMPOS)
          hecha = { corredor: k.id, ticks: k.desdeVuelta - desde, puntos };
        desde = k.desdeVuelta;
        puntos = [];
      }
      if (k.llegada === null && (tick - desde) % CADA === 0)
        puntos.push(...[k.x, k.y, k.z, k.rumbo, k.desvio].map(redondo));
      return hecha;
    },
  };
}
