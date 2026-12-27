import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { Pintado } from '../../../stages/comun/Pintado';
import { Carteles } from '../../escena/Carteles';
import type { Pista } from '../../motor/tipos';
import { ATLAS_ESCRITORIO, CARTELES_ESCRITORIO, MONITORES } from './carteles';

const PANTALLAS = MONITORES.map(({ dibujo, x, z, giro, ancho }) => ({
  dibujo,
  pos: [x - Math.sin(giro) * 0.45, 7 - 0.12 + ancho * 0.3, z - Math.cos(giro) * 0.45] as [
    number,
    number,
    number,
  ],
  tam: [ancho, ancho * 0.6] as const,
  giro: [0, giro, 0] as [number, number, number],
}));

export function ExtrasEscritorio({ pista }: { pista: Pista }) {
  return (
    <>
      <Carteles
        atlas={ATLAS_ESCRITORIO}
        pista={pista}
        carteles={CARTELES_ESCRITORIO}
        largada="largada"
      />
      <Pintado atlas={ATLAS_ESCRITORIO} planos={PANTALLAS} tipo="luz" />
      <Vapor pos={[50, 10, -40]} />
      <Vapor pos={[102, 8, -52]} />
    </>
  );
}

/** El vapor del café y del mate: unas bochas que suben y se achican. */
function Vapor({ pos }: { pos: [number, number, number] }) {
  const grupo = useRef<Group>(null);
  const cuantas = useMemo(() => [0, 1, 2, 3, 4, 5], []);
  useFrame(({ clock }) => {
    grupo.current?.children.forEach((g, i) => {
      const k = (clock.elapsedTime * 0.16 + i / cuantas.length) % 1;
      g.position.set(Math.sin(k * 5 + i) * 1.1, k * 11, Math.cos(k * 4 + i * 2) * 0.8);
      g.scale.setScalar(Math.sin(k * Math.PI) * 1.5 + 0.01);
    });
  });
  return (
    <group ref={grupo} position={pos}>
      {cuantas.map((i) => (
        <mesh key={i}>
          <icosahedronGeometry args={[1, 1]} />
          <meshLambertMaterial color="#f4f1ea" transparent opacity={0.45} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
