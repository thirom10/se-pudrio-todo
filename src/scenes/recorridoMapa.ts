/**
 * Recorrido del selector de mapa, puro: los dos corren en cámara lenta dando la vuelta al escenario
 * y la cámara, del otro lado del medio, los sigue. En una vuelta se ven los 360º. Todo pasa adentro
 * del centro libre que piden los escenarios (`stages/README.md`).
 */
import type { Encuadre } from './encuadres';
import type { Pose } from './poses';

/** Medio largo (x) y medio ancho (z) de la vuelta, en metros. */
const LARGO = 4.1;
const ANCHO = 1.85;
/** Metros por segundo: unas siete veces más lento que corriendo de verdad. */
const VELOCIDAD = 0.78;
/** Metros entre el que escapa y el que persigue. */
export const VENTAJA = 1.75;
/** Metros que avanza cada zancada completa (dos pasos). */
const ZANCADA = 2.3;

const MUESTRAS = 180;
/** Distancia recorrida al llegar a cada muestra: así la velocidad es pareja en toda la vuelta. */
const TRAMOS = (() => {
  const t = [0];
  for (let i = 1; i <= MUESTRAS; i++) {
    const [a, b] = [((i - 1) / MUESTRAS) * Math.PI * 2, (i / MUESTRAS) * Math.PI * 2];
    t.push(
      t[i - 1]! +
        Math.hypot(LARGO * (Math.cos(b) - Math.cos(a)), ANCHO * (Math.sin(b) - Math.sin(a))),
    );
  }
  return t;
})();
export const VUELTA = TRAMOS[MUESTRAS]!;

/** Ángulo de la vuelta después de `d` metros. Crece siempre, sin saltar al completar una. */
function anguloEn(d: number): number {
  const vueltas = Math.floor(d / VUELTA);
  const resto = d - vueltas * VUELTA;
  let i = 1;
  while (i < MUESTRAS && TRAMOS[i]! < resto) i++;
  const desde = TRAMOS[i - 1]!;
  const k = (resto - desde) / (TRAMOS[i]! - desde);
  return (vueltas + (i - 1 + k) / MUESTRAS) * Math.PI * 2;
}

export interface Corredor {
  x: number;
  z: number;
  /** Hacia dónde corre (radianes, 0 mira a +Z). No salta al dar la vuelta. */
  giro: number;
}

export function corredorEn(d: number): Corredor {
  const a = anguloEn(d);
  const directo = Math.atan2(-LARGO * Math.sin(a), ANCHO * Math.cos(a));
  // `atan2` vuelve a empezar en cada vuelta: se lleva al valor más cercano al que venía.
  const giro = directo + Math.round((-a - directo) / (Math.PI * 2)) * Math.PI * 2;
  return { x: LARGO * Math.cos(a), z: ANCHO * Math.sin(a), giro };
}

/** Metros recorridos a los `t` segundos. Arranca en la esquina del fondo, corriendo hacia la derecha. */
export const avanceEn = (t: number): number => VUELTA * 0.57 + t * VELOCIDAD;

/** Corriendo: zancada larga, brazos cruzados con las piernas y un instante en el aire en cada paso. */
export function poseCorrer(d: number, persigue: boolean): Pose & { alto: number } {
  const q = (d / ZANCADA) * Math.PI * 2;
  const s = Math.sin(q);
  const c = Math.cos(q);
  return {
    lH: [-0.32 - s * 0.88, 0, 0.04],
    lK: [0.28 + Math.max(0, c) * 1.35],
    rH: [-0.32 + s * 0.88, 0, -0.04],
    rK: [0.28 + Math.max(0, -c) * 1.35],
    // El que persigue estira un brazo para agarrarlo.
    lS: persigue ? [-1.35 + s * 0.12, 0, 0.12] : [0.05 + s * 0.85, 0, 0.16],
    lE: persigue ? [-0.3] : [-1.55],
    rS: [0.05 - s * 0.85, 0, -0.16],
    rE: [-1.55],
    torso: [0.3, s * 0.16],
    head: [-0.2, persigue ? 0 : -0.55],
    gesto: persigue ? 'furia' : 'dolor',
    open: true,
    alto: s * s * 0.13,
  };
}

/** Desde el otro lado del medio, mirando a los corredores: atrás de ellos va pasando el lugar. */
export function encuadreMapa(t: number, aspecto: number): Encuadre {
  const { x, z } = corredorEn(avanceEn(t) + VENTAJA / 2);
  return {
    pos: [-x * 0.42, 1.5 + Math.sin(t * 0.3) * 0.12, -z * 0.72],
    mira: [x, 1.25, z],
    k: 60,
    // En pantallas angostas se abre, para que entren los dos.
    fov: aspecto < 1.4 ? 56 : 44,
  };
}
