/**
 * Los que juegan en esta compu, cada uno con su control y su personaje. Lo comparten las carreras, los tanques y el
 * todos contra todos: al pasar de un juego a otro siguen los mismos.
 */
import { create } from 'zustand';
import { mandosConectados } from '../ui/mandos';
import type { EstadoMando } from '../ui/mandos';
import { MAX_LOCALES, fuentesDe } from './controles';
import type { Control, Fuente, Pedido } from './controles';

export interface Jugador {
  control: Control;
  personaje: string;
  listo: boolean;
}

/** Lo que cambia de un juego a otro. */
export interface Reglas {
  personajes: readonly string[];
  /** Cada personaje, una sola vez. */
  sinRepetir: boolean;
  /** Con cuántos se completa con la CPU: `[cuántos, cómo se dice]`, de menos a más. */
  relleno: readonly (readonly [number, string])[];
}

interface EstadoLocal {
  jugadores: readonly Jugador[];
  /** Hasta cuántos se completa con la CPU. */
  hasta: number;
  /** Se está eligiendo quién juega: el menú del juego abre directo ahí. */
  armando: boolean;
  /** Se está jugando con la pantalla dividida. */
  jugando: boolean;
  /** Entra a elegir: nadie está listo, y se corrige lo que en este juego no vale. */
  preparar: (r: Reglas) => void;
  /** Alguien apretó algo mientras se elige. Devuelve lo que tiene que hacer la pantalla. */
  atender: (p: Pedido, r: Reglas) => 'empezar' | 'volver' | null;
  /** El jugador `i` sigue con otro control. */
  cambiarControl: (i: number, control: Control) => void;
}

/** El renglón del relleno que vale en este juego: en otro pudo haber quedado un número que acá no está. */
export const rellenoDe = (r: Reglas, hasta: number): number =>
  (r.relleno.find(([n]) => n >= hasta) ?? r.relleno.at(-1)!)[0];

/** Si ya se puede empezar. */
export const estanListos = (jugadores: readonly Jugador[]): boolean =>
  jugadores.length > 1 && jugadores.every((j) => j.listo);

/** El que sigue de la lista, salteando los que ya eligió otro. */
function otroPersonaje(
  r: Reglas,
  usados: readonly string[],
  desde: string | null,
  paso: 1 | -1,
): string {
  const n = r.personajes.length;
  const i = desde === null ? -1 : r.personajes.indexOf(desde);
  for (let k = 1; k <= n; k++) {
    const p = r.personajes[(((i + paso * k) % n) + n) % n]!;
    if (!usados.includes(p)) return p;
  }
  return desde ?? r.personajes[0]!;
}

export const useLocal = create<EstadoLocal>((set, get) => ({
  jugadores: [],
  hasta: 4,
  armando: false,
  jugando: false,
  preparar: (r) => {
    const jugadores: Jugador[] = [];
    for (const j of get().jugadores) {
      const usados = r.sinRepetir ? jugadores.map((x) => x.personaje) : [];
      const sirve = r.personajes.includes(j.personaje) && !usados.includes(j.personaje);
      const personaje = sirve ? j.personaje : otroPersonaje(r, usados, null, 1);
      jugadores.push({ ...j, personaje, listo: false });
    }
    set({ jugadores, hasta: rellenoDe(r, get().hasta), armando: true });
  },
  atender: ({ control, orden }, r) => {
    const { jugadores, hasta } = get();
    const i = jugadores.findIndex((j) => j.control === control);
    const elige = orden === 'elegir' || orden === 'pausa';
    if (i < 0) {
      if (elige && jugadores.length < MAX_LOCALES) {
        // De entrada, uno que nadie tenga: así se distinguen.
        const usados = jugadores.map((j) => j.personaje);
        const personaje = otroPersonaje(r, usados, null, 1);
        set({ jugadores: [...jugadores, { control, personaje, listo: false }] });
      }
      return orden === 'volver' && jugadores.length === 0 ? 'volver' : null;
    }
    const j = jugadores[i]!;
    const cambiar = (que: Partial<Jugador>) =>
      set({ jugadores: jugadores.map((x) => (x === j ? { ...x, ...que } : x)) });
    if (elige) {
      if (j.listo) return estanListos(jugadores) ? 'empezar' : null;
      cambiar({ listo: true });
    } else if (orden === 'volver') {
      if (j.listo) cambiar({ listo: false });
      else set({ jugadores: jugadores.filter((x) => x !== j) });
    } else if (orden === 'left' || orden === 'right') {
      if (j.listo) return null;
      const usados = r.sinRepetir ? jugadores.filter((x) => x !== j).map((x) => x.personaje) : [];
      cambiar({ personaje: otroPersonaje(r, usados, j.personaje, orden === 'left' ? -1 : 1) });
    } else if (orden === 'up' || orden === 'down') {
      const n = r.relleno.length;
      const cual = r.relleno.findIndex(([x]) => x === rellenoDe(r, hasta));
      set({ hasta: r.relleno[(cual + (orden === 'up' ? 1 : -1) + n) % n]![0] });
    }
    return null;
  },
  cambiarControl: (i, control) =>
    set((e) => ({
      jugadores: e.jugadores.map((j, k) => (k === i ? { ...j, control } : j)),
    })),
}));

const controles = (): Control[] => useLocal.getState().jugadores.map((j) => j.control);

/** Qué jugador es ese control, si se está eligiendo o jugando de a varios. */
export function jugadorDe(control: Control): number | null {
  const { armando, jugando } = useLocal.getState();
  const i = armando || jugando ? controles().indexOf(control) : -1;
  return i < 0 ? null : i;
}

/** De dónde salen los botones de cada uno. Con uno solo valen el teclado entero y todos los joysticks. */
export function fuentes(cuantos: number): (Fuente | null)[] {
  const mandos = mandosConectados();
  if (cuantos < 2) return [{ lado: 'entero', mandos }];
  return fuentesDe(controles().slice(0, cuantos), mandos);
}

/** Con qué juega el de una parte de la pantalla, para nombrarle los botones. */
export function controlDe(
  vista: number,
  cuantos: number,
): { mando: EstadoMando | undefined; lado: Fuente['lado'] } {
  const f = fuentes(cuantos)[vista];
  return { mando: f?.mandos[0], lado: f?.lado ?? null };
}
