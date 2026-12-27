/** A qué se está jugando, y lo que un juego le pide a lo que comparten todos: los menús y la música. */
import { create } from 'zustand';
import type { Clima } from '../audio/musica';
import { juegoDeUrl } from './registro';
import type { IdJuego } from './registro';

interface EstadoJuegos {
  /** `null`: eligiendo a qué jugar. */
  actual: IdJuego | null;
  /** El último que se abrió, para volver con el foco ahí. */
  ultimo: IdJuego | null;
  /**
   * Mientras se juega (no en sus menús ni en pausa), el joystick es del juego: el menú solo mira Start
   * y llama a `pausar`. Las peleas no lo usan: tienen su propio flujo.
   */
  enCurso: { pausar: () => void } | null;
  /** Cómo quiere la música el juego actual; `null`, silencio. */
  clima: Clima | null;
  abrir: (id: IdJuego) => void;
  salir: () => void;
  ponerEnCurso: (en: { pausar: () => void } | null) => void;
  ponerClima: (clima: Clima | null) => void;
}

const inicial = typeof window === 'undefined' ? null : juegoDeUrl(window.location?.search ?? '');

export const useJuego = create<EstadoJuegos>((set) => ({
  actual: inicial,
  ultimo: inicial,
  enCurso: null,
  clima: 'normal',
  abrir: (id) => set({ actual: id, ultimo: id, enCurso: null, clima: 'normal' }),
  salir: () => set({ actual: null, enCurso: null, clima: 'normal' }),
  ponerEnCurso: (enCurso) => set({ enCurso }),
  ponerClima: (clima) => set({ clima }),
}));
