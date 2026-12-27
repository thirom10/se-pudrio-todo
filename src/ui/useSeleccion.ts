/**
 * Estado del selector, compartido entre la grilla (`Selector.tsx`) y la escena 3D
 * (`scenes/EscenaSeleccion.tsx`), y los controles: teclado y joysticks de los dos jugadores.
 */
import { useCallback, useEffect } from 'react';
import { create } from 'zustand';
import { personajesJugables } from '../characters/registro';
import { sonarEfecto } from '../audio/blips';
import { aparatoDe, jugadorDeMando } from './controles';
import { leerMenu, mandosConectados } from './mandos';
import type { OrdenDeMenu } from './mandos';
import type { Modo } from './flujo';
import { useGameStore } from './store';
import {
  confirmar,
  deshacer,
  deshacerLado,
  empezar,
  fijarLado,
  frenar,
  moverCursor,
  ponerCursor,
} from './seleccion';
import type { Direccion, Lugar, Seleccion } from './seleccion';
import { useMandos } from './useMandos';

interface Guardado {
  s: Seleccion;
  empezar: (modo: Modo) => void;
  mover: (jugador: 0 | 1, hacia: Direccion) => void;
  apuntar: (jugador: 0 | 1, lugar: Lugar) => void;
  confirmar: (jugador: 0 | 1) => void;
  frenar: (lado: 0 | 1) => void;
  /** Deshace la última elección, o la de ese lado; `false` si no había nada que deshacer. */
  deshacer: (lado?: 0 | 1) => boolean;
  /** Online: el rival movió o eligió en su compu. */
  recibir: (lado: 0 | 1, como: Parameters<typeof fijarLado>[2]) => void;
}

const ids = personajesJugables.map((f) => f.id);

export const useSeleccion = create<Guardado>((set, get) => {
  /** Guarda el cambio y hace sonar lo que corresponde; sin cambios no hace nada. */
  const aplicar = (s: Seleccion) => {
    const antes = get().s;
    if (s === antes) return;
    if (s.rechazos > antes.rechazos) sonarEfecto('menu_negado');
    else if (s.elegido[0] !== antes.elegido[0] || s.elegido[1] !== antes.elegido[1])
      sonarEfecto('menu_elegir');
    else sonarEfecto('menu_mover');
    set({ s });
  };
  return {
    s: empezar(ids, 'versus'),
    // Online cada uno elige lo suyo, como de a dos.
    empezar: (modo) => set({ s: empezar(ids, esOnline(modo) ? 'dos' : modo) }),
    mover: (jugador, hacia) => aplicar(moverCursor(get().s, jugador, hacia)),
    apuntar: (jugador, lugar) => aplicar(ponerCursor(get().s, jugador, lugar)),
    confirmar: (jugador) => aplicar(confirmar(get().s, jugador)),
    frenar: (lado) => aplicar(frenar(get().s, lado)),
    recibir: (lado, como) => aplicar(fijarLado(get().s, lado, como)),
    deshacer: (lado) => {
      const s = lado === undefined ? deshacer(get().s) : deshacerLado(get().s, lado);
      if (s) set({ s });
      return !!s;
    },
  };
});

// Cada vez que se entra al selector se arranca de cero, antes de que nada se dibuje.
useGameStore.subscribe((s, previo) => {
  if (s.flujo.pantalla === 'seleccion' && previo.flujo.pantalla !== 'seleccion')
    useSeleccion.getState().empezar(s.flujo.modo);
});

/** `lados`: de a dos con joystick, cambiar quién usa cada cosa. */
export type Orden = Direccion | 'elegir' | 'volver' | 'lados';

const WASD: Readonly<Record<string, Orden>> = {
  KeyA: 'izquierda',
  KeyD: 'derecha',
  KeyW: 'arriba',
  KeyS: 'abajo',
  Space: 'elegir',
  KeyF: 'elegir',
};
const FLECHAS: Readonly<Record<string, Orden>> = {
  ArrowLeft: 'izquierda',
  ArrowRight: 'derecha',
  ArrowUp: 'arriba',
  ArrowDown: 'abajo',
  Enter: 'elegir',
  NumpadEnter: 'elegir',
  KeyJ: 'elegir',
  Numpad1: 'elegir',
};

