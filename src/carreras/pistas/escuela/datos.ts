import type { DatosPista } from '../../motor/pista';

/** El pasillo de las aulas, que va techado: desde qué metro hasta cuál. */
export const PASILLO = { desde: 134, hasta: 226 } as const;

/** Las baldosas coloradas del patio. */
export const PATIO = { desde: 300, hasta: 560 } as const;

export const ESCUELA: DatosPista = {
  id: 'escuela',
  mitad: 6,
  banquina: 2,
  puntos: [
    // La vereda de la escuela.
    { x: 0, z: 0 },
    { x: 0, z: 54 },
    { x: 9, z: 90 },
    // El pasillo.
    { x: 38, z: 108, izq: 1.4, der: 1.4 },
    { x: 84, z: 108, izq: 1.4, der: 1.4 },
    { x: 130, z: 108, izq: 1.4, der: 1.4 },
    { x: 160, z: 96 },
    { x: 170, z: 68 },
    { x: 152, z: 44 },
    // El patio, con la cancha en el medio de la horquilla.
    { x: 116, z: 39 },
    { x: 84, z: 40 },
    { x: 60, z: 38 },
    { x: 45, z: 32 },
    { x: 39, z: 18 },
    { x: 45, z: 4 },
    { x: 60, z: -2 },
    { x: 84, z: -3 },
    { x: 112, z: 1 },
    { x: 144, z: -4, y: 0.6 },
    { x: 168, z: -24, y: 2.2 },
    { x: 168, z: -54, y: 2.6 },
    // La calle de atrás.
    { x: 142, z: -72, y: 1.4 },
    { x: 106, z: -65, y: 0.3 },
    { x: 74, z: -76 },
    { x: 36, z: -80 },
    { x: 9, z: -64 },
    { x: 0, z: -34 },
  ],
  rampas: [
    { tipo: 'lomo', en: 62 },
    { tipo: 'rampa', en: 146 },
    { tipo: 'lomo', en: 346 },
    { tipo: 'rampa', en: 534, de: [-0.5, 6] },
    { tipo: 'lomo', en: 712 },
  ],
  flechas: [
    { en: 16, d: 3 },
    { en: 194, d: 0 },
    { en: 505, d: -3 },
    { en: 812, d: -3 },
  ],
  cajas: [40, 218, 376, 490, 738],
  empanadas: [
    { en: 92, cuantas: 6, d: 3, hasta: -1 },
    { en: 164, cuantas: 6, d: 0 },
    { en: 262, cuantas: 7, d: 3 },
    { en: 426, cuantas: 6, d: -3.5 },
    { en: 548, cuantas: 5, d: 3 },
    { en: 600, cuantas: 6, d: 3, hasta: -3 },
    { en: 772, cuantas: 5, d: 3 },
  ],
};
