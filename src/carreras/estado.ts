/** Estado de las carreras, compartido entre el loop, la escena 3D y las pantallas. */
import { create } from 'zustand';
import { personajes, personajesJugables } from '../characters/registro';
import { sortear } from './motor/azar';
import { crearCarrera, vueltaDe } from './motor/carrera';
import type { Carrera, Corredor, Dificultad, Kart, Suceso } from './motor/tipos';
import { obtenerPista, pistas, trazadoDe } from './pistas/registro';

export type Pantalla = 'garage' | 'carrera' | 'resultados';

export interface SucesoVisto {
  /** Correlativo, para que cada uno sepa qué ya procesó. */
  id: number;
  s: Suceso;
}

export const VUELTAS = 3;
/** Cuántos corren como mucho. */
const MAX_CORREDORES = 8;
const MAX_SUCESOS = 64;

interface EstadoCarreras {
  pantalla: Pantalla;
  corredor: string;
  pista: string;
  dificultad: Dificultad;
  /** El motor la cambia en el lugar: para enterarse, mirar `cuadro`. */
  carrera: Carrera | null;
  cuadro: number;
  /** Cuánto falta para el próximo tick, de 0 a 1: la escena dibuja entre el anterior y este. */
  alfa: number;
  pausado: boolean;
  sucesos: SucesoVisto[];
  /** Cambia con cada carrera: la escena arranca de cero, pero la pista no se vuelve a armar. */
  numero: number;
  /** Qué récords se rompieron en esta. */
  record: { carrera: boolean; vuelta: boolean };
  elegir: (que: Partial<Pick<EstadoCarreras, 'corredor' | 'pista' | 'dificultad'>>) => void;
  largar: (semilla?: number) => void;
  publicar: (alfa: number, nuevos: readonly Suceso[]) => void;
  terminar: () => void;
  alternarPausa: () => void;
  volver: () => void;
}

const SIN_RECORD = { carrera: false, vuelta: false };
let correlativo = 0;

/** Los rivales, mezclados, y la persona en el medio del pelotón. */
export function armarGrilla(corredor: string, semilla: number): Corredor[] {
  const azar = { azar: semilla };
  const rivales = personajes.filter((f) => f.id !== corredor);
  for (let i = rivales.length - 1; i > 0; i--) {
    const j = Math.floor(sortear(azar) * (i + 1));
    [rivales[i], rivales[j]] = [rivales[j]!, rivales[i]!];
  }
  const orden = rivales.slice(0, MAX_CORREDORES - 1).map((f) => f.id);
  orden.splice(Math.min(orden.length, 4), 0, corredor);
  return orden.map((id) => ({
    id,
    stats: personajes.find((f) => f.id === id)!.stats,
    humano: id === corredor,
  }));
}

export const useCarreras = create<EstadoCarreras>((set, get) => ({
  pantalla: 'garage',
  corredor: personajesJugables[0]!.id,
  pista: pistas[0]!.id,
  dificultad: 'normal',
  carrera: null,
  cuadro: 0,
  alfa: 0,
  pausado: false,
  sucesos: [],
  numero: 0,
  record: SIN_RECORD,
  elegir: (que) => get().pantalla === 'garage' && set(que),
  largar: (semilla = Math.floor(Math.random() * 2 ** 31)) => {
    const { corredor, dificultad, pista } = get();
    const ficha = obtenerPista(pista);
    if (!ficha) return;
    set({
      numero: get().numero + 1,
      record: SIN_RECORD,
      pantalla: 'carrera',
      pausado: false,
      sucesos: [],
      alfa: 0,
      cuadro: 0,
      carrera: crearCarrera(trazadoDe(ficha), armarGrilla(corredor, semilla), {
        vueltas: VUELTAS,
        dificultad,
        semilla,
      }),
    });
  },
  publicar: (alfa, nuevos) =>
    set((e) => ({
      alfa,
      cuadro: e.cuadro + 1,
      sucesos:
        nuevos.length === 0
          ? e.sucesos
          : [...e.sucesos, ...nuevos.map((s) => ({ id: ++correlativo, s }))].slice(-MAX_SUCESOS),
    })),
  terminar: () => get().pantalla === 'carrera' && set({ pantalla: 'resultados', pausado: false }),
  alternarPausa: () => get().pantalla === 'carrera' && set((e) => ({ pausado: !e.pausado })),
  volver: () => set({ pantalla: 'garage', carrera: null, pausado: false, sucesos: [] }),
}));

/** El kart de esta compu. */
export const miKart = (c: Carrera | null): Kart | undefined => c?.karts.find((k) => k.humano);

/** Última vuelta: la música se apura. */
export const enUltima = (c: Carrera): boolean => {
  const k = miKart(c);
  return !!k && k.llegada === null && vueltaDe(c, k) === c.vueltas;
};
