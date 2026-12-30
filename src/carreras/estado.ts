/** Estado de las carreras, compartido entre el loop, la escena 3D y las pantallas. */
import { create } from 'zustand';
import { personajes, personajesJugables } from '../characters/registro';
import { sortear } from './motor/azar';
import { crearCarrera, vueltaDe } from './motor/carrera';
import { compite } from './motor/kart';
import { rellenoDe, useLocal } from '../local/estado';
import type { Reglas } from '../local/estado';
import { fantasmaDe } from './fantasma';
import type { Fantasma } from './fantasma';
import type { Carrera, Corredor, Dificultad, Kart, Modo, Suceso } from './motor/tipos';
import type { Corrida } from './online/corrida';
import { obtenerPista, pistas, trazadoDe } from './pistas/registro';

/** `sala` es el garage online: eligiendo con los demás. */
export type Pantalla = 'garage' | 'sala' | 'carrera' | 'resultados';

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
  modo: Modo;
  /** Contra el reloj: la vuelta a ganarle. */
  fantasma: Fantasma | null;
  /** En esta corrida se le ganó. */
  fantasmaNuevo: boolean;
  /** El motor la cambia en el lugar: para enterarse, mirar `cuadro`. */
  carrera: Carrera | null;
  cuadro: number;
  /** Cuánto falta para el próximo tick, de 0 a 1: la escena dibuja entre el anterior y este. */
  alfa: number;
  pausado: boolean;
  /** Índice en `carrera.karts` del kart de esta compu; de a varios, el del primero. */
  yo: number;
  /** El de cada uno de los que juegan en esta compu, en el orden de las partes de la pantalla. */
  vistas: readonly number[];
  /** Online: de dónde sale la carrera. `null`, se corre acá contra la CPU. */
  enLinea: Corrida | null;
  /** Online no hay pausa: Esc abre un menú y la carrera sigue. */
  menu: boolean;
  sucesos: SucesoVisto[];
  /** Cambia con cada carrera: la escena arranca de cero, pero la pista no se vuelve a armar. */
  numero: number;
  /** Qué récords se rompieron en esta. */
  record: { carrera: boolean; vuelta: boolean };
  elegir: (
    que: Partial<Pick<EstadoCarreras, 'corredor' | 'pista' | 'dificultad' | 'modo'>>,
  ) => void;
  largar: (semilla?: number) => void;
  /** Los que entraron en «Varios en esta compu», con la pantalla dividida. */
  largarLocal: (semilla?: number) => void;
  /** Otra igual: los mismos, en la misma pista. */
  otraVez: () => void;
  largarOnline: (con: { pista: string; carrera: Carrera; yo: number; corrida: Corrida }) => void;
  irALaSala: () => void;
  publicar: (alfa: number, nuevos: readonly Suceso[]) => void;
  terminar: () => void;
  alternarPausa: () => void;
  volver: () => void;
}

const DE_CERO = { pausado: false, menu: false, sucesos: [], alfa: 0, cuadro: 0 };
const SIN_FANTASMA = { fantasma: null, fantasmaNuevo: false };
const SIN_RECORD = { carrera: false, vuelta: false };
let correlativo = 0;

/** La misma lista en otro orden; con la misma semilla, el mismo. */
export function mezclar<T>(lista: readonly T[], semilla: number): T[] {
  const azar = { azar: semilla };
  const m = [...lista];
  for (let i = m.length - 1; i > 0; i--) {
    const j = Math.floor(sortear(azar) * (i + 1));
    [m[i], m[j]] = [m[j]!, m[i]!];
  }
  return m;
}

/** Los rivales, mezclados, y las personas en el medio del pelotón. */
export function armarGrilla(
  corredor: string | readonly string[],
  semilla: number,
  conCpu = true,
): Corredor[] {
  const gente = [corredor].flat();
  const rivales = conCpu
    ? mezclar(
        personajes.filter((f) => !gente.includes(f.id)),
        semilla,
      )
    : [];
  const orden = rivales.slice(0, MAX_CORREDORES - gente.length).map((f) => f.id);
  // Quién larga adelante de los que juegan juntos también sale sorteado.
  const juntos = gente.length > 1 ? mezclar(gente, semilla) : gente;
  orden.splice(Math.max(0, Math.min(orden.length, 5 - gente.length)), 0, ...juntos);
  return orden.map((id) => ({
    id,
    stats: personajes.find((f) => f.id === id)!.stats,
    humano: gente.includes(id),
  }));
}

/** De a varios en esta compu: cada corredor es uno solo, así que nadie repite. */
export const REGLAS: Reglas = {
  personajes: personajesJugables.map((f) => f.id),
  sinRepetir: true,
  relleno: [
    [0, 'solo ustedes'],
    [MAX_CORREDORES, 'también corren los demás'],
  ],
};
/** Contra el reloj es de a uno. */
export const modoLocal = (modo: Modo): Modo => (modo === 'contrarreloj' ? 'carrera' : modo);

