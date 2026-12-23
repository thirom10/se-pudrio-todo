/** Retratos de los personajes y vistas de los escenarios; los sacan `scenes/Fotos.tsx` y `FotosDeMapas.tsx`. */
import { create } from 'zustand';

export const useFotos = create<{
  fotos: Readonly<Record<string, string>>;
  guardar: (id: string, foto: string) => void;
}>((set) => ({
  fotos: {},
  guardar: (id, foto) => set((s) => ({ fotos: { ...s.fotos, [id]: foto } })),
}));

/** Los escenarios se guardan con esta clave, para que no choquen con un personaje. */
export const claveDeMapa = (id: string): string => `mapa:${id}`;
