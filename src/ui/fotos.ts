/** Retratos de los personajes para la grilla, por id; los saca `scenes/Fotos.tsx`. */
import { create } from 'zustand';

export const useFotos = create<{
  fotos: Readonly<Record<string, string>>;
  guardar: (id: string, foto: string) => void;
}>((set) => ({
  fotos: {},
  guardar: (id, foto) => set((s) => ({ fotos: { ...s.fotos, [id]: foto } })),
}));
