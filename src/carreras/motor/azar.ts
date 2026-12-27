/** Azar repetible guardado en el estado de la carrera (mulberry32). Devuelve de 0 a 1. */
export function sortear(c: { azar: number }): number {
  c.azar = (c.azar + 0x6d2b79f5) | 0;
  let t = c.azar;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const acotar = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

/** Ángulo equivalente entre -π y π. */
export function vueltaCorta(a: number): number {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}
