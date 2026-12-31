import type { DatosPista } from '../../motor/pista';

/** La calle comercial, y el camino de tierra por la vieja colonia. */
export const ALEM = { desde: 312, hasta: 474 } as const;
export const COLONIA = { desde: 496, hasta: 652 } as const;

export const MONTE_GRANDE: DatosPista = {
  id: 'monte-grande',
  mitad: 6.4,
  banquina: 2.2,
  puntos: [
    // La recta de la estación, con la vía al lado.
    { x: 0, z: 0 },
    { x: 0, z: 72 },
    // La vuelta al tanque.
    { x: 5, z: 114 },
    { x: 20, z: 136 },
    { x: 44, z: 140 },
    { x: 66, z: 126 },
    { x: 74, z: 96 },
    { x: 66, z: 58 },
    { x: 80, z: 28 },
    // Alem.
    { x: 112, z: 18, izq: 1.2, der: 1.2 },
    { x: 156, z: 24, izq: 1.2, der: 1.2 },
    { x: 200, z: 16, izq: 1.2, der: 1.2 },
    { x: 246, z: 20, izq: 1.2, der: 1.2 },
    // La colonia.
    { x: 284, z: 2, y: 0.3, der: 3.4 },
    { x: 300, z: -36, y: 0.4, der: 3.4 },
    { x: 282, z: -74, y: 0.3 },
    { x: 244, z: -80 },
    { x: 206, z: -68 },
    // La avenida, con el puentecito sobre el arroyo.
    { x: 168, z: -88, y: 1.2 },
    { x: 128, z: -94, y: 3 },
    { x: 96, z: -85, y: 2 },
    { x: 73, z: -98, y: 0.6 },
    { x: 58, z: -124 },
    { x: 32, z: -142 },
    { x: 6, z: -126 },
    { x: 0, z: -86 },
  ],
  rampas: [
    { tipo: 'rampa', en: 74 },
    { tipo: 'lomo', en: 400 },
    { tipo: 'lomo', en: 412 },
    { tipo: 'rampa', en: 612 },
    { tipo: 'rampa', en: 742, de: [-6.4, 0] },
  ],
  flechas: [
    { en: 18, d: -3 },
    { en: 338, d: 3 },
    { en: 590, d: 0 },
    { en: 952, d: 3 },
  ],
  cajas: [48, 234, 364, 516, 700, 846, 996],
  empanadas: [
    { en: 86, cuantas: 5, d: 0 },
    { en: 140, cuantas: 8, d: 3 },
    { en: 262, cuantas: 6, d: 3, hasta: -2 },
    { en: 430, cuantas: 7, d: -3, hasta: 3 },
    { en: 536, cuantas: 7, d: -7 },
    { en: 628, cuantas: 5, d: 0 },
    { en: 780, cuantas: 5, d: -3 },
    { en: 880, cuantas: 7, d: 3 },
  ],
};
