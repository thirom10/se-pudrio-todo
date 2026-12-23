/**
 * Luces de la oficina de noche: principal cálida con sombra, contraluces que despegan a los
 * luchadores del fondo y los tubos del techo. El rojo de las pantallas y el neón son halos pintados
 * (`Oficina.tsx`), que no cuestan nada.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { HemisphereLight, Object3D } from 'three';
import type { MeshBasicMaterial, SpotLight } from 'three';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { leerSismo } from './sismo';

const TUBOS = [-4, 0, 4] as const;
const BRILLO_TUBO = 1.12;
/** Nombre de la luz de ambiente: cada escenario tiene que tener una, la usa `LuzDeCine`. */
export const AMBIENTE = 'ambiente';

export function Luces({ ficha, alarma }: { ficha: FichaEscenario; alarma: boolean }) {
  const { ambiental, direccional, posicion } = ficha.luz;
  return (
    <>
      <hemisphereLight name={AMBIENTE} args={['#b9c4e2', '#6b5546', ambiental * 1.75]} />
      <directionalLight
        position={[posicion.x, posicion.y, posicion.z]}
        color="#ffe2bd"
        intensity={direccional * 1.75}
        castShadow
        shadow-mapSize={[1536, 1536]}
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
    </>
  );
}

/**
 * Mientras está montado sube la luz que viene de abajo: en las tomas desde el piso la cara y el
 * cielo raso quedaban en negro. No agrega luces, así no hay que recompilar los materiales.
 */
export function LuzDeCine() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const luz = get().scene.getObjectByName(AMBIENTE);
    if (!(luz instanceof HemisphereLight)) return;
    const antes = { color: luz.groundColor.clone(), fuerza: luz.intensity };
    luz.groundColor.set('#a8927f');
    luz.intensity = antes.fuerza * 1.25;
    return () => {
      luz.groundColor.copy(antes.color);
      luz.intensity = antes.fuerza;
    };
  }, [get]);
  return null;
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
    // Con un golpe pesado bajan de tensión, sin parpadeo rápido.
    const baja = Math.min(1, leerSismo().fuerza) * (0.36 + 0.12 * Math.sin(t * 15 + x));
    const k = (falla ? 0.72 + 0.16 * Math.sin(t * 5.3) * Math.sin(t * 1.7) : 1) * (1 - baja);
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
