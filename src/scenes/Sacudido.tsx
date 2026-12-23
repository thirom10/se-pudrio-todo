/** Todo lo que está adentro (la oficina entera) tiembla con la onda de los golpes pesados. */
import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { leerSismo } from './sismo';

export function Sacudido({ children }: { children: ReactNode }) {
  const g = useRef<Group>(null);
  const movido = useRef(false);
  useFrame(({ clock }) => {
    const o = g.current;
    const { fuerza } = leerSismo();
    if (!o || (fuerza < 0.01 && !movido.current)) return;
    movido.current = fuerza >= 0.01;
    const f = movido.current ? Math.min(1.6, fuerza) : 0;
    const t = clock.elapsedTime;
    o.position.set(
      Math.sin(t * 83) * 0.028 * f,
      Math.sin(t * 67 + 1) * 0.022 * f,
      Math.sin(t * 71 + 2) * 0.024 * f,
    );
    o.rotation.set(Math.sin(t * 59) * 0.004 * f, 0, Math.sin(t * 53 + 1) * 0.0055 * f);
  });
  return <group ref={g}>{children}</group>;
}
