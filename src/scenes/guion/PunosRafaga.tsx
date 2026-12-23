/**
 * Ráfaga de puños: brazos fantasma que entran y salen tan rápido que parecen veinte. Mira hacia +z
 * y el origen queda a la altura del pecho del que pega.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Object3D, Vector3 } from 'three';
import type { InstancedMesh } from 'three';
import { bloque, tramo, unir } from '../geometria';
import type { PropsModelo } from './modelo';
import { azar } from './pedazos';

const BRAZOS = 24;
const ALCANCE = 0.72;
const guia = new Object3D();
const punta = new Vector3();
const base = new Vector3();

const DATOS = (() => {
  const r = azar(37);
  return Array.from({ length: BRAZOS }, (_, i) => ({
    lado: i % 2 ? 1 : -1,
    alto: (r() - 0.5) * 0.12,
    x: (r() - 0.5) * 0.4,
    y: -0.4 + r() * 0.72,
    fase: i / BRAZOS + r() * 0.05,
  }));
})();

/** El puño en el origen y el antebrazo hacia atrás (-z). */
const puno = () =>
  unir('puno-rafaga', () => [
    { g: bloque(0.09, 0.1, 0.1, 0.024), pos: [0, 0, 0] },
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => ({
      g: bloque(0.021, 0.05, 0.03, 0.01),
      pos: [i * 0.021, 0.012, 0.05] as const,
    })),
  ]);
const manga = () =>
  unir('manga-rafaga', () => [
    { g: tramo(0.042, 0.05, 0.3), pos: [0, 0, -0.22], rot: [Math.PI / 2, 0, 0] },
  ]);

export function PunosRafaga({ colores }: PropsModelo) {
  const punos = useRef<InstancedMesh>(null);
  const mangas = useRef<InstancedMesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    DATOS.forEach((d, i) => {
      // Entra de golpe, vuelve un poco más lento.
      const f = (t * 5.2 + d.fase) % 1;
      const k =
        f < 0.38 ? Math.sin((f / 0.38) * (Math.PI / 2)) : Math.cos(((f - 0.38) / 0.62) * 1.57);
      base.set(d.lado * 0.2, d.alto, 0.05);
      punta.set(d.x, d.y, ALCANCE);
      guia.position.lerpVectors(base, punta, k);
      guia.lookAt(punta.multiplyScalar(1.6));
      guia.scale.setScalar(0.55 + 0.45 * k);
      guia.updateMatrix();
      punos.current?.setMatrixAt(i, guia.matrix);
      mangas.current?.setMatrixAt(i, guia.matrix);
    });
    for (const m of [punos.current, mangas.current]) if (m) m.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={punos} args={[puno(), undefined, BRAZOS]} frustumCulled={false}>
        <meshLambertMaterial color={colores?.piel ?? '#d9a27c'} transparent opacity={0.72} />
      </instancedMesh>
      <instancedMesh ref={mangas} args={[manga(), undefined, BRAZOS]} frustumCulled={false}>
        <meshLambertMaterial
          color={colores?.primario ?? '#6b4b3a'}
          transparent
          opacity={0.4}
          depthWrite={false}
        />
      </instancedMesh>
    </>
  );
}
