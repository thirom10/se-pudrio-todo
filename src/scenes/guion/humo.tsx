/**
 * Bocanadas: nubecitas de humo, siempre de frente a la cámara, que salen, crecen y se apagan. Con esto se arma el humo de las gomas, el
 * del cigarrillo, la pitada y la humareda del que quedó chamuscado.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, Object3D, Quaternion, Vector3 } from 'three';
import type { Group, InstancedMesh } from 'three';
import { useDesdeQueAparece } from './aparicion';
import { azar } from './pedazos';

const guia = new Object3D();
const giro = new Quaternion();
const mundo = new Quaternion();
const EJE_Z = new Vector3(0, 0, 1);

let nube: CanvasTexture | null = null;
/** Una nubecita: varios círculos esfumados encimados. */
function esfumado(): CanvasTexture {
  if (nube) return nube;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const r = azar(77);
    for (let i = 0; i < 13; i++) {
      const a = r() * Math.PI * 2;
      const lejos = i ? 12 + r() * 20 : 0;
      const [x, y, t] = [64 + Math.cos(a) * lejos, 64 + Math.sin(a) * lejos, 22 + r() * 10];
      const s = g.createRadialGradient(x, y - 4, t * 0.1, x, y, t);
      s.addColorStop(0, 'rgba(255,255,255,.62)');
      s.addColorStop(0.55, 'rgba(236,236,236,.32)');
      s.addColorStop(1, 'rgba(215,215,215,0)');
      g.fillStyle = s;
      g.fillRect(0, 0, 128, 128);
    }
  }
  nube = new CanvasTexture(c);
  return nube;
}

interface Props {
  cuantas: number;
  color: string;
  opacidad: number;
  /** Segundos que vive cada bocanada. */
  vida: number;
  /** Radio al salir y al apagarse. */
  tam: readonly [number, number];
  /** Velocidad (m/s) hacia adelante (+z) y hacia arriba. */
  adelante?: number;
  sube: number;
  /** Cuánto se abre, en metros. */
  abre: number;
  /** Salen todas de una vez en estos segundos; sin esto, sin parar. */
  rafaga?: number;
  /** Sube derecho aunque lo que lo tiene esté girado (la boca, la mano). */
  derecho?: boolean;
  semilla?: number;
}

export function Humo({
  cuantas,
  color,
  opacidad,
  vida,
  tam,
  adelante = 0,
  sube,
  abre,
  rafaga,
  derecho = false,
  semilla = 5,
}: Props) {
  const todo = useRef<Group>(null);
  const malla = useRef<InstancedMesh>(null);
  const desde = useDesdeQueAparece(rafaga !== undefined);
  const datos = useMemo(() => {
    const r = azar(semilla);
    return Array.from({ length: cuantas }, (_, i) => ({
      fase: (i + r() * 0.6) / cuantas,
      a: r() * Math.PI * 2,
      lejos: 0.35 + r() * 0.65,
      tam: 0.7 + r() * 0.6,
    }));
  }, [cuantas, semilla]);
  useFrame(({ clock, camera }) => {
    const t = desde(todo.current, clock.elapsedTime);
    const m = malla.current;
    if (t === null || !m || !todo.current) return;
    if (derecho) {
      todo.current.parent?.getWorldQuaternion(giro);
      todo.current.quaternion.copy(giro.invert());
    }
    // De frente a la cámara, sin importar cómo esté girado el grupo.
    todo.current.getWorldQuaternion(mundo);
    mundo.invert().multiply(camera.quaternion);
    datos.forEach((d, i) => {
      const s = rafaga === undefined ? t / vida - d.fase : (t - d.fase * rafaga) / vida;
      const k = rafaga === undefined && s > 0 ? s % 1 : s;
      const vive = k > 0 && k < 1;
      // Sale rápido y se va frenando.
      const lejos = 1 - (1 - k) ** 2;
      guia.position.set(
        Math.cos(d.a) * abre * d.lejos * lejos,
        sube * vida * k * (0.6 + d.lejos * 0.5) + Math.sin(d.a) * abre * 0.35 * lejos,
        adelante * vida * lejos * (0.6 + d.lejos * 0.5) + Math.sin(d.a * 2) * abre * 0.6 * lejos,
      );
      // Al final se achica en vez de volverse transparente: así alcanza con un solo material.
      const crece = tam[0] + (tam[1] - tam[0]) * Math.sqrt(Math.max(0, k));
      guia.scale.setScalar(
        vive ? crece * d.tam * Math.min(1, k * 10) * Math.min(1, (1 - k) * 2.2) : 0,
      );
      guia.quaternion.copy(mundo).multiply(giro.setFromAxisAngle(EJE_Z, d.a + k * 0.8));
      guia.updateMatrix();
      m.setMatrixAt(i, guia.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={todo}>
      <instancedMesh ref={malla} args={[undefined, undefined, cuantas]} frustumCulled={false}>
        <planeGeometry args={[2.6, 2.6]} />
        <meshBasicMaterial
          map={esfumado()}
          color={color}
          transparent
          opacity={opacidad}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
