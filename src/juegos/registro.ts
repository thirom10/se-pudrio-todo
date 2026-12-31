/**
 * Los juegos que se eligen al entrar. Para sumar uno: una entrada acá y su pantalla en `PANTALLAS`
 * (`src/ui/App.tsx`). Ver `src/juegos/README.md`.
 */
export type IdJuego = 'peleas' | 'bardo' | 'carreras' | 'tanques' | 'minis';

export interface FichaJuego {
  id: IdJuego;
  nombre: string;
  detalle: string;
  /** De qué es el código de una de sus salas, para avisarle al que lo puso en otro juego. */
  codigo: string;
  /** Está pensado para el celular. Los demás son para la compu, con el celular de joystick si hace falta. */
  enTelefono?: true;
}

export const JUEGOS: readonly FichaJuego[] = [
  {
    id: 'peleas',
    nombre: 'Peleas',
    detalle: 'Uno contra uno, solo, de a dos u online',
    codigo: 'una pelea',
  },
  {
    id: 'bardo',
    nombre: 'Todos contra todos',
    detalle: 'Hasta ocho a la vez, online o contra la CPU',
    codigo: 'un todos contra todos',
  },
  {
    id: 'carreras',
    nombre: 'Carreras',
    detalle: 'Karts y poderes, contra la CPU u online',
    codigo: 'una carrera',
  },
  {
    id: 'tanques',
    nombre: 'Tanques',
    detalle: 'Balas que rebotan en un laberinto, online o contra la CPU',
    codigo: 'una de tanques',
  },
  {
    id: 'minis',
    nombre: 'Mini juegos',
    detalle: 'Hasta ocho, con el celular de joystick o cada uno en su compu',
    codigo: 'los mini juegos',
    enTelefono: true,
  },
];

export const esJuego = (id: string | null): id is IdJuego => JUEGOS.some((j) => j.id === id);

/** Lo que se dice cuando el código es de una sala de otro juego. Las de uno contra uno no traen cuál es. */
export function avisoDeOtroJuego(juego: string | undefined): string {
  const { codigo, nombre } = JUEGOS.find((j) => j.id === (juego || 'peleas')) ?? JUEGOS[0]!;
  return `Ese código es de ${codigo}: entrá desde ${nombre}.`;
}

/** Con qué juego se arranca según la dirección: `?juego=carreras`, o un link que ya es de peleas. */
export function juegoDeUrl(busqueda: string): IdJuego | null {
  const p = new URLSearchParams(busqueda);
  const id = p.get('juego');
  if (esJuego(id)) return id;
  return p.has('sala') || p.has('escenario') ? 'peleas' : null;
}
