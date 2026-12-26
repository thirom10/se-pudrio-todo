/**
 * Formas del cuerpo musculoso (`Cuerpo.musculoso`): espalda ancha, pectorales, un poco de panza, hombros
 * redondos y brazos y piernas que se ensanchan en el medio. Van debajo de la ropa ajustada, en una sola malla por
 * tramo. Las articulaciones quedan donde siempre: las poses sirven igual.
 */
import {
  BufferGeometry,
  CylinderGeometry,
  LatheGeometry,
  PlaneGeometry,
  SphereGeometry,
  Vector2,
} from 'three';
import { unaVez, unir } from './geometria';

/** Altura (desde la cintura), medio ancho, frente y espalda, en proporción al cuerpo. */
const PERFIL = [
  [0.535, 0.3, 0.3, 0.36],
  [0.515, 0.46, 0.43, 0.48],
  [0.47, 0.555, 0.52, 0.56],
  [0.4, 0.585, 0.56, 0.59],
  [0.32, 0.57, 0.53, 0.56],
  [0.23, 0.53, 0.48, 0.49],
  [0.14, 0.508, 0.47, 0.46],
  [0.03, 0.472, 0.46, 0.46],
] as const;
/** Cuánto de bloque tiene: 2 sería un óvalo. */
const CANTO = 3.8;

/** Medio ancho, frente o espalda a la altura `y`, con una curva suave entre los datos. */
function medida(y: number, k: 1 | 2 | 3): number {
  const ultimo = PERFIL.length - 1;
  let n = 0;
  while (n < ultimo - 1 && y < PERFIL[n + 1]![0]) n++;
  const [a, b] = [PERFIL[n]!, PERFIL[n + 1]!];
  const q = Math.min(1, Math.max(0, (a[0] - y) / (a[0] - b[0])));
  const [z, c] = [PERFIL[Math.max(0, n - 1)]!, PERFIL[Math.min(ultimo, n + 2)]!];
  return (
    0.5 *
    (2 * a[k] +
      (b[k] - z[k]) * q +
      (2 * z[k] - 5 * a[k] + 4 * b[k] - c[k]) * q * q +
      (3 * a[k] - z[k] - 3 * b[k] + c[k]) * q ** 3)
  );
}

const campana = (v: number, ancho: number) => Math.exp(-((v / ancho) ** 2));
/** Lo que sobresalen los pectorales, con el pliegue de abajo más marcado que el de arriba. */
function pectoral(x: number, y: number): number {
  const alto = y - 0.385;
  return 0.054 * campana(Math.abs(x) - 0.132, 0.086) * campana(alto, alto < 0 ? 0.056 : 0.1);
}

/** Un poco de panza: redonda, y la remera se mete abajo contra el cinto. */
function panza(x: number, y: number): number {
  const alto = y - 0.155;
  return 0.132 * campana(x, 0.19) * campana(alto, alto < 0 ? 0.125 : 0.115);
}
/** Todo lo que sobresale adelante. */
const relieve = (x: number, y: number) => pectoral(x, y) + panza(x, y);

/** Torso ajustado de una pieza, con el trapecio que sube hasta el cuello. */
export const torsoFuerte = (w: number, d: number): BufferGeometry =>
  unir(`torsoFuerte${w}|${d}`, () => {
    const [arriba, abajo] = [PERFIL[0][0], PERFIL.at(-1)![0]];
    const g = new CylinderGeometry(1, 1, arriba - abajo, 72, 36);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + (arriba + abajo) / 2;
      const [px, pz] = [p.getX(i), p.getZ(i)];
      const r = Math.hypot(px, pz);
      const [sx, sz] = r > 1e-6 ? [px / r, pz / r] : [0, 0];
      const canto = r > 1e-6 ? (Math.abs(sx) ** CANTO + Math.abs(sz) ** CANTO) ** (-1 / CANTO) : 0;
      const x = sx * canto * r * medida(y, 1) * w;
      const z = sz * canto * r * medida(y, sz > 0 ? 2 : 3) * d;
      p.setXYZ(i, x, y, z + (sz > 0 ? relieve(x, y) * Math.min(1, sz * canto * r * 1.4) : 0));
    }
    g.computeVertexNormals();
    return [
      { g, pos: [0, 0, 0] },
      {
        g: new CylinderGeometry(0.3, 1, 0.1, 28, 4).scale(w * 0.44, 1, d * 0.4),
        pos: [0, 0.555, -0.022],
      },
      // Lo que asoma entre la remera y el cinto cuando se agacha.
      {
        g: new SphereGeometry(1, 28, 14).scale(w * 0.42, 0.085, d * 0.45),
        pos: [0, 0.02, 0],
      },
    ];
  });

/** Ruedo de la remera, siguiendo la cintura. */
export const ruedoFuerte = (w: number, d: number): BufferGeometry =>
  unaVez(`ruedoFuerte${w}|${d}`, () => {
    const g = new CylinderGeometry(1, 1, 0.045, 56, 1);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const [px, pz] = [p.getX(i), p.getZ(i)];
      const canto = Math.hypot(px, pz)
        ? (Math.abs(px) ** CANTO + Math.abs(pz) ** CANTO) ** (-1 / CANTO)
        : 0;
      const k = 1.03 * canto;
      const x = px * k * medida(0.05, 1) * w;
      const z = pz * k * medida(0.05, 2) * d;
      p.setXYZ(i, x, p.getY(i) + 0.045, z + (pz > 0 ? panza(x, 0.045) * pz * canto : 0));
    }
    g.computeVertexNormals();
    return g;
  });

