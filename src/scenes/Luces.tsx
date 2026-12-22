/**
 * Luces de la oficina de noche: principal cálida con sombra, contraluces que despegan a los
 * luchadores del fondo, los tubos del techo y, con producción caída, el rojo de las pantallas.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Object3D } from 'three';
import type { MeshBasicMaterial, SpotLight } from 'three';
import type { FichaEscenario } from '../stages/fichaEscenario';

const TUBOS = [-4, 0, 4] as const;
const BRILLO_TUBO = 1.35;

export function Luces({ ficha, alarma }: { ficha: FichaEscenario; alarma: boolean }) {
  const { ambiental, direccional, posicion } = ficha.luz;
  return (
    <>
      <hemisphereLight args={['#a9bbe6', '#4a3527', ambiental * 0.85]} />
      <directionalLight
        position={[posicion.x, posicion.y, posicion.z]}
        color="#ffe2bd"
        intensity={direccional * 1.75}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={0.5}
        shadow-camera-far={18}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={5}
      />
      <directionalLight position={[-5, 3.6, -5]} color="#6fa8ff" intensity={direccional * 2.1} />
      <directionalLight position={[5, 3.2, -4.5]} color="#ff9a5c" intensity={direccional * 1.5} />
      {TUBOS.map((x, i) => (
        <Tubo key={x} x={x} falla={alarma && i === 2} />
      ))}
      <pointLight position={[6.6, 2.4, -4.2]} color="#ff4f9a" intensity={3} distance={5} />
      {alarma && (
        <>
          <pointLight position={[-3.5, 1.25, -3.4]} color="#ff2a1f" intensity={4} distance={4.5} />
          <pointLight position={[3.5, 1.25, -3.4]} color="#ff2a1f" intensity={4} distance={4.5} />
        </>
      )}
    </>
  );
}

/** Panel del techo con su luz. El que falla parpadea apenas, sin destellos fuertes. */
function Tubo({ x, falla }: { x: number; falla: boolean }) {
  const luz = useRef<SpotLight>(null);
  const panel = useRef<MeshBasicMaterial>(null);
  const abajo = useMemo(() => {
    const o = new Object3D();
    o.position.set(x, 0, -2.1);
    return o;
  }, [x]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = falla ? 0.72 + 0.16 * Math.sin(t * 5.3) * Math.sin(t * 1.7) : 1;
    if (luz.current) luz.current.intensity = 24 * k;
    panel.current?.color.setRGB(BRILLO_TUBO * k, BRILLO_TUBO * k, BRILLO_TUBO * 0.94 * k);
  });
  return (
    <>
      <mesh position={[x, 3.77, -1.5]}>
        <boxGeometry args={[1.6, 0.04, 0.5]} />
        <meshBasicMaterial ref={panel} />
      </mesh>
      <primitive object={abajo} />
      <spotLight
        ref={luz}
        position={[x, 3.7, -1.5]}
        target={abajo}
        color="#fff1da"
        angle={1.05}
        penumbra={1}
        decay={2}
        distance={9}
      />
    </>
  );
}
