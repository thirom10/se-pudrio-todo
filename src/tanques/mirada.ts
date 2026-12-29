/**
 * Para dónde mira la cámara, y con ella la torreta. Va aparte del estado porque cambia con cada movimiento del mouse.
 * Mientras nadie apunta va atada al tanque; con el mouse o el stick derecho se suelta y queda fija al laberinto,
 * gire como gire el tanque. Es solo de esta compu: lo que viaja es la puntería (`bits.ts`).
 */
import { vueltaCorta } from '../carreras/motor/azar';

export const mirada = {
  /** Se está apuntando aparte del tanque. */
  suelta: false,
  /** Para dónde, si está suelta (radianes, como los rumbos). */
  rumbo: 0,
  /** Más arriba o más abajo, de -1 a 1. Es solo de la cámara: los tiros van siempre a la misma altura. */
  alza: 0,
  /** Para dónde quedó mirando la cámara en el último cuadro. De acá arranca al soltarse. */
  camara: 0,
};

/** `gira` en radianes, a la izquierda; `sube`, en partes de `alza`. */
export function moverMirada(gira: number, sube: number): void {
  if (!gira && !sube) return;
  if (!mirada.suelta) Object.assign(mirada, { suelta: true, rumbo: mirada.camara });
  mirada.rumbo = vueltaCorta(mirada.rumbo + gira);
  mirada.alza = Math.max(-1, Math.min(1, mirada.alza + sube));
}

/** Vuelve atrás del tanque. */
export const centrarMirada = (): void => void Object.assign(mirada, { suelta: false, alza: 0 });

/* ---------- Qué tan rápido va el mouse ---------- */

export const VELOCIDADES = [
  ['0.4', 'Muy lento'],
  ['0.7', 'Lento'],
  ['1', 'Normal'],
  ['1.5', 'Rápido'],
  ['2.3', 'Muy rápido'],
] as const;
export type Velocidad = (typeof VELOCIDADES)[number][0];
const CLAVE = 'spt.tanques.mouse';

export function velocidadGuardada(): Velocidad {
  try {
    const v = localStorage.getItem(CLAVE);
    return VELOCIDADES.find(([id]) => id === v)?.[0] ?? '1';
  } catch {
    return '1'; // Sin permiso para guardar: la de siempre.
  }
}
export function guardarVelocidad(v: Velocidad): void {
  try {
    localStorage.setItem(CLAVE, v);
  } catch {
    // Queda hasta cerrar la página.
  }
}