/** Dibujo del pecho, pegado a la curva de los pectorales. */
export const estampaFuerte = (w: number, d: number, ancho: number, y0: number): BufferGeometry =>
  unaVez(`estampaFuerte${w}|${d}|${ancho}|${y0}`, () => {
    const g = new PlaneGeometry(ancho, ancho / 2, 20, 10).translate(0, y0, 0);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const [x, y] = [p.getX(i), p.getY(i)];
      const lado = Math.min(1, Math.abs(x) / (medida(y, 1) * w));
      p.setZ(i, (1 - lado ** CANTO) ** (1 / CANTO) * medida(y, 2) * d + relieve(x, y) + 0.004);
    }
    g.computeVertexNormals();
    return g;
  });

/** Tramo torneado: radios a cada altura, redondeado en las puntas. */
const torneado = (puntos: readonly (readonly [number, number])[]) =>
  new LatheGeometry(
    [...puntos].reverse().map(([y, r]) => new Vector2(r, y)),
    20,
  );

/**
 * Hombro, bíceps y tríceps. `lado` es para dónde queda afuera, y `corrido` cuánto sobresale el músculo
 * de la articulación: arriba todo y en el codo nada.
 */
export const brazoFuerte = (r: number, lado: 1 | -1, corrido: number): BufferGeometry =>
  unaVez(`brazoFuerte${r}|${lado}|${corrido}`, () => {
    const g = musculosDelBrazo(r, lado).clone();
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++)
      p.setX(i, p.getX(i) + lado * corrido * Math.min(1, Math.max(0, 1 + p.getY(i) / 0.3)));
    return g;
  });

const musculosDelBrazo = (r: number, lado: 1 | -1): BufferGeometry =>
  unir(`musculosDelBrazo${r}|${lado}`, () => [
    {
      g: new SphereGeometry(r * 1.62, 22, 16).scale(1, 1.12, 1.04),
      pos: [lado * r * 0.1, -0.012, 0],
    },
    {
      g: torneado([
        [-0.02, 0.0001],
        [-0.02, r * 1.3],
        [-0.08, r * 1.3],
        [-0.15, r * 1.32],
        [-0.21, r * 1.2],
        [-0.26, r * 1.02],
        [-0.3, r * 0.98],
        [-0.34, r * 0.8],
        [-0.37, r * 0.42],
        [-0.378, 0.0001],
      ]),
      pos: [0, 0, 0],
    },
    { g: new SphereGeometry(r, 18, 12).scale(0.98, 1.32, 0.95), pos: [0, -0.165, r * 0.5] },
    { g: new SphereGeometry(r, 18, 12).scale(1.02, 1.4, 0.85), pos: [0, -0.13, -r * 0.55] },
  ]);

/** Antebrazo: gordo cerca del codo y fino en la muñeca. */
export const antebrazoFuerte = (r: number): BufferGeometry =>
  unir(`antebrazoFuerte${r}`, () => [
    {
      g: torneado([
        [0.07, 0.0001],
        [0.055, r * 0.5],
        [0.02, r * 0.98],
        [-0.03, r * 1.2],
        [-0.075, r * 1.27],
        [-0.13, r * 1.12],
        [-0.185, r * 0.9],
        [-0.215, r * 0.84],
        [-0.215, 0.0001],
      ]),
      pos: [0, 0, 0],
    },
  ]);

/** Muslo, con el cuádriceps para adelante. */
export const musloFuerte = (r: number): BufferGeometry =>
  unir(`musloFuerte${r}`, () => [
    {
      g: torneado([
        [0.1, 0.0001],
        [0.075, r * 0.7],
        [0.02, r * 1.1],
        [-0.08, r * 1.22],
        [-0.2, r * 1.18],
        [-0.32, r * 1.0],
        [-0.42, r * 0.88],
        [-0.48, r * 0.84],
        [-0.53, r * 0.5],
        [-0.545, 0.0001],
      ]),
      pos: [0, 0, 0],
    },
    { g: new SphereGeometry(r, 20, 14).scale(0.98, 1.75, 0.8), pos: [0, -0.2, r * 0.52] },
  ]);

/** Pantorrilla. */
export const canillaFuerte = (r: number): BufferGeometry =>
  unir(`canillaFuerte${r}`, () => [
    {
      g: torneado([
        [0.06, 0.0001],
        [0.05, r * 0.5],
        [0.0, r * 0.88],
        [-0.1, r * 0.96],
        [-0.2, r * 0.92],
        [-0.32, r * 0.78],
        [-0.42, r * 0.74],
        [-0.42, 0.0001],
      ]),
      pos: [0, 0, 0],
    },
    { g: new SphereGeometry(r, 18, 12).scale(0.86, 1.3, 0.72), pos: [0, -0.13, -r * 0.42] },
  ]);
