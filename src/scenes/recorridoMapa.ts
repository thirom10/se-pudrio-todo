/**
 * Recorrido del selector de mapa, puro: la cámara da la vuelta despacio y en cada una se ven los 360º
 * del escenario. Mira siempre para afuera desde el lado de enfrente, para que entre más lugar, sin
 * salir del centro libre que piden los escenarios (`stages/README.md`).
 */
import type { Encuadre } from './encuadres';

/** Segundos que tarda en dar una vuelta entera. */
export const VUELTA = 30;
/** Cuánto se aleja del medio, a lo largo (x) y a lo ancho (z), en metros. */
const LARGO = 3.4;
const ANCHO = 2.2;
/** Arranca mirando la esquina del fondo a la izquierda y va hacia la derecha. */
const INICIO = -Math.PI * 0.78;

export function encuadreMapa(t: number, aspecto: number): Encuadre {
  const a = INICIO + (t / VUELTA) * Math.PI * 2;
  const [x, z] = [Math.cos(a), Math.sin(a)];
  return {
    pos: [-x * LARGO, 1.75 + Math.sin(t * 0.35) * 0.2, -z * ANCHO],
    mira: [x * 5, 1.6, z * 5],
    k: 60,
    // En pantallas angostas se abre, para que se vea más.
    fov: aspecto < 1.4 ? 58 : 48,
  };
}
