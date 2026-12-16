import { create } from 'zustand';

/** Pantallas del juego. Por ahora solo existe la de inicio. */
export type Screen = 'inicio';

interface GameStore {
  screen: Screen;
  setScreen: (screen: Screen) => void;
}

/** Estado compartido entre el motor y la UI (vida, barras, rounds…). */
export const useGameStore = create<GameStore>((set) => ({
  screen: 'inicio',
  setScreen: (screen) => set({ screen }),
}));
