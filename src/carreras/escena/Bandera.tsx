/** La bandera argentina en su mástil, flameando. El dibujo es el de la escuela de las peleas. */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide } from 'three';
import type { Mesh } from 'three';
import type { V3 } from '../../scenes/encuadres';
import { ATLAS } from '../../stages/escuela/atlas';

export function Bandera({
  pos,
  giro = 0,
  alto,
  ancho = 4,
}: {
  pos: V3;
  giro?: number;
  /** Del mástil. */
  alto: number;
  ancho?: number;
}) {
  const h = ancho * 0.625;
  const tela = useMemo(() => {
    const g = ATLAS.planoDe('bandera', ancho, h, 14);
    // Agarrada del mástil por la izquierda.
    g.translate(ancho / 2, 0, 0);
    return g;
  }, [ancho, h]);
  useEffect(() => () => tela.dispose(), [tela]);
  const malla = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const p = malla.current?.geometry.attributes.position;
    if (!p) return;
    const t = clock.elapsedTime * 4.4;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const k = x / ancho;
      p.setZ(i, Math.sin(x * 1.9 - t + p.getY(i) * 0.5) * 0.3 * k * (ancho / 4));
    }
    p.needsUpdate = true;
  });
  return (
    <group position={pos} rotation-y={giro}>
      <mesh position-y={alto / 2} castShadow>
        <cylinderGeometry args={[0.07, 0.12, alto, 8]} />
        <meshLambertMaterial color="#d9dcde" />
      </mesh>
      <mesh position-y={alto + 0.12}>
        <sphereGeometry args={[0.18, 10, 8]} />
        <meshLambertMaterial color="#e0a526" />
      </mesh>
      <mesh ref={malla} geometry={tela} position={[0.1, alto - h / 2 - 0.15, 0]}>
        <meshLambertMaterial map={ATLAS.textura()} side={DoubleSide} />
      </mesh>
    </group>
  );
}
