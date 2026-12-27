/**
 * Los juegos que se eligen al entrar. Para sumar uno: una entrada acá y su pantalla en `PANTALLAS`
 * (`src/ui/App.tsx`). Ver `src/juegos/README.md`.
 */
export type IdJuego = 'peleas' | 'carreras';

export interface FichaJuego {
  id: IdJuego;
  nombre: string;
  detalle: string;
}

export const JUEGOS: readonly FichaJuego[] = [
  { id: 'peleas', nombre: 'Peleas', detalle: 'Uno contra uno, solo, de a dos u online' },
  {
    id: 'carreras',
    nombre: 'Carreras',
    detalle: 'Karts y poderes contra la CPU, con teclado o joystick',
  },
];

export const esJuego = (id: string | null): id is IdJuego => JUEGOS.some((j) => j.id === id);

/** Con qué juego se arranca según la dirección: `?juego=carreras`, o un link que ya es de peleas. */
export function juegoDeUrl(busqueda: string): IdJuego | null {
  const p = new URLSearchParams(busqueda);
  const id = p.get('juego');
  if (esJuego(id)) return id;
  return p.has('sala') || p.has('escenario') ? 'peleas' : null;
}