/**
 * Qué pide una tecla y de quién es. De a dos en un teclado, WASD es de J1 y las flechas de J2; con un
 * joystick, todo el teclado es del que no lo tiene; si no, todo es de J1.
 */
export function ordenDeTecla(
  code: string,
  modo: Modo,
  mandos = 0,
  cambiado = false,
): { jugador: 0 | 1; orden: Orden } | null {
  if (code === 'Escape' || code === 'Backspace') return { jugador: 0, orden: 'volver' };
  if (code === 'Tab' && modo === 'dos' && mandos > 0) return { jugador: 0, orden: 'lados' };
  const orden = WASD[code] ?? FLECHAS[code];
  if (!orden) return null;
  if (modo !== 'dos') return { jugador: 0, orden };
  if (mandos === 1)
    return { jugador: aparatoDe(modo, 1, mandos, cambiado) === 'teclado' ? 0 : 1, orden };
  return { jugador: WASD[code] ? 0 : 1, orden };
}

/** Con el joystick: cruceta o stick, A o Start eligen, B vuelve y Select cambia de lado. */
export const DE_MANDO: Readonly<Record<OrdenDeMenu, Orden>> = {
  left: 'izquierda',
  right: 'derecha',
  up: 'arriba',
  down: 'abajo',
  elegir: 'elegir',
  pausa: 'elegir',
  volver: 'volver',
  select: 'lados',
};

/** Contra gente en otras compus, sea uno contra uno o por equipos. */
export const esOnline = (modo: Modo): boolean => modo === 'online' || modo === 'equipos';

/** Online, de qué lado estoy. */
export const ladoMio = (): 0 | 1 => (useGameStore.getState().flujo.yo === 2 ? 1 : 0);

export function useControlesSeleccion(modo: Modo, volver: () => void): void {
  const cumplir = useCallback(
    (quien: 0 | 1, orden: Orden) => {
      // Online, todo lo de esta compu es de un solo jugador.
      const jugador = esOnline(modo) ? ladoMio() : quien;
      const sel = useSeleccion.getState();
      const { lista, cambiarLados } = useMandos.getState();
      if (orden === 'volver') volver();
      else if (orden === 'lados') {
        if (modo !== 'dos' || lista.length === 0) return;
        sonarEfecto('menu_mover');
        cambiarLados();
      } else if (orden === 'elegir') sel.confirmar(jugador);
      else sel.mover(jugador, orden);
    },
    [modo, volver],
  );
  useOrdenes(modo, cumplir);
}

/** Teclado y joysticks de los selectores (personajes y mapa). `cumplir` tiene que ser estable. */
export function useOrdenes(modo: Modo, cumplir: (jugador: 0 | 1, orden: Orden) => void): void {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const { lista, cambiado } = useMandos.getState();
      const o = ordenDeTecla(e.code, modo, lista.length, cambiado);
      if (!o || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      // Mantener apretado mueve de a pasos, pero no elige ni vuelve de nuevo.
      if (e.repeat && ['elegir', 'volver', 'lados'].includes(o.orden)) return;
      cumplir(o.jugador, o.orden);
    };
    window.addEventListener('keydown', tecla);
    // El primer cuadro solo anota: el botón que abrió esta pantalla puede seguir apretado.
    let antes: Set<OrdenDeMenu>[] = [];
    let frame = requestAnimationFrame(function cuadro() {
      frame = requestAnimationFrame(cuadro);
      const previo = antes;
      antes = mandosConectados().map((m, i) => leerMenu(m, previo[i]));
      antes.forEach((ordenes, i) => {
        const jugador = jugadorDeMando(modo, i, useMandos.getState().cambiado);
        // Uno recién enchufado también arranca anotando.
        if (!previo[i] || jugador === null) return;
        for (const o of ordenes) if (!previo[i].has(o)) cumplir(jugador, DE_MANDO[o]);
      });
    });
    return () => {
      window.removeEventListener('keydown', tecla);
      cancelAnimationFrame(frame);
    };
  }, [modo, cumplir]);
}
