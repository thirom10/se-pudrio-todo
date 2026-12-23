/**
 * Onda expansiva de un golpe pesado (`ImpactoGuion.onda`): dos anillos que barren el piso, la pared
 * de polvo que empujan y el polvillo que se desprende del techo. La deformación de la imagen la
 * hace `Posproceso` y el temblor de la oficina, `Sacudido`.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, CanvasTexture, Object3D } from 'three';
import type { Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial } from 'three';
import { DURACION_ONDA, leerSismo } from '../sismo';
import { azar } from './pedazos';

const NUBES = 54;
const POLVILLO = 110;
const TECHO = 3.72;
const guia = new Object3D();

let frente: CanvasTexture | null = null;
/** Anillo con el borde de afuera filoso y la cola difusa hacia adentro. */
function anillo(): CanvasTexture {
  if (frente) return frente;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  if (g) {
    const r = g.createRadialGradient(256, 256, 110, 256, 256, 254);
    r.addColorStop(0, 'rgba(255,255,255,0)');
    r.addColorStop(0.62, 'rgba(255,255,255,.12)');
    r.addColorStop(0.9, 'rgba(255,255,255,.55)');
    r.addColorStop(0.955, 'rgba(255,255,255,1)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 512, 512);
  }
  frente = new CanvasTexture(c);
  return frente;
}

const DATOS = (() => {
  const r = azar(91);
  return {
    nubes: Array.from({ length: NUBES }, (_, i) => ({
      a: ((i + r() * 0.8) / NUBES) * Math.PI * 2,
      lejos: 0.86 + r() * 0.16,
      tam: 0.6 + r() * 0.8,
      sube: 0.3 + r(),
    })),
    polvillo: Array.from({ length: POLVILLO }, () => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 4.2;
      return {
        x: Math.cos(a) * d,
        z: Math.sin(a) * d,
        sale: d * 3 + r() * 14,
        cae: 0.018 + r() * 0.03,
        tam: 0.006 + r() * 0.014,
        gira: r() * 6,
      };
    }),
  };
})();

export function Onda() {
  const anillos = useRef<Group>(null);
  const nubes = useRef<InstancedMesh>(null);
  const polvillo = useRef<InstancedMesh>(null);
  const textura = useMemo(() => anillo(), []);

  useFrame(() => {
    const s = leerSismo();
    const hay = s.onda > 0;
    for (const m of [anillos.current, nubes.current, polvillo.current]) if (m) m.visible = hay;
    if (!hay) return;
    const p = s.hace / DURACION_ONDA;
    const [x, , z] = s.centro;
    anillos.current?.children.forEach((o, i) => {
      const m = o as Mesh;
      const atraso = i * 6;
      const q = (s.hace - atraso) / (DURACION_ONDA * (i ? 0.8 : 1));
      m.visible = q > 0 && q < 1;
      if (!m.visible) return;
      const radio = Math.max(0.05, s.radio - atraso * 0.17) * (i ? 0.8 : 1);
      m.position.set(x, 0.035 + i * 0.012, z);
      m.scale.setScalar(radio * 2);
      (m.material as MeshBasicMaterial).opacity =
        Math.min(1, 0.6 * s.onda) * (1 - q) ** 1.4 * (i ? 0.6 : 1);
    });
    const n = nubes.current;
    if (n) {
      n.visible = p < 1.25;
      const k = Math.min(1, p / 1.25);
      DATOS.nubes.forEach((d, i) => {
        guia.position.set(
          x + Math.cos(d.a) * s.radio * d.lejos,
          0.06 + d.sube * 0.3 * k * s.onda,
          z + Math.sin(d.a) * s.radio * d.lejos,
        );
        guia.rotation.set(0, 0, 0);
        const tam = d.tam * (0.07 + 0.34 * Math.sqrt(k)) * (0.6 + 0.4 * s.onda) * (1 - k * k);
        guia.scale.set(tam, tam * 0.72, tam);
        guia.updateMatrix();
        n.setMatrixAt(i, guia.matrix);
      });
      n.instanceMatrix.needsUpdate = true;
      (n.material as MeshLambertMaterial).opacity = 0.34 * (1 - k);
    }
    const t = polvillo.current;
    if (t) {
      DATOS.polvillo.forEach((d, i) => {
        const e = s.hace - d.sale;
        const y = TECHO - d.cae * e - 0.00045 * e * e;
        const vivo = e > 0 && y > 0.02 && i < POLVILLO * Math.min(1, 0.35 + s.onda * 0.45);
        guia.position.set(x + d.x, y, z + d.z);
        guia.rotation.set(d.gira + e * 0.1, d.gira, e * 0.07);
        guia.scale.setScalar(vivo ? d.tam : 0);
        guia.updateMatrix();
        t.setMatrixAt(i, guia.matrix);
      });
      t.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <group ref={anillos} visible={false}>
        {[0, 1].map((i) => (
          <mesh key={i} rotation-x={-Math.PI / 2} renderOrder={4}>
            <planeGeometry />
            <meshBasicMaterial
              map={textura}
              color={i ? '#ffb066' : '#fff1d8'}
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
            />
          </mesh>
        ))}
      </group>
      <instancedMesh
        ref={nubes}
        args={[undefined, undefined, NUBES]}
        visible={false}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 10, 8]} />
        <meshLambertMaterial color="#cbb89c" transparent opacity={0} depthWrite={false} />
      </instancedMesh>
      <instancedMesh
        ref={polvillo}
        args={[undefined, undefined, POLVILLO]}
        visible={false}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshLambertMaterial color="#c9c6bf" emissive="#2a2927" />
      </instancedMesh>
    </>
  );
}
