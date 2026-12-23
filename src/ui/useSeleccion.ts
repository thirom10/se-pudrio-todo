/**
 * Estado del selector, compartido entre la grilla (`Selector.tsx`) y la escena 3D
 * (`scenes/EscenaSeleccion.tsx`), y los controles: teclado y joysticks de los dos jugadores.
 */
import { useCallback, useEffect } from 'react';
import { create } from 'zustand';
import { personajesJugables } from '../characters/registro';
import { sonarEfecto } from '../audio/blips';
import { BOTON, leerMando, mandosConectados } from './mandos';
import type { EstadoMando } from './mandos';
import type { Modo } from './flujo';
import { useGameStore } from './store';
import { confirmar, deshacer, empezar, frenar, moverCursor, ponerCursor } from './seleccion';
import type { Direccion, Lugar, Seleccion } from './seleccion';

interface Guardado {
  s: Seleccion;
  empezar: (modo: Modo) => void;
  mover: (jugador: 0 | 1, hacia: Direccion) => void;
  apuntar: (jugador: 0 | 1, lugar: Lugar) => void;
  confirmar: (jugador: 0 | 1) => void;
  frenar: (lado: 0 | 1) => void;
  /** Deshace la última elección; `false` si no había nada que deshacer. */
  deshacer: () => boolean;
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
    empezar: (modo) => set({ s: empezar(ids, modo) }),
    mover: (jugador, hacia) => aplicar(moverCursor(get().s, jugador, hacia)),
    apuntar: (jugador, lugar) => aplicar(ponerCursor(get().s, jugador, lugar)),
    confirmar: (jugador) => aplicar(confirmar(get().s, jugador)),
    frenar: (lado) => aplicar(frenar(get().s, lado)),
    deshacer: () => {
      const s = deshacer(get().s);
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

export type Orden = Direccion | 'elegir' | 'volver';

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

/** Qué pide una tecla y de quién es. De a dos, WASD es de J1 y las flechas de J2; si no, todo es de J1. */
export function ordenDeTecla(code: string, modo: Modo): { jugador: 0 | 1; orden: Orden } | null {
  if (code === 'Escape' || code === 'Backspace') return { jugador: 0, orden: 'volver' };
  if (WASD[code]) return { jugador: 0, orden: WASD[code] };
  if (FLECHAS[code]) return { jugador: modo === 'dos' ? 1 : 0, orden: FLECHAS[code] };
  return null;
}

/** Lo que pide un joystick: cruceta o stick, A o Start eligen y B vuelve. */
export function ordenesDeMando(m: EstadoMando): Set<Orden> {
  const a = leerMando(m);
  const out = new Set<Orden>();
  if (a.has('left')) out.add('izquierda');
  if (a.has('right')) out.add('derecha');
  if (a.has('up')) out.add('arriba');
  if (a.has('down')) out.add('abajo');
  if (m.buttons[BOTON.a]?.pressed || m.buttons[BOTON.start]?.pressed) out.add('elegir');
  if (m.buttons[1]?.pressed) out.add('volver');
  return out;
}

export function useControlesSeleccion(modo: Modo, volver: () => void): void {
  const cumplir = useCallback(
    (jugador: 0 | 1, orden: Orden) => {
      const sel = useSeleccion.getState();
      if (orden === 'volver') volver();
      else if (orden === 'elegir') sel.confirmar(jugador);
      else sel.mover(jugador, orden);
    },
    [volver],
  );
  useOrdenes(modo, cumplir);
}

/** Teclado y joysticks de los selectores (personajes y mapa). `cumplir` tiene que ser estable. */
export function useOrdenes(modo: Modo, cumplir: (jugador: 0 | 1, orden: Orden) => void): void {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const o = ordenDeTecla(e.code, modo);
      if (!o || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      // Mantener apretado mueve de a pasos, pero no elige ni vuelve de nuevo.
      if (e.repeat && (o.orden === 'elegir' || o.orden === 'volver')) return;
      cumplir(o.jugador, o.orden);
    };
    window.addEventListener('keydown', tecla);
    // El primer cuadro solo anota: el botón que abrió esta pantalla puede seguir apretado.
    let antes: Set<Orden>[] | null = null;
    let frame = requestAnimationFrame(function cuadro() {
      frame = requestAnimationFrame(cuadro);
      const ahora = mandosConectados().slice(0, 2).map(ordenesDeMando);
      if (antes)
        ahora.forEach((ordenes, i) => {
          for (const o of ordenes)
            if (antes?.[i] && !antes[i].has(o)) cumplir(modo === 'dos' && i === 1 ? 1 : 0, o);
        });
      antes = ahora;
    });
    return () => {
      window.removeEventListener('keydown', tecla);
      cancelAnimationFrame(frame);
    };
  }, [modo, cumplir]);
}
