/** La pista: un circuito cerrado que entra entero en la pantalla. Puro, y con la largada en el medio del lado de adelante. */

/** Por dónde pasa el medio de la pista, en metros. */
const PUNTOS: readonly (readonly [number, number])[] = [
  [0, 4.6],
  [-5, 4.7],
  [-9.3, 3.6],
  [-10.2, 0],
  [-9, -3.7],
  [-5.4, -4.6],
  [-2.7, -2.6],
  [0, -0.6],
  [2.9, -2.4],
  [5.6, -4.6],
  [9.1, -3.8],
  [10.2, 0],
  [9.2, 3.7],
  [5, 4.7],
];
/** Medio ancho. */
export const MITAD = 1.45;
const POR_TRAMO = 14;

export interface Punto {
  x: number;
  z: number;
  /** Para dónde se corre (unitario). */
  tx: number;
  tz: number;
  /** Metros desde la largada. */
  s: number;
}

/** Catmull-Rom: una curva suave que pasa por todos los puntos. */
const curva = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 *
  (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);

export const PISTA: readonly Punto[] = (() => {
  const n = PUNTOS.length;
  const p = (i: number) => PUNTOS[(i + n) % n]!;
  const sueltos = PUNTOS.flatMap((_, i) =>
    Array.from({ length: POR_TRAMO }, (_, k) => {
      const t = k / POR_TRAMO;
      return ([0, 1] as const).map((e) =>
        curva(p(i - 1)[e], p(i)[e], p(i + 1)[e], p(i + 2)[e], t),
      ) as [number, number];
    }),
  );
  let s = 0;
  return sueltos.map(([x, z], i) => {
    const [ax, az] = sueltos[(i + 1) % sueltos.length]!;
    const largo = Math.hypot(ax - x, az - z);
    const punto = { x, z, tx: (ax - x) / largo, tz: (az - z) / largo, s };
    s += largo;
    return punto;
  });
})();
export const LARGO = (() => {
  const [a, b] = [PISTA[0]!, PISTA.at(-1)!];
  return b.s + Math.hypot(a.x - b.x, a.z - b.z);
})();

/** El punto más cerca, buscando alrededor del último en que estuvo: así nadie se saltea media pista. */
export function cercano(x: number, z: number, desde: number, alcance = 8): number {
  const n = PISTA.length;
  let [cual, cerca] = [desde, Infinity];
  for (let k = -alcance; k <= alcance; k++) {
    const i = (desde + k + n) % n;
    const d = (PISTA[i]!.x - x) ** 2 + (PISTA[i]!.z - z) ** 2;
    if (d < cerca) [cual, cerca] = [i, d];
  }
  return cual;
}
/** Lo que se corrió del medio (positivo, a la derecha del que corre). */
export const costado = (p: Punto, x: number, z: number): number =>
  (x - p.x) * -p.tz + (z - p.z) * p.tx;
/** El punto que está a esos metros de la largada. */
export function enMetro(s: number): number {
  const v = ((s % LARGO) + LARGO) % LARGO;
  let [a, b] = [0, PISTA.length - 1];
  while (a < b) {
    const m = (a + b + 1) >> 1;
    if (PISTA[m]!.s <= v) a = m;
    else b = m - 1;
  }
  return a;
}
/** Un lugar de la pista a esos metros, corrido del medio. */
export function lugarEn(s: number, corrido: number): { x: number; z: number; rumbo: number } {
  const p = PISTA[enMetro(s)]!;
  return { x: p.x - p.tz * corrido, z: p.z + p.tx * corrido, rumbo: Math.atan2(p.tx, p.tz) };
}
