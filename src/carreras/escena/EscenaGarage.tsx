/** El garage: el kart elegido girando en su plataforma, con la gomería atrás. */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group } from 'three';
import type { Ficha } from '../../characters/ficha';
import { obtenerPersonaje, personajesJugables } from '../../characters/registro';
import { useCarreras } from '../estado';
import { Cielo } from './Cielo';
import { MATE } from './mate';
import { Horno } from './Horno';
import { ASIENTO, RUEDAS, carroceria, rueda } from './modeloKart';
import { Obra } from './obra';
import { pilotoDe, useHorno } from './pilotos';

const NIEBLA = { color: '#1a1820', desde: 9, hasta: 26 };

export function EscenaGarage() {
  const corredor = useCarreras((s) => s.corredor);
  const ficha = obtenerPersonaje(corredor);
  const taller = useMemo(() => armarTaller(), []);
  useEffect(() => () => taller.dispose(), [taller]);
  return (
    <>
      <Cielo niebla={NIEBLA} />
      <hemisphereLight args={['#c9d4ee', '#8a7468', 2.6]} />
      <directionalLight
        position={[3.5, 6, 5]}
        color="#ffe2bd"
        intensity={3}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[-5, 3, -4]} color="#6fa8ff" intensity={2.2} />
      <mesh geometry={taller} material={MATE} receiveShadow castShadow />
      {ficha && <Muestra ficha={ficha} />}
      <CamaraFija />
      <Horno fichas={personajesJugables} />
    </>
  );
}

function Muestra({ ficha }: { ficha: Ficha }) {
  const grupo = useRef<Group>(null);
  useHorno((s) => s.listos);
  const piloto = pilotoDe(ficha.id, 'maneja');
  useFrame((_, dt) => {
    if (grupo.current) grupo.current.rotation.y += Math.min(dt, 0.1) * 0.55;
  });
  return (
    <group ref={grupo} position-y={0.24} rotation-y={0.6}>
      <mesh geometry={carroceria(ficha)} material={MATE} castShadow receiveShadow />
      {RUEDAS.map((r, i) => (
        <mesh
          key={i}
          geometry={rueda()}
          material={MATE}
          position={[r.x, r.r, r.z]}
          scale={[r.ancho, r.r, r.r]}
          castShadow
        />
      ))}
      {piloto && (
        <group position={[...ASIENTO]}>
          <mesh geometry={piloto.cuerpo} material={MATE} castShadow receiveShadow />
          <mesh geometry={piloto.cabeza} material={MATE} position={piloto.cuello} castShadow />
          {piloto.calcos.map((c, i) => (
            <mesh key={i} geometry={c.geometria} material={c.material} />
          ))}
        </group>
      )}
    </group>
  );
}

/** En pantallas anchas el menú va a la izquierda y el kart, a la derecha. */
function CamaraFija() {
  const ancha = useThree((s) => s.size.width >= s.size.height * 1.15);
  useFrame(({ camera }) => {
    const x = ancha ? -1.35 : 0;
    camera.position.set(x, 1.9, ancha ? 5.2 : 6.6);
    camera.lookAt(x, ancha ? 0.75 : 0.1, 0);
    if ('fov' in camera && camera.fov !== 45) {
      camera.fov = 45;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

function armarTaller() {
  const o = new Obra();
  o.caja([0, -0.05, 0], [30, 0.1, 30], '#4a4650');
  for (let i = -6; i <= 6; i++) o.caja([i * 2, 0.002, 0], [0.04, 0.01, 30], '#3b3741');
  o.cilindro([0, 0.1, 0], 1.75, 1.85, 0.2, '#ff7b39', 40);
  o.cilindro([0, 0.12, 0], 1.6, 1.6, 0.24, '#2a2730', 40);
  // Pared del fondo con estantes, cubiertas y el tablero de herramientas.
  o.caja([0, 3, -5.2], [30, 6.2, 0.3], '#5a5160');
  o.caja([0, 0.5, -5], [30, 1, 0.2], '#3b3543');
  for (const x of [-6.5, -5.3, -4.1, 4.3, 5.5, 6.7])
    for (let i = 0; i < 3 + (Math.abs(x) > 5 ? 1 : 0); i++)
      o.cilindro([x, 0.18 + i * 0.36, -4.1], 0.52, 0.52, 0.32, i % 2 ? '#1b1c1f' : '#26282d', 16);
  o.caja([1.2, 2.5, -5], [4.2, 2, 0.12], '#8a6a45');
  const FIERROS = ['#aeb4bb', '#c5231d', '#aeb4bb', '#ffd166', '#2553a0', '#aeb4bb', '#c5231d'];
  FIERROS.forEach((color, i) => {
    const x = -0.5 + i * 0.56;
    o.caja([x, 2.45, -4.9], [0.1, 0.9 - (i % 3) * 0.15, 0.06], color);
    o.caja([x, 2.95 - (i % 3) * 0.07, -4.9], [0.3, 0.16, 0.06], '#aeb4bb');
  });
  // Banco con el mate, la notebook y el repuesto que siempre sobra.
  o.caja([1.2, 0.95, -4.4], [4.4, 0.12, 1], '#7b5a3a');
  for (const x of [-0.8, 3.2]) o.bloque([x, 0, -4.4], [0.14, 0.9, 0.8], '#3a3d43');
  o.caja([0.2, 1.05, -4.35], [0.8, 0.05, 0.55], '#23262c');
  o.caja([0.2, 1.32, -4.62], [0.8, 0.52, 0.04], '#6cc7f5', [-0.18, 0, 0]);
  o.bocha([1.4, 1.14, -4.3], [0.13, 0.14, 0.13], '#7a4a26');
  o.cilindro([1.44, 1.32, -4.3], 0.012, 0.012, 0.24, '#c9ccd0', 6, [0, 0, -0.3]);
  o.cilindro([2.4, 1.1, -4.3], 0.22, 0.22, 0.14, '#8d939b', 8);
  return o.una();
}
