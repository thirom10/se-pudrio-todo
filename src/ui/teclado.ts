/**
 * Teclado del jugador 1: guarda los `e.code` apretados y los traduce a `InputFrame` con la
 * tabla del motor (`inputFromKeyCodes`). La parte pura (`crearTeclado`) se prueba sin DOM;
 * `escucharTeclado` la engancha a `window`.
 */
import { KEYBOARD_MAP, inputFromKeyCodes } from '../engine/input';
import type { InputFrame, InputSource } from '../engine/types';

/** Qué hace cada tecla (o botón del joystick, ver `mandos.ts`). */
export type Mapa = Readonly<Record<string, keyof InputFrame>>;

export interface Teclado {
  abajo: (code: string) => void;
  arriba: (code: string) => void;
  /** Suelta todo (al perder el foco, para que no quede una tecla "pegada"). */
  limpiar: () => void;
  input: () => InputFrame;
  /** Como `InputSource`, para usarlo igual que la IA. */
  fuente: InputSource;
}

export function crearTeclado(mapa: Mapa = KEYBOARD_MAP): Teclado {
  const apretadas = new Set<string>();
  /** Teclas apretadas que todavía no salieron en ningún tick (un toque corto no se pierde). */
  const nuevas = new Set<string>();
  /** Las que salieron en el tick anterior: para volver a pegar hace falta un tick suelta. */
  let antes = new Set<string>();
  const input = () => {
    const salen = new Set<string>();
    for (const code of apretadas) if (!nuevas.has(code)) salen.add(code);
    for (const code of nuevas) {
      if (antes.has(code)) continue; // se soltó y se volvió a apretar: este tick va suelta
      salen.add(code);
      nuevas.delete(code);
    }
    antes = salen;
    return inputFromKeyCodes(salen, mapa);
  };
  return {
    abajo: (code) => {
      if (apretadas.has(code)) return; // repetición automática del teclado
      apretadas.add(code);
      nuevas.add(code);
    },
    arriba: (code) => void apretadas.delete(code),
    limpiar: () => {
      apretadas.clear();
      nuevas.clear();
    },
    input,
    fuente: () => input(),
  };
}

/** Teclas que el navegador usa para otra cosa (mover la página, apretar el botón enfocado). */
const DEL_NAVEGADOR = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

/** Engancha los teclados (uno por jugador) a la ventana; devuelve la función para soltarlos. */
export function escucharTeclado(
  teclados: readonly Teclado[],
  jugando: () => boolean = () => true,
  ventana: Window = window,
): () => void {
  const abajo = (e: KeyboardEvent) => {
    if (jugando() && DEL_NAVEGADOR.includes(e.code)) e.preventDefault();
    for (const t of teclados) t.abajo(e.code);
  };
  const arriba = (e: KeyboardEvent) => teclados.forEach((t) => t.arriba(e.code));
  const blur = () => teclados.forEach((t) => t.limpiar());
  ventana.addEventListener('keydown', abajo);
  ventana.addEventListener('keyup', arriba);
  ventana.addEventListener('blur', blur);
  return () => {
    ventana.removeEventListener('keydown', abajo);
    ventana.removeEventListener('keyup', arriba);
    ventana.removeEventListener('blur', blur);
  };
}
