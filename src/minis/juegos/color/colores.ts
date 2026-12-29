/**
 * Los colores que se pueden pedir, y cómo se reconocen en lo que ve la cámara. Lo mira el propio celular: a la
 * pantalla le llega solo que lo encontró.
 */
export interface UnColor {
  nombre: string;
  /** Para mostrarlo. */
  muestra: string;
  /** Tono en grados (`desde` puede ser mayor que `hasta`: da la vuelta) y lo mínimo de color y de luz, de 0 a 1. */
  desde: number;
  hasta: number;
  color: number;
  luz: number;
}

export const COLORES: readonly UnColor[] = [
  // La piel es un naranja apagado: por eso el rojo y el naranja piden color bien fuerte.
  { nombre: 'rojo', muestra: '#e5372f', desde: 342, hasta: 13, color: 0.58, luz: 0.25 },
  { nombre: 'naranja', muestra: '#ff8c2b', desde: 14, hasta: 41, color: 0.68, luz: 0.5 },
  { nombre: 'amarillo', muestra: '#ffd23f', desde: 42, hasta: 68, color: 0.45, luz: 0.45 },
  { nombre: 'verde', muestra: '#3fae4c', desde: 72, hasta: 168, color: 0.26, luz: 0.15 },
  { nombre: 'azul', muestra: '#2f6bff', desde: 192, hasta: 252, color: 0.36, luz: 0.18 },
  { nombre: 'violeta', muestra: '#8e4be0', desde: 254, hasta: 298, color: 0.24, luz: 0.18 },
  { nombre: 'rosa', muestra: '#ff6fb1', desde: 299, hasta: 341, color: 0.22, luz: 0.5 },
];

/** De 0 a 255 a tono (grados), color y luz (0 a 1). */
export function tonoDe(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return { h: 0, s: 0, v: max / 255 };
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: d / max, v: max / 255 };
}

export function esDe(c: UnColor, r: number, g: number, b: number): boolean {
  const { h, s, v } = tonoDe(r, g, b);
  const adentro = c.desde <= c.hasta ? h >= c.desde && h <= c.hasta : h >= c.desde || h <= c.hasta;
  return adentro && s >= c.color && v >= c.luz;
}

/** Qué parte de la imagen (píxeles RGBA) es de ese color, de 0 a 1. */
export function cuantoHay(c: UnColor, pixeles: ArrayLike<number>): number {
  let si = 0;
  for (let k = 0; k + 3 < pixeles.length; k += 4)
    if (esDe(c, pixeles[k]!, pixeles[k + 1]!, pixeles[k + 2]!)) si++;
  return pixeles.length < 4 ? 0 : si / Math.floor(pixeles.length / 4);
}
/** Con esto en el medio de la imagen, durante un ratito, está encontrado. */
export const ALCANZA = 0.45;
