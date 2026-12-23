import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { PerspectiveCamera, Vector3 } from 'three';
import { leerImpacto } from '../ui/impacto';
import { useGameStore } from '../ui/store';
import { FOV_PELEA } from './encuadres';
import type { Encuadre } from './encuadres';

/** Mueve la cámara hacia el encuadre pedido, con temblor en los golpes. */
export function Camara({ encuadre }: { encuadre: (t: number) => Encuadre }) {
  const mira = useRef(new Vector3(0, 1.2, 0));
  const destino = useRef(new Vector3());
  const temblor = useRef(0);
  const empuje = useRef(0);
  const visto = useRef(0);
  const inicio = useRef(true);

  useFrame((estado, dt) => {
    const camera = estado.camera;
    const e = encuadre(estado.clock.elapsedTime);
    const eventos = useGameStore.getState().eventos;
    for (const { id, ev } of eventos) {
      if (id <= visto.current) continue;
      visto.current = id;
      const { impacto } = leerImpacto([ev]);
      if (impacto) {
        const f = impacto.fuerza * (impacto.bloqueado ? 0.35 : 1);
        temblor.current = Math.max(temblor.current, 0.05 + f * 0.5);
        // Empujón hacia adelante en los golpes fuertes.
        if (f > 0.35) empuje.current = Math.max(empuje.current, f * 0.75);
      }
      if (ev.type === 'guard_break' || ev.type === 'xray_hit') temblor.current = 0.35;
      if (ev.type === 'ko') {
        temblor.current = 0.5;
        empuje.current = 0.8;
      }
    }
    if (e.temblor) temblor.current = Math.max(temblor.current, e.temblor);
    const k = inicio.current ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * e.k);
    inicio.current = false;
    destino.current.set(...e.pos);
    if (empuje.current > 0.002) {
      camera.position.z -= empuje.current * Math.min(dt, 0.05) * 6;
      empuje.current *= Math.exp(-dt * 8);
    }
    camera.position.lerp(destino.current, k);
    mira.current.lerp(destino.current.set(...e.mira), k);
    const s = temblor.current;
    if (s > 0.001) {
      camera.position.x += (Math.random() - 0.5) * s * 0.3;
      camera.position.y += (Math.random() - 0.5) * s * 0.3;
      temblor.current *= Math.exp(-dt * 9);
    }
    camera.lookAt(mira.current);
    if (e.inclina) camera.rotateZ(e.inclina);
    if (camera instanceof PerspectiveCamera) {
      const fov = camera.fov + ((e.fov ?? FOV_PELEA) - camera.fov) * k;
      if (Math.abs(fov - camera.fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    }
  });
  return null;
}
