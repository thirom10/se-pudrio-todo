/** El laberinto de la ronda, con el pasto, el cielo y el sol. */
import { useEffect, useMemo, useRef } from 'react';
import { Object3D } from 'three';
import type { DirectionalLight } from 'three';
import { Cielo } from '../../carreras/escena/Cielo';
import { MATE } from '../../carreras/escena/mate';
import { usePorVista } from '../../local/porVista';
import type { Laberinto } from '../motor/laberinto';
import { PASTO, levantarLaberinto } from './laberinto3d';

const NIEBLA = { color: '#a9d3f0', desde: 70, hasta: 230 };
/** Medio lado del cuadrado con sombras, que acompaña al tanque. */
const SOMBRA = 26;
const SOL = [-17, 34, -21] as const;

export function Mundo({
  lab,
  foco,
  arboles = true,
}: {
  lab: Laberinto;
  /** Alrededor de qué se calculan las sombras, para cada parte de la pantalla. */
  foco: (vista: number) => { x: number; z: number };
  arboles?: boolean;
}) {
  const mallas = useMemo(() => levantarLaberinto(lab, { arboles }), [lab, arboles]);
  useEffect(() => () => mallas.forEach((g) => g.dispose()), [mallas]);
  const sol = useRef<DirectionalLight>(null);
  const blanco = useMemo(() => new Object3D(), []);
  usePorVista(({ vista }) => {
    const p = foco(vista);
    // De a pasos, para que los bordes de las sombras no tiemblen al andar.
    blanco.position.set(Math.round(p.x / 2) * 2, 0, Math.round(p.z / 2) * 2);
    sol.current?.position.set(blanco.position.x + SOL[0], SOL[1], blanco.position.z + SOL[2]);
  });
  return (
    <>
      <Cielo niebla={NIEBLA} />
      <hemisphereLight args={['#dcecff', '#8d8a80', 2.1]} />
      <primitive object={blanco} />
      <directionalLight
        ref={sol}
        target={blanco}
        color="#fff1d8"
        intensity={2.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-SOMBRA}
        shadow-camera-right={SOMBRA}
        shadow-camera-top={SOMBRA}
        shadow-camera-bottom={-SOMBRA}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-bias={-0.0006}
        shadow-normalBias={0.05}
      />
      {mallas.map((g) => (
        <mesh key={g.uuid} geometry={g} material={MATE} castShadow receiveShadow />
      ))}
      <mesh rotation-x={-Math.PI / 2} position={[lab.ancho / 2, -0.12, lab.largo / 2]}>
        <planeGeometry args={[700, 700]} />
        <meshLambertMaterial color={PASTO} />
      </mesh>
    </>
  );
}
