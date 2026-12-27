/** Lo que ayuda a no perderse entre tantos: mi aro en el piso y la flecha sobre el que tengo apuntado. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import { useBardo } from '../estado';
import { vive } from '../motor/sentidos';
import type { Visto } from './visto';

export function Marcas({ vistos, color }: { vistos: readonly Visto[]; color: string }) {
  const aro = useRef<Mesh>(null);
  const flecha = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const { pelea, mirando } = useBardo.getState();
    const yo = pelea?.peleadores[mirando];
    const v = vistos[mirando];
    const sigue = !!pelea && pelea.fase !== 'fin' && !!yo && vive(yo) && !!v;
    if (aro.current) {
      aro.current.visible = sigue;
      if (sigue) aro.current.position.set(v.x, v.piso + 0.02, v.z);
    }
    const f = flecha.current;
    if (!f) return;
    const cual = sigue ? yo.blanco : null;
    const b = cual === null ? undefined : vistos[cual];
    const otro = cual === null ? undefined : pelea?.peleadores[cual];
    f.visible = !!b && !!otro && vive(otro);
    if (!b || !otro) return;
    const t = clock.elapsedTime;
    const alto = otro.f.state === 'knockdown' || otro.f.state === 'getup' ? 1.1 : 2.42;
    f.position.set(b.x, b.y + b.piso + alto + Math.sin(t * 6) * 0.05, b.z);
    f.rotation.y = t * 2.5;
    // El elegido a mano se marca más grande: no va a cambiar solo.
    f.scale.setScalar(yo?.fijo ? 1.5 : 1);
  });
  return (
    <>
      <mesh ref={aro} rotation-x={-Math.PI / 2} visible={false} renderOrder={1}>
        <ringGeometry args={[0.46, 0.55, 36]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} depthWrite={false} />
      </mesh>
      <mesh ref={flecha} visible={false} rotation-x={Math.PI}>
        <coneGeometry args={[0.1, 0.2, 4]} />
        <meshBasicMaterial color="#ff4a3c" />
      </mesh>
    </>
  );
}
