import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { useGameStore } from '../ui/store';
import type { Encuadre } from './encuadres';

/** Mueve la cámara hacia el encuadre pedido, con temblor en los golpes. */
export function Camara({ encuadre }: { encuadre: (t: number) => Encuadre }) {
  const mira = useRef(new Vector3(0, 1.2, 0));
  const destino = useRef(new Vector3());
  const temblor = useRef(0);
  const visto = useRef(0);
  const inicio = useRef(true);

  useFrame((estado, dt) => {
    const camera = estado.camera;
    const e = encuadre(estado.clock.elapsedTime);
    const eventos = useGameStore.getState().eventos;
    for (const { id, ev } of eventos) {
      if (id <= visto.current) continue;
      visto.current = id;
      if (ev.type === 'hit') temblor.current = Math.max(temblor.current, (ev.damage ?? 5) / 40);
      if (ev.type === 'guard_break' || ev.type === 'xray_hit' || ev.type === 'ko')
        temblor.current = 0.35;
    }
    if (e.temblor) temblor.current = Math.max(temblor.current, e.temblor);
    const k = inicio.current ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * e.k);
    inicio.current = false;
    destino.current.set(...e.pos);
    camera.position.lerp(destino.current, k);
    mira.current.lerp(destino.current.set(...e.mira), k);
    const s = temblor.current;
    if (s > 0.001) {
      camera.position.x += (Math.random() - 0.5) * s * 0.3;
      camera.position.y += (Math.random() - 0.5) * s * 0.3;
      temblor.current *= Math.exp(-dt * 9);
    }
    camera.lookAt(mira.current);
  });
  return null;
}
