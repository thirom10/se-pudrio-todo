/**
 * Estado compartido entre el loop, el HUD y la escena 3D (Zustand).
 * El flujo de pantallas es el reductor de `flujo.ts`; la partida la publica el loop.
 */
import { create } from 'zustand';
import { ESTADO_INICIAL, siguiente } from './flujo';
import type { Accion, EstadoFlujo } from './flujo';
import type { Partida } from './partida';
import type { EngineEvent } from '../engine/types';
import type { ModoMuneco } from './practica';
import { siguienteMuneco } from './practica';

export interface EventoVisto {
  /** Correlativo, para que la escena y el audio sepan qué ya procesaron. */
  id: number;
  ev: EngineEvent;
}

interface GameStore {
  flujo: EstadoFlujo;
  pausado: boolean;
  /** Ticks (60/s) desde que empezaron las entradas; lo avanza el reloj de la pantalla. */
  tickIntro: number;
  /** Ticks (60/s) desde que empezó la fase `victoria`; lo avanza el reloj de la pantalla. */
  tickVictoria: number;
  partida: Partida | null;
  /** Últimos eventos del motor (se acumulan aunque haya varios ticks por frame). */
  eventos: EventoVisto[];
  /** Qué hace el muñeco de práctica (se cambia desde la pausa). */
  muneco: ModoMuneco;
  /** Panel de movimientos visible (Tab). */
  verMovimientos: boolean;
  /** Lo que pide el jugador. Online, algunas cosas dependen del otro: ver `ponerGuardia`. */
  despachar: (accion: Accion) => void;
  /** Lo mismo, sin preguntar. */
  aplicar: (accion: Accion) => void;
  fijarTickVictoria: (tick: number) => void;
  fijarTickIntro: (tick: number) => void;
  alternarMuneco: () => void;
  alternarMovimientos: () => void;
  alternarPausa: () => void;
  publicar: (partida: Partida, nuevos: readonly EngineEvent[]) => void;
  reiniciar: () => void;
}

const MAX_EVENTOS = 32;
let correlativo = 0;

/** Mira cada acción antes de que se cumpla; `false` la frena. */
type Guardia = (accion: Accion, flujo: EstadoFlujo) => boolean;
let guardia: Guardia | null = null;
export const ponerGuardia = (g: Guardia | null): void => {
  guardia = g;
};

export const useGameStore = create<GameStore>((set, get) => ({
  flujo: ESTADO_INICIAL,
  pausado: false,
  tickIntro: 0,
  tickVictoria: 0,
  partida: null,
  eventos: [],
  muneco: 'quieto',
  verMovimientos: true,
  despachar: (accion) => {
    if (!guardia || guardia(accion, get().flujo)) get().aplicar(accion);
  },
  aplicar: (accion) =>
    set((s) => {
      const flujo = siguiente(s.flujo, accion);
      if (flujo === s.flujo) return s;
      // La partida se conserva en `victoria` (la escena arranca de cómo terminó) y se tira al
      // volver o al empezar la revancha.
      const limpiar =
        flujo.pantalla === 'menu' ||
        flujo.pantalla === 'seleccion' ||
        (flujo.pantalla === 'pelea' && s.flujo.pantalla === 'victoria');
      return {
        flujo,
        pausado: false,
        ...(limpiar ? { partida: null, eventos: [] } : {}),
        ...(flujo.pantalla === 'intro' ? { tickIntro: 0 } : {}),
        ...(flujo.pantalla === 'victoria' && s.flujo.pantalla !== 'victoria'
          ? { tickVictoria: 0 }
          : {}),
      };
    }),
  fijarTickVictoria: (tick) => set({ tickVictoria: tick }),
  fijarTickIntro: (tick) => set({ tickIntro: tick }),
  alternarPausa: () => set((s) => ({ pausado: !s.pausado })),
  alternarMuneco: () => set((s) => ({ muneco: siguienteMuneco(s.muneco) })),
  alternarMovimientos: () => set((s) => ({ verMovimientos: !s.verMovimientos })),
  publicar: (partida, nuevos) =>
    set((s) => ({
      partida,
      eventos:
        nuevos.length === 0
          ? s.eventos
          : [...s.eventos, ...nuevos.map((ev) => ({ id: ++correlativo, ev }))].slice(-MAX_EVENTOS),
    })),
  reiniciar: () =>
    set({
      flujo: ESTADO_INICIAL,
      pausado: false,
      tickVictoria: 0,
      partida: null,
      eventos: [],
      muneco: 'quieto',
      verMovimientos: true,
    }),
}));
