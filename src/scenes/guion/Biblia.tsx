/**
 * La Biblia de Mateo: libro gordo de tapa bordó con la cruz dorada, los rayos que le salen de atrás
 * y la aureola que se gana. El libro va entre las dos manos, con la tapa mirando adelante.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, CanvasTexture, Object3D, SRGBColorSpace } from 'three';
import type { Group, InstancedMesh } from 'three';
import { bloque, unir } from '../geometria';
import { rebote, useDeFrente, useDesdeQueAparece } from './aparicion';
import type { PropsModelo } from './modelo';
import { azar, GRAVEDAD } from './pedazos';

const [ANCHO, ALTO, GORDO] = [0.3, 0.42, 0.115];
const guia = new Object3D();

const tapas = () =>
  unir('biblia-tapas', () => [
    ...[1, -1].map((s) => ({
      g: bloque(ANCHO, ALTO, 0.016, 0.006),
      pos: [0, 0, (s * GORDO) / 2] as const,
    })),
    { g: bloque(0.02, ALTO, GORDO + 0.012, 0.008), pos: [-ANCHO / 2, 0, 0] },
  ]);
const dorados = () =>
  unir('biblia-dorados', () => [
    { g: bloque(0.034, 0.22, 0.012, 0.004), pos: [0, 0.01, GORDO / 2 + 0.01] },
    { g: bloque(0.13, 0.034, 0.012, 0.004), pos: [0, 0.055, GORDO / 2 + 0.01] },
    // Esquineros y nervios del lomo.
    ...[1, -1].flatMap((x) =>
      [1, -1].map((y) => ({
        g: bloque(0.05, 0.05, 0.01, 0.003),
        pos: [x * (ANCHO / 2 - 0.022), y * (ALTO / 2 - 0.022), GORDO / 2 + 0.007] as const,
      })),
    ),
    ...[-0.13, -0.045, 0.045, 0.13].map((y) => ({
      g: bloque(0.012, 0.012, GORDO * 0.94, 0.004),
      pos: [-ANCHO / 2 - 0.009, y, 0] as const,
    })),
  ]);

const DESTELLOS = 46;
const CHISPAS = (() => {
  const r = azar(33);
  return Array.from({ length: DESTELLOS }, () => {
    const a = r() * Math.PI * 2;
    const v = 0.012 + r() * 0.036;
    return {
      vx: Math.cos(a) * v,
      vz: Math.sin(a) * v,
      vy: 0.045 + r() * 0.06,
      tam: 0.5 + r() * 0.9,
      giro: r() * 0.4,
    };
  });
})();

/** Destellos dorados que saltan del golpe. */
function Destellos({ reloj }: { reloj?: (() => number) | undefined }) {
  const malla = useRef<InstancedMesh>(null);
  useFrame(() => {
    const m = malla.current;
    if (!m) return;
    const t = reloj?.() ?? 0;
    CHISPAS.forEach((c, i) => {
      const y = c.vy * t - (GRAVEDAD * 0.55 * t * t) / 2;
      const k = Math.max(0, 1 - t / 74);
      guia.position.set(c.vx * t, Math.max(-0.02, y), c.vz * t);
      guia.rotation.set(t * c.giro, t * c.giro * 0.7, 0);
      guia.scale.setScalar(c.tam * k);
      guia.updateMatrix();
      m.setMatrixAt(i, guia.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={malla} args={[undefined, undefined, DESTELLOS]} frustumCulled={false}>
      <octahedronGeometry args={[0.022]} />
      <meshBasicMaterial color="#ffd45e" />
    </instancedMesh>
  );
}

export function Biblia({ roto, reloj }: PropsModelo) {
  return (
    <>
      {roto && <Destellos reloj={reloj} />}
      {/* Después del golpe queda acostada, con la cruz para arriba. */}
      <group rotation={roto ? [-Math.PI / 2, 0, 0.35] : [0, 0, 0]}>
        <mesh geometry={tapas()} castShadow>
          <meshLambertMaterial color="#6d1a24" />
        </mesh>
        <mesh position-x={0.006}>
          <boxGeometry args={[ANCHO - 0.026, ALTO - 0.03, GORDO - 0.014]} />
          <meshLambertMaterial color="#e9dcb4" />
        </mesh>
        <mesh geometry={dorados()}>
          <meshLambertMaterial color="#e6b437" emissive="#6a4708" />
        </mesh>
        {/* El señalador. */}
        <mesh position={[0.04, -ALTO / 2 - 0.03, 0.02]}>
          <boxGeometry args={[0.022, 0.09, 0.004]} />
          <meshLambertMaterial color="#d8263a" />
        </mesh>
      </group>
    </>
  );
}

let rayos: CanvasTexture | null = null;
function texturaRayos(): CanvasTexture {
  if (rayos) return rayos;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.translate(128, 128);
    for (let i = 0; i < 14; i++) {
      const luz = g.createLinearGradient(0, 0, 0, -126);
      luz.addColorStop(0, 'rgba(255,226,140,.85)');
      luz.addColorStop(1, 'rgba(255,205,90,0)');
      g.fillStyle = luz;
      g.beginPath();
      g.moveTo(-5, 0);
      g.lineTo(5, 0);
      const ancho = i % 2 ? 9 : 16;
      g.lineTo(ancho, i % 2 ? -92 : -126);
      g.lineTo(-ancho, i % 2 ? -92 : -126);
      g.fill();
      g.rotate((Math.PI * 2) / 14);
    }
    const centro = g.createRadialGradient(0, 0, 0, 0, 0, 74);
    centro.addColorStop(0, 'rgba(255,240,190,.9)');
    centro.addColorStop(1, 'rgba(255,220,130,0)');
    g.fillStyle = centro;
    g.fillRect(-128, -128, 256, 256);
  }
  rayos = new CanvasTexture(c);
  rayos.colorSpace = SRGBColorSpace;
  return rayos;
}

/** Rayos de luz divina que giran despacito; van atrás del libro. */
export function Resplandor() {
  const todo = useRef<Group>(null);
  const gira = useRef<Group>(null);
  const desde = useDesdeQueAparece();
  const deFrente = useDeFrente();
  useFrame(({ clock, camera }) => {
    const t = desde(todo.current, clock.elapsedTime);
    if (t === null || !todo.current || !gira.current) return;
    deFrente(todo.current, camera);
    gira.current.rotation.z = t * 0.35;
    gira.current.scale.setScalar(rebote(t * 0.35) * (1 + Math.sin(t * 5) * 0.03));
  });
  return (
    <group ref={todo}>
      <group ref={gira}>
        <mesh>
          <planeGeometry args={[2.1, 2.1]} />
          <meshBasicMaterial
            map={texturaRayos()}
            transparent
            opacity={0.8}
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Aureola que flota arriba de la cabeza. */
export function Aureola() {
  const aro = useRef<Group>(null);
  const desde = useDesdeQueAparece();
  useFrame(({ clock }) => {
    const t = desde(aro.current, clock.elapsedTime);
    if (t === null || !aro.current) return;
    aro.current.position.y = Math.sin(t * 2.6) * 0.012;
    aro.current.rotation.set(0.16 + Math.sin(t * 1.7) * 0.05, 0, 0.08);
    aro.current.scale.setScalar(rebote(t));
  });
  return (
    <group ref={aro}>
      <mesh rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.15, 0.017, 10, 36]} />
        <meshBasicMaterial color="#ffe27a" />
      </mesh>
    </group>
  );
}
