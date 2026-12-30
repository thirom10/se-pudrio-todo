/**
 * Lo que en la escena depende de quién mira. Con la pantalla dividida se dibuja una vez por jugador, y antes de cada una
 * hay que acomodar lo que cambia: el sol, los puntos de la mira, lo que se corta para ver al que está atrás.
 */
import { createContext, useContext, useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Camera, Clock, PerspectiveCamera } from 'three';

export interface Mirada {
  vista: number;
  camera: Camera;
  /** Lo que mide su parte de la pantalla. */
  size: { width: number; height: number };
  clock: Clock;
}
export type PorVista = (m: Mirada, dt: number) => void;

export interface Division {
  camaras: readonly PerspectiveCamera[];
  /** Lo que mide cada parte, en píxeles. */
  medidas: { width: number; height: number }[];
  antes: Set<PorVista>;
}
/** `null`: una sola pantalla. */
export const EnDivision = createContext<Division | null>(null);

/** Como `useFrame`, pero antes de dibujar cada parte de la pantalla. */
export function usePorVista(que: PorVista): void {
  const d = useContext(EnDivision);
  const ultimo = useRef(que);
  useLayoutEffect(() => {
    ultimo.current = que;
  });
  useFrame(({ camera, size, clock }, dt) => {
    if (!d) ultimo.current({ vista: 0, camera, size, clock }, dt);
  });
  useLayoutEffect(() => {
    if (!d) return;
    const avisar: PorVista = (m, dt) => ultimo.current(m, dt);
    d.antes.add(avisar);
    return () => void d.antes.delete(avisar);
  }, [d]);
}

/** Mueve la cámara de una parte de la pantalla, una vez por cuadro. */
export function useCamaraDe(vista: number, mover: PorVista): void {
  const d = useContext(EnDivision);
  useFrame(({ camera, size, clock }, dt) =>
    mover(
      {
        vista,
        camera: d?.camaras[vista] ?? camera,
        size: d?.medidas[vista] ?? size,
        clock,
      },
      dt,
    ),
  );
}
