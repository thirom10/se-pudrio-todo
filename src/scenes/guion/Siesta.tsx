/**
 * La siesta de Mateo: la cama que cae del cielo (con mesita, velador y el mate cocido humeando), la
 * manta y las zetas. La cabecera queda para atrás de donde mira `yo` y el origen es el piso.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CylinderGeometry, Object3D, SphereGeometry } from 'three';
import type { Group, InstancedMesh } from 'three';
import { bloque, unir } from '../geometria';
import { useDeFrente, useDesdeQueAparece } from './aparicion';

const guia = new Object3D();
const [ANCHO, LARGO] = [1.12, 2.12];
/** Altura del colchón: ahí se acuesta. */
export const COLCHON = 0.52;

const madera = () =>
  unir('cama-madera', () => [
    { g: bloque(ANCHO + 0.08, 0.95, 0.07, 0.03), pos: [0, 0.52, -LARGO / 2 - 0.02] },
    { g: bloque(ANCHO + 0.14, 0.09, 0.1, 0.035), pos: [0, 1.0, -LARGO / 2 - 0.02] },
    { g: bloque(ANCHO + 0.08, 0.46, 0.06, 0.025), pos: [0, 0.31, LARGO / 2 + 0.02] },
    ...[1, -1].map((s) => ({
      g: bloque(0.05, 0.17, LARGO, 0.015),
      pos: [s * (ANCHO / 2 + 0.01), 0.28, 0] as const,
    })),
    ...[1, -1].flatMap((x) =>
      [1, -1].map((z) => ({
        g: new CylinderGeometry(0.035, 0.026, 0.22, 10),
        pos: [x * (ANCHO / 2 - 0.02), 0.11, z * (LARGO / 2 - 0.02)] as const,
      })),
    ),
    // La mesita de luz, del lado de la pared.
    { g: bloque(0.42, 0.05, 0.4, 0.015), pos: [0.9, 0.56, -0.78] },
    { g: bloque(0.36, 0.2, 0.34, 0.012), pos: [0.9, 0.44, -0.78] },
    ...[1, -1].flatMap((x) =>
      [1, -1].map((z) => ({
        g: bloque(0.035, 0.36, 0.035, 0.008),
        pos: [0.9 + x * 0.15, 0.18, -0.78 + z * 0.14] as const,
      })),
    ),
  ]);
const blancos = () =>
  unir('cama-blancos', () => [
    { g: bloque(ANCHO, 0.2, LARGO - 0.04, 0.07), pos: [0, COLCHON - 0.1, 0] },
    {
      g: bloque(0.74, 0.15, 0.42, 0.07),
      pos: [0, COLCHON + 0.055, -LARGO / 2 + 0.27],
      rot: [0.16, 0, 0],
    },
    // La taza.
    { g: new CylinderGeometry(0.045, 0.038, 0.095, 16), pos: [0.98, 0.632, -0.68] },
  ]);

