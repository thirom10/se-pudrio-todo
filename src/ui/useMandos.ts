/**
 * Qué joysticks hay, para que lo sepan las pantallas: cuántos, cuáles, de qué lado juega cada uno y
 * los avisos de conexión. Lo mantiene al día `useMandoMenu.ts`, una vez por cuadro.
 */
import { create } from 'zustand';
import type { Modo } from './flujo';
import { aparatoDe } from './controles';
import type { Aparato } from './controles';
import { claveDeMando, mandosConectados } from './mandos';
import type { EstadoMando } from './mandos';
import { useGameStore } from './store';

interface Mandos {
  lista: readonly EstadoMando[];
  /** De a dos: el primero pasa a ser de J2. */
  cambiado: boolean;
  /** Se están probando o configurando los botones: no manejan el menú. */
  probando: boolean;
  /** Último aviso; `n` cambia con cada uno. */
  aviso: { readonly n: number; readonly texto: string } | null;
  cambiarLados: () => void;
  probar: (si: boolean) => void;
  /** Los botones cambiaron: que se vuelva a dibujar lo que los nombra. */
  refrescar: () => void;
}

export const useMandos = create<Mandos>((set) => ({
  lista: [],
  cambiado: false,
  probando: false,
  aviso: null,
  cambiarLados: () => set((s) => ({ cambiado: !s.cambiado })),
  probar: (si) => set({ probando: si }),
  refrescar: () => set((s) => ({ lista: [...s.lista] })),
}));

export const avisarDeMando = (texto: string): void =>
  useMandos.setState((s) => ({ aviso: { n: (s.aviso?.n ?? 0) + 1, texto } }));

/** Mira qué hay conectado. Si en plena pelea se va uno, la pausa. */
export function sincronizarMandos(ahora: readonly EstadoMando[] = mandosConectados()): void {
  const { lista } = useMandos.getState();
  const igual = (m: EstadoMando, i: number) =>
    m.id === lista[i]!.id &&
    m.celular === lista[i]!.celular &&
    m.cortado === lista[i]!.cortado &&
    claveDeMando(m) === claveDeMando(lista[i]!);
  if (ahora.length === lista.length && ahora.every(igual)) return;
  const seFue = ahora.length < lista.length;
  useMandos.setState({
    lista: ahora.map(({ id, mapping, buttons, axes, celular, index, clave, cortado }) => ({
      ...{ id, mapping, buttons, axes, celular },
      ...{ index, clave, cortado },
    })),
  });
  // Los celulares avisan por su cuenta, con el nombre (`src/celulares/estado.ts`).
  const enchufados = (todos: readonly EstadoMando[]) => todos.filter((m) => !m.celular).length;
  const mas = enchufados(ahora) - enchufados(lista);
  if (mas) avisarDeMando(mas < 0 ? 'Se desconectó el joystick' : 'Joystick conectado');
  const juego = useGameStore.getState();
  if (seFue && juego.flujo.pantalla === 'pelea' && !juego.pausado) juego.alternarPausa();
}

/** Con qué juega cada uno ahora. */
export function useAparato(modo: Modo, jugador: 1 | 2): Aparato {
  return useMandos((s) => aparatoDe(modo, jugador, s.lista.length, s.cambiado));
}

/** El joystick de un jugador (contra la CPU, el primero), para nombrar sus botones. */
export function useMandoDe(modo: Modo, jugador: 1 | 2): EstadoMando | undefined {
  return useMandos((s) => {
    const i = modo === 'dos' && s.lista.length > 1 ? jugador - 1 : 0;
    return s.lista[s.cambiado && s.lista.length > 1 ? 1 - i : i];
  });
}
