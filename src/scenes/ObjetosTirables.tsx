/**
 * Objetos tirables (`MatchState.props`) como bloques: en el piso, en la mano del que lo agarró
 * o volando. Si el motor no manda `props`, no dibuja nada.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import { useGameStore } from '../ui/store';
import { formaDe, ubicarObjeto } from './objetos';

function Objeto({ id }: { id: string }) {
  const malla = useRef<Mesh>(null);
  const forma = formaDe(id);
  useFrame((estado) => {
    const m = useGameStore.getState().partida?.match;
    const p = m?.props?.find((o) => o.id === id);
    const g = malla.current;
    if (!g) return;
    if (!m || !p) {
      g.visible = false;
      return;
    }
    const u = ubicarObjeto(p, m, estado.clock.elapsedTime);
    g.visible = u.visible;
    g.position.set(u.x, u.y, 0);
    g.rotation.set(0, 0, u.giro);
  });
  return (
    <mesh ref={malla} castShadow visible={false}>
      <boxGeometry args={[forma.w, forma.h, forma.d]} />
      <meshStandardMaterial color={forma.color} roughness={0.7} />
    </mesh>
  );
}

export function Objetos() {
  // String estable: solo se vuelve a renderizar si cambia la lista de objetos.
  const ids = useGameStore((s) => s.partida?.match.props?.map((p) => p.id).join('|') ?? '');
  return (
    <group>
      {ids
        .split('|')
        .filter(Boolean)
        .map((id) => (
          <Objeto key={id} id={id} />
        ))}
    </group>
  );
}