export const useCarreras = create<EstadoCarreras>((set, get) => ({
  pantalla: 'garage',
  corredor: personajesJugables[0]!.id,
  pista: pistas[0]!.id,
  dificultad: 'normal',
  modo: 'carrera',
  ...SIN_FANTASMA,
  carrera: null,
  cuadro: 0,
  alfa: 0,
  pausado: false,
  yo: 0,
  vistas: [0],
  enLinea: null,
  menu: false,
  sucesos: [],
  numero: 0,
  record: SIN_RECORD,
  elegir: (que) => ['garage', 'sala'].includes(get().pantalla) && set(que),
  largar: (semilla = Math.floor(Math.random() * 2 ** 31)) => {
    const { corredor, dificultad, pista, modo } = get();
    const ficha = obtenerPista(pista);
    if (!ficha) return;
    const solo = modo === 'contrarreloj';
    const grilla = armarGrilla(corredor, semilla).filter((c) => c.humano || !solo);
    const yo = grilla.findIndex((c) => c.humano);
    set({
      ...DE_CERO,
      fantasma: solo ? fantasmaDe(pista) : null,
      fantasmaNuevo: false,
      numero: get().numero + 1,
      record: SIN_RECORD,
      pantalla: 'carrera',
      yo,
      vistas: [yo],
      enLinea: null,
      carrera: crearCarrera(trazadoDe(ficha), grilla, {
        vueltas: VUELTAS,
        dificultad,
        semilla,
        modo,
      }),
    });
  },
  largarLocal: (semilla = Math.floor(Math.random() * 2 ** 31)) => {
    const { dificultad, pista, modo } = get();
    const { jugadores, hasta } = useLocal.getState();
    const ficha = obtenerPista(pista);
    if (!ficha || jugadores.length < 2) return;
    const grilla = armarGrilla(
      jugadores.map((j) => j.personaje),
      semilla,
      rellenoDe(REGLAS, hasta) > 0,
    );
    const vistas = jugadores.map((j) => grilla.findIndex((c) => c.id === j.personaje));
    set({
      ...DE_CERO,
      ...SIN_FANTASMA,
      numero: get().numero + 1,
      record: SIN_RECORD,
      pantalla: 'carrera',
      yo: vistas[0]!,
      vistas,
      enLinea: null,
      carrera: crearCarrera(trazadoDe(ficha), grilla, {
        vueltas: VUELTAS,
        dificultad,
        semilla,
        modo: modoLocal(modo),
      }),
    });
  },
  otraVez: () => (get().vistas.length > 1 ? get().largarLocal() : get().largar()),
  largarOnline: ({ pista, carrera, yo, corrida }) =>
    set({
      ...DE_CERO,
      ...SIN_FANTASMA,
      numero: get().numero + 1,
      record: SIN_RECORD,
      pantalla: 'carrera',
      pista,
      carrera,
      yo,
      vistas: [yo],
      enLinea: corrida,
    }),
  irALaSala: () =>
    set({ ...DE_CERO, pantalla: 'sala', carrera: null, enLinea: null, vistas: [get().yo] }),
  publicar: (alfa, nuevos) =>
    set((e) => ({
      alfa,
      cuadro: e.cuadro + 1,
      sucesos:
        nuevos.length === 0
          ? e.sucesos
          : [...e.sucesos, ...nuevos.map((s) => ({ id: ++correlativo, s }))].slice(-MAX_SUCESOS),
    })),
  terminar: () =>
    get().pantalla === 'carrera' && set({ pantalla: 'resultados', pausado: false, menu: false }),
  alternarPausa: () =>
    get().pantalla === 'carrera' &&
    set((e) => (e.enLinea ? { menu: !e.menu } : { pausado: !e.pausado })),
  volver: () =>
    set({ ...DE_CERO, pantalla: 'garage', carrera: null, enLinea: null, vistas: [get().yo] }),
}));

/** El kart de esta compu; de a varios, el de esa parte de la pantalla. */
export const miKart = (c: Carrera | null, vista = 0): Kart | undefined =>
  c?.karts[useCarreras.getState().vistas[vista] ?? -1];
/** Los de todos los que juegan en esta compu. */
export const misKarts = (c: Carrera | null): Kart[] =>
  useCarreras.getState().vistas.flatMap((n) => c?.karts[n] ?? []);

/** Última vuelta: la música se apura. */
export const enUltima = (c: Carrera): boolean =>
  misKarts(c).some((k) => compite(k) && vueltaDe(c, k) === c.vueltas);