export function Cama() {
  const vapor = useRef<InstancedMesh>(null);
  useFrame(({ clock }) => {
    const m = vapor.current;
    if (!m) return;
    for (let i = 0; i < 4; i++) {
      const k = (clock.elapsedTime * 0.35 + i / 4) % 1;
      guia.position.set(0.98 + Math.sin(k * 5 + i) * 0.018, 0.7 + k * 0.24, -0.68);
      guia.rotation.set(0, 0, 0);
      guia.scale.setScalar(Math.sin(Math.PI * k) * (0.6 + k * 0.7));
      guia.updateMatrix();
      m.setMatrixAt(i, guia.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <mesh geometry={madera()} castShadow receiveShadow>
        <meshLambertMaterial color="#7a4a2a" />
      </mesh>
      <mesh geometry={blancos()} castShadow receiveShadow>
        <meshLambertMaterial color="#e9e6df" />
      </mesh>
      {/* Mate cocido hasta el borde. */}
      <mesh position={[0.98, 0.676, -0.68]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.039, 16]} />
        <meshLambertMaterial color="#6b5a1c" />
      </mesh>
      <instancedMesh ref={vapor} args={[undefined, undefined, 4]} frustumCulled={false}>
        <sphereGeometry args={[0.026, 8, 6]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.22} depthWrite={false} />
      </instancedMesh>
      {/* El velador prendido. */}
      <mesh position={[0.82, 0.67, -0.86]}>
        <cylinderGeometry args={[0.012, 0.05, 0.17, 12]} />
        <meshLambertMaterial color="#c9ccd1" />
      </mesh>
      <mesh position={[0.82, 0.82, -0.86]}>
        <cylinderGeometry args={[0.065, 0.11, 0.15, 18]} />
        <meshLambertMaterial color="#ffd68a" emissive="#c98a2e" />
      </mesh>
    </group>
  );
}

/** La manta, con el bulto del que está abajo respirando. Mismo origen que la cama. */
export function Manta() {
  const bulto = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (bulto.current) bulto.current.scale.y = 1 + Math.sin(clock.elapsedTime * 1.9) * 0.055;
  });
  const colcha = unir('manta', () => [
    { g: bloque(ANCHO + 0.1, 0.07, 1.42, 0.03), pos: [0, COLCHON + 0.02, 0.34] },
    ...[1, -1].map((s) => ({
      g: bloque(0.045, 0.3, 1.42, 0.02),
      pos: [s * (ANCHO / 2 + 0.045), COLCHON - 0.12, 0.34] as const,
      rot: [0, 0, s * 0.05] as const,
    })),
    // Los pies, que asoman abajo de la tela.
    ...[1, -1].map((s) => ({
      g: new SphereGeometry(0.15, 16, 12),
      pos: [s * 0.12, COLCHON + 0.22, 0.92] as const,
    })),
  ]);
  const cuerpo = unir('manta-cuerpo', () => [
    { g: bloque(0.62, 0.46, 0.98, 0.16), pos: [0, 0.05, 0.2] },
    { g: bloque(0.52, 0.4, 0.72, 0.15), pos: [0, 0.03, 0.62] },
  ]);
  return (
    <group>
      <mesh geometry={colcha} castShadow receiveShadow>
        <meshLambertMaterial color="#3d5a9e" />
      </mesh>
      <group ref={bulto} position-y={COLCHON + 0.08}>
        <mesh geometry={cuerpo} castShadow receiveShadow>
          <meshLambertMaterial color="#3d5a9e" />
        </mesh>
      </group>
      {/* La sábana doblada arriba y dos franjas. */}
      <mesh
        geometry={bloque(ANCHO + 0.11, 0.08, 0.17, 0.03)}
        position={[0, COLCHON + 0.035, -0.36]}
      >
        <meshLambertMaterial color="#e9e6df" />
      </mesh>
      {[0.78, 0.94].map((z) => (
        <mesh key={z} position={[0, COLCHON + 0.025, z]}>
          <boxGeometry args={[ANCHO + 0.108, 0.072, 0.05]} />
          <meshLambertMaterial color="#e6b437" />
        </mesh>
      ))}
    </group>
  );
}

const ZETAS = 5;
const zeta = () =>
  unir('zeta', () => [
    { g: bloque(0.8, 0.18, 0.16, 0.05), pos: [0, 0.4, 0] },
    { g: bloque(0.8, 0.18, 0.16, 0.05), pos: [0, -0.4, 0] },
    { g: bloque(1.0, 0.18, 0.15, 0.05), pos: [0, 0, 0], rot: [0, 0, 0.84] },
  ]);

/** Zzz: salen de la cabeza, crecen, se hamacan y se van. */
export function Zetas() {
  const todo = useRef<Group>(null);
  const malla = useRef<InstancedMesh>(null);
  const desde = useDesdeQueAparece();
  const deFrente = useDeFrente();
  useFrame(({ clock, camera }) => {
    const t = desde(todo.current, clock.elapsedTime);
    const m = malla.current;
    if (t === null || !todo.current || !m) return;
    deFrente(todo.current, camera);
    for (let i = 0; i < ZETAS; i++) {
      const f = t * 0.3 - i / ZETAS;
      const k = f < 0 ? 0 : f % 1;
      guia.position.set(0.06 + k * 0.34 + Math.sin(k * 9) * 0.045, k * 0.85, 0);
      guia.rotation.set(0, 0, -0.14 + Math.sin(k * 7) * 0.16);
      guia.scale.setScalar(
        f < 0 ? 0 : (0.06 + k * 0.13) * Math.min(1, k * 9) * Math.min(1, (1 - k) * 5),
      );
      guia.updateMatrix();
      m.setMatrixAt(i, guia.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={todo}>
      <instancedMesh ref={malla} args={[zeta(), undefined, ZETAS]} frustumCulled={false}>
        <meshLambertMaterial color="#dfe9ff" emissive="#5a6da0" />
      </instancedMesh>
    </group>
  );
}
