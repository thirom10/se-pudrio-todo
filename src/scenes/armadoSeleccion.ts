/** Dónde van los personajes y la cámara del selector según la forma de la pantalla. Puro. */
import { FOV_PELEA } from './encuadres';

/** Plano en el que se paran los personajes. */
export const ADELANTE = 1.5;

export interface Armado {
  /** Distancia de cada personaje al medio. */
  x: number;
  /** Distancia de la cámara a los personajes, su altura y la altura a la que mira. */
  lejos: number;
  alto: number;
  mira: number;
}

const TAN = Math.tan(((FOV_PELEA / 2) * Math.PI) / 180);

/** Media pantalla de ancho, en metros, a la altura de los personajes. */
export const mediaPantalla = (lejos: number, aspecto: number): number => lejos * TAN * aspecto;

/** Apaisada, uno a cada lado de la grilla; vertical, los dos arriba y la grilla abajo. */
export function armadoPara(aspecto: number): Armado {
  if (aspecto < 1) {
    const lejos = Math.min(6.5, 1.12 / (TAN * aspecto));
    return { x: 0.58, lejos, alto: 1.5, mira: 1 - lejos * TAN * 0.32 };
  }
  const lejos = 3.65;
  const x = Math.max(0.62, Math.min(2, mediaPantalla(lejos, aspecto) * 0.69));
  return { x, lejos, alto: 1.25, mira: 1 };
}
