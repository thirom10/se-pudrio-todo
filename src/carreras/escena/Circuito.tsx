/** La pista con su decorado, el cielo y las luces. Todo lo fijo son unas pocas mallas ya unidas. */
import { useEffect, useMemo, useRef } from 'react';
import { Object3D } from 'three';
import type { DirectionalLight } from 'three';
import { usePorVista } from '../../local/porVista';
import type { FichaPista } from '../pistas/fichaPista';
import type { Pista } from '../motor/tipos';
import { Cielo } from './Cielo';
import { PISO, dibujarPista } from './cinta';
import { MATE } from './mate';
import { Obra } from './obra';

export function Circuito({
  ficha,
  pista,
  foco,
}: {
  ficha: FichaPista;
  pista: Pista;
  /** Alrededor de qué se calculan las sombras, para cada parte de la pantalla. */
  foco: (vista: number) => { x: number; y: number; z: number };
}) {
  const cinta = useMemo(() => dibujarPista(pista, ficha.colores), [pista, ficha]);
  const decorado = useMemo(() => {
    const obra = new Obra();
    ficha.decorar(obra, pista);
    return obra.terminar();
  }, [pista, ficha]);
  useEffect(
    () => () => {
      cinta.dispose();
      for (const g of decorado) g.dispose();
    },
    [cinta, decorado],
  );
  return (
    <>
      <Cielo textura={ficha.textura} niebla={ficha.niebla} />
      <Sol ficha={ficha} foco={foco} />
      <mesh geometry={cinta} material={MATE} receiveShadow />
      <mesh rotation-x={-Math.PI / 2} position-y={PISO - 0.03} receiveShadow>
        <planeGeometry args={[1400, 1400]} />
        <meshLambertMaterial
          color={ficha.colores.terreno}
          polygonOffset
          polygonOffsetFactor={2}
          polygonOffsetUnits={4}
        />
      </mesh>
      {decorado.map((g) => (
        <mesh key={g.uuid} geometry={g} material={MATE} castShadow receiveShadow />
      ))}
      <ficha.Extras pista={pista} />
    </>
  );
}

/** Medio lado del cuadrado con sombras, que acompaña al kart. */
const SOMBRA = 34;

function Sol({
  ficha,
  foco,
}: {
  ficha: FichaPista;
  foco: (vista: number) => { x: number; y: number; z: number };
}) {
  const { luz } = ficha;
  const sol = useRef<DirectionalLight>(null);
  const blanco = useMemo(() => new Object3D(), []);
  usePorVista(({ vista }) => {
    const p = foco(vista);
    // De a pasos, para que los bordes de las sombras no tiemblen al andar.
    const paso = (v: number) => Math.round(v / 2) * 2;
    blanco.position.set(paso(p.x), 0, paso(p.z));
    sol.current?.position.set(
      blanco.position.x + luz.desde[0],
      luz.desde[1],
      blanco.position.z + luz.desde[2],
    );
  });
  return (
    <>
      <hemisphereLight args={[luz.cielo, luz.piso, luz.ambiente]} />
      <primitive object={blanco} />
      <directionalLight
        ref={sol}
        target={blanco}
        color={luz.sol}
        intensity={luz.fuerza}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-SOMBRA}
        shadow-camera-right={SOMBRA}
        shadow-camera-top={SOMBRA}
        shadow-camera-bottom={-SOMBRA}
        shadow-camera-near={1}
        shadow-camera-far={110}
        shadow-bias={-0.0006}
        shadow-normalBias={0.06}
      />
    </>
  );
}
