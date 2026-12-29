/**
 * Dónde va la cámara: atrás y arriba del tanque, sin meterse nunca en una pared. En un pasillo hay poco lugar, así
 * que se acerca todo lo que haga falta y, cuanto más cerca, más sube y mira por arriba del que maneja. Puro.
 */
import { alcance } from '../motor/choques';
import type { Laberinto } from '../motor/laberinto';

/** Alto de las paredes (m). La cámara queda siempre más abajo: por arriba no se espía. */
export const ALTO_PARED = 3.5;
export const FOV = 66;

const LEJOS = 6.4;
const ALTO = 3.05;
const ALTO_CERCA = 3.3;
/** Lo más que baja y sube la cámara cuando uno mira para arriba o para abajo. */
const BAJA = 1.1;
const SUBE = 0.12;
/** Cuánto se separa de las paredes: más que la esquina de lo primero que dibuja. */
export const AIRE = 0.32;

export interface Toma {
  x: number;
  y: number;
  z: number;
  /** El punto que mira. */
  mx: number;
  my: number;
  mz: number;
}

/** Cuánto lugar hay para atrás de `rumbo`. */
export const lugarAtras = (lab: Laberinto, x: number, z: number, rumbo: number): number =>
  alcance(lab, x, z, -Math.sin(rumbo), -Math.cos(rumbo), LEJOS, AIRE).t;

/** `lejos` es lo que se aleja de verdad: como mucho, `lugarAtras`. `alza`, de -1 (para abajo) a 1. */
export function tomaDeTanque(x: number, z: number, rumbo: number, lejos: number, alza = 0): Toma {
  const [dx, dz] = [Math.sin(rumbo), Math.cos(rumbo)];
  // 0 bien lejos, 1 pegada.
  const cerca = 1 - Math.min(1, lejos / LEJOS);
  const adelante = 4.6;
  return {
    x: x - dx * lejos,
    y: ALTO + (ALTO_CERCA - ALTO) * Math.min(1, cerca * 1.6) - alza * (alza > 0 ? BAJA : SUBE),
    z: z - dz * lejos,
    mx: x + dx * adelante,
    my: 1.25 - cerca * 0.35 + alza * (alza > 0 ? 1.9 : 1.3),
    mz: z + dz * adelante,
  };
}

/** De bien arriba, para que entre el laberinto entero. */
export function tomaDeArriba(lab: Laberinto, aspecto: number, fov = FOV): Toma {
  const media = Math.tan((fov * Math.PI) / 360);
  // Con un poco de aire alrededor, y más del lado de abajo, que está más cerca de la cámara.
  const alto = Math.max((lab.largo / 2 + 7) / media, (lab.ancho / 2 + 5) / media / aspecto + 9);
  const [x, z] = [lab.ancho / 2, lab.largo / 2];
  return { x, y: alto, z: z - alto * 0.22, mx: x, my: 0, mz: z - 1 };
}

export const mezclar = (a: Toma, b: Toma, k: number): Toma => {
  const m = (p: number, q: number) => p + (q - p) * k;
  return {
    ...{ x: m(a.x, b.x), y: m(a.y, b.y), z: m(a.z, b.z) },
    ...{ mx: m(a.mx, b.mx), my: m(a.my, b.my), mz: m(a.mz, b.mz) },
  };
};

/** Da vueltas alrededor del que se quedó sin tanque, o del que ganó. */
export function tomaAlrededor(
  lab: Laberinto,
  x: number,
  z: number,
  angulo: number,
  lejos: number,
  alto: number,
): Toma {
  const hay = Math.min(
    lejos,
    alcance(lab, x, z, -Math.sin(angulo), -Math.cos(angulo), lejos, AIRE).t,
  );
  return {
    ...{ x: x - Math.sin(angulo) * hay, y: alto, z: z - Math.cos(angulo) * hay },
    ...{ mx: x, my: 1.3, mz: z },
  };
}
