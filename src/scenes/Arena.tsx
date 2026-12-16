import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';

/** Escena 3D vacía: piso y luz. El pasillo de pelea va de X = -5 a X = 5. */
export function Arena() {
  return (
    <Canvas camera={{ position: [0, 2, 8], fov: 45 }}>
      <color attach="background" args={['#14121a']} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 6, 4]} intensity={1.2} />
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[10, 4]} />
        <meshStandardMaterial color="#3a3446" />
      </mesh>
      <OrbitControls enablePan={false} />
    </Canvas>
  );
}
