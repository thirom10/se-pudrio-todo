/**
 * Corazón de enamorado: aparece de golpe con un rebote, late y larga corazoncitos. Siempre mira a la
 * cámara. El origen es la punta de abajo.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ExtrudeGeometry, Object3D, Quaternion, Shape } from 'three';
import type { Group, InstancedMesh } from 'three';
import { unaVez } from '../geometria';
import { azar } from './pedazos';

const CHICOS = 9;
const guia = new Object3D();

/** Corazón macizo de 1 m de alto, con la punta en el origen y mirando a +z. */
const corazon = () =>
  unaVez('corazon', () => {
    const f = new Shape();
    f.moveTo(0, 0);
    f.bezierCurveTo(-0.18, 0.2, -0.56, 0.4, -0.56, 0.7);
    f.bezierCurveTo(-0.56, 0.94, -0.38, 1.0, -0.27, 1.0);
    f.bezierCurveTo(-0.12, 1.0, -0.03, 0.9, 0, 0.8);
    f.bezierCurveTo(0.03, 0.9, 0.12, 1.0, 0.27, 1.0);
    f.bezierCurveTo(0.38, 1.0, 0.56, 0.94, 0.56, 0.7);
    f.bezierCurveTo(0.56, 0.4, 0.18, 0.2, 0, 0);
    const g = new ExtrudeGeometry(f, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.08,
      bevelSegments: 5,
      curveSegments: 18,
    });
    return g.translate(0, 0.08, -0.08);
  });

const DATOS = (() => {
  const r = azar(5);
  return Array.from({ length: CHICOS }, (_, i) => ({
    x: (r() - 0.5) * 0.62,
    fase: i / CHICOS + r() * 0.06,
    tam: 0.03 + r() * 0.035,
    vaiven: r() * 6,
  }));
})();

export function Corazon() {
  const todo = useRef<Group>(null);
  const grande = useRef<Group>(null);
  const chicos = useRef<InstancedMesh>(null);
  const desde = useRef<number | null>(null);
  const giro = useMemo(() => new Quaternion(), []);
  useFrame(({ clock, camera }) => {
    const g = todo.current;
    if (!g) return;
    // Mientras está oculto no corre: arranca al aparecer.
    let visible = true;
    g.traverseAncestors((p) => {
      visible &&= p.visible;
    });
    if (!visible) {
      desde.current = null;
      return;
    }
    desde.current ??= clock.elapsedTime;
    const t = clock.elapsedTime - desde.current;
    g.parent?.getWorldQuaternion(giro);
    g.quaternion.copy(giro.invert()).multiply(camera.quaternion);
    if (grande.current) {
      const sale = t < 0.09 ? t / 0.09 : 1 + Math.exp(-(t - 0.09) * 7) * Math.sin(t * 22) * 0.38;
      // Dos golpecitos, como un latido.
      const f = (t * 1.35) % 1;
      const late =
        Math.exp(-(((f - 0.1) / 0.06) ** 2)) + 0.6 * Math.exp(-(((f - 0.3) / 0.06) ** 2));
      grande.current.scale.setScalar(0.25 * Math.max(0.001, sale) * (1 + late * 0.13));
      grande.current.rotation.set(0, Math.sin(t * 2.4) * 0.3, Math.sin(t * 1.9) * 0.07);
    }
    const m = chicos.current;
    if (!m) return;
    DATOS.forEach((d, i) => {
      const f = t * 0.55 - d.fase;
      const k = f < 0 ? 0 : f % 1;
      guia.position.set(d.x + Math.sin(k * 5 + d.vaiven) * 0.05, 0.02 + k * 0.62, -0.03);
      guia.rotation.set(0, 0, Math.sin(k * 6 + d.vaiven) * 0.3);
      guia.scale.setScalar(f < 0 ? 0 : d.tam * Math.sin(Math.PI * Math.min(1, k * 1.02)));
      guia.updateMatrix();
      m.setMatrixAt(i, guia.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={todo}>
      <group ref={grande}>
        <mesh geometry={corazon()} castShadow>
          <meshLambertMaterial color="#ff2f55" emissive="#7a0a22" />
        </mesh>
      </group>
      <instancedMesh ref={chicos} args={[corazon(), undefined, CHICOS]} frustumCulled={false}>
        <meshLambertMaterial color="#ff6f91" emissive="#8a1f3c" />
      </instancedMesh>
    </group>
  );
}
