/**
 * Teclado del jugador 1: guarda los `e.code` apretados y los traduce a `InputFrame` con la
 * tabla del motor (`inputFromKeyCodes`). La parte pura (`crearTeclado`) se prueba sin DOM;
 * `escucharTeclado` la engancha a `window`.
 */
import { inputFromKeyCodes } from '../engine/input';
import type { InputFrame, InputSource } from '../engine/types';

export interface Teclado {
  abajo: (code: string) => void;
  arriba: (code: string) => void;
  /** Suelta todo (al perder el foco, para que no quede una tecla "pegada"). */
  limpiar: () => void;
  input: () => InputFrame;
  /** Como `InputSource`, para usarlo igual que la IA. */
  fuente: InputSource;
}

export function crearTeclado(): Teclado {
  const apretadas = new Set<string>();
  const input = () => inputFromKeyCodes(apretadas);
  return {
    abajo: (code) => void apretadas.add(code),
    arriba: (code) => void apretadas.delete(code),
    limpiar: () => apretadas.clear(),
    input,
    fuente: () => input(),
  };
}

/** Engancha el teclado a la ventana; devuelve la función para soltarlo. */
export function escucharTeclado(teclado: Teclado, ventana: Window = window): () => void {
  const abajo = (e: KeyboardEvent) => teclado.abajo(e.code);
  const arriba = (e: KeyboardEvent) => teclado.arriba(e.code);
  const blur = () => teclado.limpiar();
  ventana.addEventListener('keydown', abajo);
  ventana.addEventListener('keyup', arriba);
  ventana.addEventListener('blur', blur);
  return () => {
    ventana.removeEventListener('keydown', abajo);
    ventana.removeEventListener('keyup', arriba);
    ventana.removeEventListener('blur', blur);
  };
}
