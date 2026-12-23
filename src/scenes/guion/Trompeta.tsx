/** La trompeta (entre las dos manos, con el pabellón adelante), las notas que larga y la luz del cielo. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BackSide,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  LatheGeometry,
  Object3D,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from 'three';
import type { Group, InstancedMesh, MeshBasicMaterial } from 'three';
import { bloque, unir } from '../geometria';
import { useDeFrente, useDesdeQueAparece } from './aparicion';

const guia = new Object3D();

const bronce = () =>
  unir('trompeta', () => [
    // Boquilla, caño de entrada y el que sale al pabellón.
    {
      g: new CylinderGeometry(0.018, 0.008, 0.045, 14),
      pos: [0, 0.03, -0.22],
      rot: [-Math.PI / 2, 0, 0],
    },
    {
      g: new CylinderGeometry(0.0085, 0.0085, 0.36, 10),
      pos: [0, 0.03, -0.03],
      rot: [Math.PI / 2, 0, 0],
    },
    {
      g: new CylinderGeometry(0.0095, 0.0095, 0.3, 10),
      pos: [0, -0.045, 0.02],
      rot: [Math.PI / 2, 0, 0],
    },
    ...[
      [0.15, 0],
      [-0.13, Math.PI],
    ].map(([z, giro]) => ({
      g: new TorusGeometry(0.0375, 0.009, 8, 16, Math.PI),
      pos: [0, -0.0075, z!] as const,
      rot: [0, -Math.PI / 2 + giro!, -Math.PI / 2] as const,
    })),
    {
      g: new LatheGeometry(
        [
          [0.01, 0],
          [0.013, 0.08],
          [0.022, 0.13],
          [0.04, 0.165],
          [0.072, 0.185],
          [0.066, 0.183],
          [0.03, 0.15],
          [0.008, 0.08],
        ].map(([x, y]) => new Vector2(x, y)),
        24,
      ),
      pos: [0, 0.03, 0.12],
      rot: [Math.PI / 2, 0, 0],
    },
    ...[-0.034, 0, 0.034].flatMap((z) => [
      { g: new CylinderGeometry(0.0145, 0.0145, 0.11, 12), pos: [0, -0.005, z] as const },
      { g: new CylinderGeometry(0.005, 0.005, 0.03, 8), pos: [0, 0.062, z] as const },
      { g: new CylinderGeometry(0.012, 0.012, 0.006, 12), pos: [0, 0.078, z] as const },
    ]),
  ]);

export function Trompeta() {
  return (
    <mesh geometry={bronce()} castShadow>
      <meshLambertMaterial color="#e9b038" emissive="#5c3c06" side={DoubleSide} />
    </mesh>
  );
}

const NOTAS = 7;
/** Corchea de bloques. */
const corchea = () =>
  unir('corchea', () => [
    { g: new SphereGeometry(0.16, 12, 9), pos: [-0.1, -0.36, 0] },
    { g: bloque(0.07, 0.8, 0.07, 0.02), pos: [0.03, 0.02, 0] },
    { g: bloque(0.3, 0.1, 0.07, 0.03), pos: [0.15, 0.33, 0], rot: [0, 0, -0.6] },
  ]);

/** Notas musicales que salen y se van para arriba bailando. */
export function Notas() {
  const todo = useRef<Group>(null);
  const malla = useRef<InstancedMesh>(null);
  const desde = useDesdeQueAparece();
  const deFrente = useDeFrente();
  useFrame(({ clock, camera }) => {
    const t = desde(todo.current, clock.elapsedTime);
    const m = malla.current;
    if (t === null || !todo.current || !m) return;
    deFrente(todo.current, camera);
    for (let i = 0; i < NOTAS; i++) {
      const f = t * 0.42 - i / NOTAS;
      const k = f < 0 ? 0 : f % 1;
      const lado = i % 2 ? 1 : -1;
      guia.position.set(
        lado * k * (0.25 + (i % 3) * 0.14) + Math.sin(k * 8 + i) * 0.05,
        k * 0.95,
        0,
      );
      guia.rotation.set(0, 0, Math.sin(k * 9 + i) * 0.35);
      guia.scale.setScalar(
        f < 0 ? 0 : (0.14 + (i % 3) * 0.03) * Math.min(1, k * 8) * Math.min(1, (1 - k) * 4),
      );
      guia.updateMatrix();
      m.setMatrixAt(i, guia.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={todo}>
      <instancedMesh ref={malla} args={[corchea(), undefined, NOTAS]} frustumCulled={false}>
        <meshLambertMaterial color="#ffd76a" emissive="#8a5f12" />
      </instancedMesh>
    </group>
  );
}

let degrade: CanvasTexture | null = null;
function haz(): CanvasTexture {
  if (degrade) return degrade;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const luz = g.createLinearGradient(0, 0, 0, 128);
    luz.addColorStop(0, 'rgba(255,240,205,.95)');
    luz.addColorStop(1, 'rgba(255,226,170,.12)');
    g.fillStyle = luz;
    g.fillRect(0, 0, 4, 128);
  }
  degrade = new CanvasTexture(c);
  return degrade;
}

const [TECHO, RADIO] = [3.7, 0.82];
/** Haz de luz que baja del cielo: entra de a poco, con el charco de luz en el piso. */
export function LuzDelCielo() {
  const todo = useRef<Group>(null);
  const cono = useRef<MeshBasicMaterial>(null);
  const piso = useRef<MeshBasicMaterial>(null);
  const desde = useDesdeQueAparece();
  useFrame(({ clock }) => {
    const t = desde(todo.current, clock.elapsedTime);
    if (t === null) return;
    const k = Math.min(1, t / 0.7) * (1 + Math.sin(t * 2.1) * 0.06);
    if (cono.current) cono.current.opacity = 0.34 * k;
    if (piso.current) piso.current.opacity = 0.34 * k;
  });
  return (
    <group ref={todo}>
      <mesh position-y={TECHO / 2}>
        <cylinderGeometry args={[0.1, RADIO, TECHO, 28, 1, true]} />
        <meshBasicMaterial
          ref={cono}
          map={haz()}
          transparent
          opacity={0}
          depthWrite={false}
          side={BackSide}
          blending={AdditiveBlending}
        />
      </mesh>
      <mesh position-y={0.025} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[RADIO, 32]} />
        <meshBasicMaterial
          ref={piso}
          color="#ffe7b0"
          transparent
          opacity={0}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
