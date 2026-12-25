/**
 * Llamas de bloques que envuelven a un personaje (van de `montura`, desde los pies) y la humareda que
 * larga después. Las llamas son lisas, sin luces nuevas ni transparencias: no le cuestan nada a la
 * placa y se leen igual de día que de noche.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  ConeGeometry,
  Object3D,
  SphereGeometry,
} from 'three';
import type { Group, InstancedMesh, MeshBasicMaterial } from 'three';
import { unir } from '../geometria';
import { useDeFrente, useDesdeQueAparece } from './aparicion';
import { Humo } from './humo';
import { azar } from './pedazos';

const LLAMAS = 115;
const TONOS = ['#fff2b0', '#ffc933', '#ff8a1c', '#f2480f', '#a81c0a'].map((c) => new Color(c));
const guia = new Object3D();
const color = new Color();

/** Una lengua: gota con la punta para arriba. */
const lengua = () =>
  unir('lengua', () => [
    { g: new SphereGeometry(0.5, 8, 6), pos: [0, 0, 0] },
    { g: new ConeGeometry(0.47, 1.25, 8), pos: [0, 0.72, 0] },
  ]);

let halo: CanvasTexture | null = null;
function resplandor(): CanvasTexture {
  if (halo) return halo;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,170,60,.9)');
    r.addColorStop(0.45, 'rgba(255,110,25,.35)');
    r.addColorStop(1, 'rgba(255,80,10,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  }
  halo = new CanvasTexture(c);
  return halo;
}

export function Fuego() {
  const todo = useRef<Group>(null);
  const malla = useRef<InstancedMesh>(null);
  const brillo = useRef<Group>(null);
  const opaco = useRef<MeshBasicMaterial>(null);
  const desde = useDesdeQueAparece();
  const deFrente = useDeFrente();
  const datos = useMemo(() => {
    const r = azar(451);
    return Array.from({ length: LLAMAS }, (_, i) => ({
      a: r() * Math.PI * 2,
      lejos: 0.12 + r() * 0.24,
      // Más tupido abajo, donde arranca.
      y: (i / LLAMAS) ** 1.25 * 1.62,
      fase: r(),
      vel: 1.5 + r() * 1.3,
      tam: 0.11 + r() * 0.12,
    }));
  }, []);
  useFrame(({ clock, camera }) => {
    const t = desde(todo.current, clock.elapsedTime);
    const m = malla.current;
    if (t === null || !m) return;
    // Prende de abajo hacia arriba en un instante.
    const prende = Math.min(1, t * 3.4);
    datos.forEach((d, i) => {
      const k = (t * d.vel + d.fase) % 1;
      const vive = d.y < prende * 1.9 ? 1 : 0;
      const abre = 1 + Math.sin(t * 11 + d.a * 3) * 0.12;
      guia.position.set(
        Math.cos(d.a) * d.lejos * abre * (1 - k * 0.45),
        d.y + k * 0.62,
        Math.sin(d.a) * d.lejos * abre * (1 - k * 0.45),
      );
      guia.rotation.set(Math.sin(t * 9 + d.a) * 0.22, 0, Math.cos(t * 8 + d.a) * 0.22);
      const s = d.tam * vive * Math.min(1, k * 6) * (1 - k * 0.8);
      guia.scale.set(s, s * 1.7, s);
      guia.updateMatrix();
      m.setMatrixAt(i, guia.matrix);
      const tono = Math.min(3.99, k * 3.2 + (d.lejos - 0.1) * 5);
      const j = Math.floor(tono);
      m.setColorAt(i, color.copy(TONOS[j]!).lerp(TONOS[j + 1]!, tono - j));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (brillo.current) deFrente(brillo.current, camera);
    if (opaco.current) opaco.current.opacity = prende * (0.5 + Math.sin(t * 17) * 0.06);
  });
  return (
    <group ref={todo}>
      <instancedMesh ref={malla} args={[lengua(), undefined, LLAMAS]} frustumCulled={false}>
        <meshBasicMaterial />
      </instancedMesh>
      <group ref={brillo} position-y={1}>
        <mesh>
          <planeGeometry args={[3.4, 3.8]} />
          <meshBasicMaterial
            ref={opaco}
            map={resplandor()}
            transparent
            opacity={0}
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
      </group>
    </group>
  );
}

export function Humareda() {
  return (
    <Humo
      cuantas={16}
      color="#4a4644"
      opacidad={0.5}
      vida={1.9}
      tam={[0.05, 0.24]}
      sube={0.75}
      abre={0.3}
      semilla={12}
    />
  );
}
