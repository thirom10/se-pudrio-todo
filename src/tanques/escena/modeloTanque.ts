/** El tanque, armado con piezas simples y pintado del color de cada uno. Mira a +z y tiene el origen en el piso. */
import type { BufferGeometry } from 'three';
import { Obra } from '../../carreras/escena/obra';

/** Dónde pisa el que maneja, adentro de la torreta: asoma de la cintura para arriba. */
export const ESCOTILLA = [0, 0.22, -0.12] as const;
/** A qué altura salen los tiros y hasta dónde llega el cañón. */
export const ALTO_DE_TIRO = 0.95;
/** Cada cuánto se repiten los tacos de la oruga (m): al andar corren esta distancia y vuelven. */
export const TACO = 0.24;

const GOMA = '#24262b';
const FIERRO = '#7d848e';
const OSCURO = '#33373f';

const hechas = new Map<string, BufferGeometry>();
const unaVez = (clave: string, hacer: (o: Obra) => void): BufferGeometry => {
  let g = hechas.get(clave);
  if (!g) {
    const o = new Obra();
    hacer(o);
    hechas.set(clave, (g = o.una()));
  }
  return g;
};

/** El casco, sin la torreta ni los tacos de las orugas. */
export const casco = (color: string): BufferGeometry =>
  unaVez(`casco${color}`, (o) => {
    const acostado = [0, 0, Math.PI / 2] as [number, number, number];
    for (const s of [1, -1]) {
      // La oruga: una caja con las dos puntas redondas y las ruedas a la vista.
      o.caja([s * 0.74, 0.29, 0], [0.4, 0.5, 1.6], GOMA);
      for (const z of [-0.8, 0.8])
        o.cilindro([s * 0.74, 0.29, z], 0.25, 0.25, 0.4, GOMA, 14, acostado);
      for (const z of [-0.78, -0.39, 0, 0.39, 0.78])
        o.cilindro([s * 0.95, 0.24, z], 0.16, 0.16, 0.04, FIERRO, 10, acostado);
      o.caja([s * 0.74, 0.6, -0.02], [0.46, 0.06, 1.9], color);
      o.caja([s * 0.74, 0.56, 0.98], [0.46, 0.06, 0.2], color, [0.7, 0, 0]);
      // Faros adelante y luces rojas atrás.
      o.cilindro([s * 0.4, 0.6, 1.02], 0.08, 0.08, 0.1, '#fff3c4', 10, [Math.PI / 2, 0, 0]);
      o.caja([s * 0.42, 0.5, -0.99], [0.16, 0.08, 0.04], '#ff4d3a');
      // Los escapes.
      o.cilindro([s * 0.24, 0.7, -0.95], 0.06, 0.07, 0.3, FIERRO, 8, [-1.2, 0, 0]);
    }
    o.caja([0, 0.48, -0.05], [1.12, 0.36, 1.8], color);
    // El frente, inclinado.
    o.caja([0, 0.52, 0.86], [1.12, 0.08, 0.44], color, [0.62, 0, 0]);
    o.caja([0, 0.34, 0.92], [1.1, 0.2, 0.2], OSCURO);
    // La parrilla del motor.
    for (const z of [-0.88, -0.78, -0.68]) o.caja([0, 0.67, z], [0.6, 0.03, 0.05], OSCURO);
    // Un bidón al costado, bajo: por arriba pasa el cañón.
    o.caja([-0.62, 0.7, -0.72], [0.24, 0.2, 0.3], '#5a6b45');
  });

/** La torreta: un anillo con la escotilla abierta. Retrocede entera con cada tiro. */
export const torreta = (color: string): BufferGeometry =>
  unaVez(`torreta${color}`, (o) => {
    o.cilindro([0, 0.84, -0.12], 0.6, 0.7, 0.4, color, 10);
    o.cilindro([0, 1.06, -0.12], 0.5, 0.52, 0.06, OSCURO, 18);
    o.cilindro([0, 1.08, -0.12], 0.42, 0.42, 0.05, '#14161a', 18);
    o.caja([0, 0.9, 0.46], [0.46, 0.3, 0.26], color);
    // La antena con la banderita, atrás.
    o.cilindro([0.45, 1.5, -0.5], 0.012, 0.016, 1.3, OSCURO, 5);
    o.caja([0.45, 2.03, -0.66], [0.02, 0.2, 0.32], color);
    // La tapa de la escotilla, abierta para el costado: atrás taparía al que maneja.
    o.caja([-0.72, 1.06, -0.12], [0.44, 0.05, 0.5], color, [0, 0, 0.5]);
    const largo = 1.425 - 0.5;
    o.cilindro([0, ALTO_DE_TIRO, 0.5 + largo / 2], 0.085, 0.1, largo, FIERRO, 12, [
      Math.PI / 2,
      0,
      0,
    ]);
    o.cilindro([0, ALTO_DE_TIRO, 1.36], 0.13, 0.13, 0.18, OSCURO, 12, [Math.PI / 2, 0, 0]);
  });

/** Los tacos de una oruga, arriba y abajo: se corren para que se vea que anda. */
export const tacos = (): BufferGeometry =>
  unaVez('tacos', (o) => {
    for (let z = -0.84; z <= 0.72; z += TACO) {
      o.caja([0, 0.03, z + 0.06], [0.42, 0.05, 0.1], '#3d4149');
      o.caja([0, 0.545, z + 0.06], [0.42, 0.03, 0.1], '#3d4149');
    }
  });

/** Lo que queda en el piso donde bajaron a uno. */
export const quemado = (): BufferGeometry =>
  unaVez('quemado', (o) => {
    o.cilindro([0, 0.012, 0], 1.25, 1.35, 0.02, '#2b2826', 14);
    for (const [x, z, r] of [
      [1, 0.6, 0.5],
      [-0.9, 0.8, 0.42],
      [-0.7, -1, 0.5],
      [0.9, -0.8, 0.4],
    ] as const)
      o.cilindro([x, 0.01, z], r, r, 0.02, '#2b2826', 10);
    // Pedazos: una rueda, un taco, un fierro.
    o.cilindro([1.1, 0.06, -0.2], 0.2, 0.2, 0.1, FIERRO, 12);
    o.caja([-1.1, 0.06, 0.1], [0.42, 0.1, 0.12], GOMA, [0, 0.8, 0]);
    o.caja([0.3, 0.05, 1.2], [0.1, 0.08, 0.7], OSCURO, [0, 1.1, 0]);
  });
