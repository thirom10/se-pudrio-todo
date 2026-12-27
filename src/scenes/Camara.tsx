import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { PerspectiveCamera, Vector3 } from 'three';
import { leerImpacto } from '../ui/impacto';
import { useGameStore } from '../ui/store';
import { FOV_PELEA } from './encuadres';
import type { Encuadre } from './encuadres';
import { vueltaCorta } from './marco';

/** Pelea 3D: alrededor de qué punto gira y para dónde queda la derecha (giro en Y). */
export interface Pivote {
  x: number;
  y: number;
  z: number;
  giro: number;
}

const ARRIBA = new Vector3(0, 1, 0);
const CORRE = new Vector3();
/** Rapidez con la que la cámara acompaña el giro de la pelea. */
const K_GIRO = 5;

/**
 * Mueve la cámara hacia el encuadre pedido, con temblor en los golpes. Con `pivote`, el encuadre es
 * relativo a ese punto y a ese giro.
 */
export function Camara({
  encuadre,
  pivote,
}: {
  encuadre: (t: number) => Encuadre;
  pivote?: () => Pivote | null;
}) {
  const lugar = useRef(new Vector3());
  const centro = useRef<Pivote | null>(null);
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
      if (
        ev.type === 'guard_break' ||
        ev.type === 'xray_hit' ||
        ev.type === 'crash' ||
        ev.type === 'object_break'
      )
        temblor.current = 0.35;
      if (ev.type === 'ko') {
        temblor.current = 0.5;
        empuje.current = 0.8;
      }
    }
    if (e.temblor) temblor.current = Math.max(temblor.current, e.temblor);
    const k = inicio.current ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * e.k);
    inicio.current = false;
    // Todo se calcula de frente a la pelea; al final se ubica en el mundo.
    const p = pivote ? lugar.current : camera.position;
    destino.current.set(...e.pos);
    if (empuje.current > 0.002) {
      p.z -= empuje.current * Math.min(dt, 0.05) * 6;
      empuje.current *= Math.exp(-dt * 8);
    }
    p.lerp(destino.current, k);
    mira.current.lerp(destino.current.set(...e.mira), k);
    const s = temblor.current;
    if (s > 0.001) {
      p.x += (Math.random() - 0.5) * s * 0.3;
      p.y += (Math.random() - 0.5) * s * 0.3;
      temblor.current *= Math.exp(-dt * 9);
    }
    const a = pivote?.();
    if (a) {
      const c = (centro.current ??= { ...a });
      const kc = e.k >= 20 ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * Math.max(e.k, K_GIRO));
      const kg = e.k >= 20 ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * K_GIRO);
      c.x += (a.x - c.x) * kc;
      c.y += (a.y - c.y) * kc;
      c.z += (a.z - c.z) * kc;
      c.giro += vueltaCorta(c.giro, a.giro) * kg;
      const ubicar = (v: Vector3) => v.applyAxisAngle(ARRIBA, c.giro).add(CORRE.set(c.x, c.y, c.z));
      camera.position.copy(ubicar(destino.current.copy(p)));
      camera.lookAt(ubicar(destino.current.copy(mira.current)));
    } else camera.lookAt(mira.current);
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
