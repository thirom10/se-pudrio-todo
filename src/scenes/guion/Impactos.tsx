/**
 * Impactos de los guiones (`PasoGuion.impacto`): destello y onda de cara a la cámara, chispas que
 * salen para todos lados, polvo de las caídas y tierra. Se calculan a partir del tick, así la
 * cámara lenta los deja flotando y siempre se ven igual.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, Object3D, Vector3 } from 'three';
import type { Group, InstancedMesh, Mesh, MeshBasicMaterial } from 'three';
import { dibujoDeGolpe } from '../dibujos';
import type { V3 } from '../encuadres';
import type { ImpactoActivo } from './evaluar';
import { azar, GRAVEDAD } from './pedazos';

/** Impactos a la vez, chispas de cada uno y bocanadas de polvo de cada uno. */
const LUGARES = 9;
const CHISPAS = 22;
const NUBES = 12;
const TONOS = ['#ffffff', '#ffe9ad', '#ffb648', '#ff6a2a'].map((c) => new Color(c));
const EJE_X = new Vector3(1, 0, 0);
const v = new Vector3();

interface Props {
  /** Impactos en pantalla y hace cuántos ticks visuales salió cada uno. */
  leer: () => { impactos: readonly ImpactoActivo[]; hace: (desde: number) => number };
  aMundo: (p: V3) => V3;
}

export function Impactos({ leer, aMundo }: Props) {
  const chispas = useRef<InstancedMesh>(null);
  const polvo = useRef<InstancedMesh>(null);
  const destellos = useRef<Group>(null);
  const ondas = useRef<Group>(null);
  const guia = useMemo(() => new Object3D(), []);
  const texturas = useMemo(() => dibujoDeGolpe(), []);

  useFrame(({ camera }) => {
    const { impactos, hace } = leer();
    const recientes = impactos.slice(-LUGARES);
    for (let i = 0; i < LUGARES; i++) {
      const im = recientes[i];
      const estrella = destellos.current?.children[i] as Mesh | undefined;
      const onda = ondas.current?.children[i] as Mesh | undefined;
      const t = im ? hace(im.desde) : 0;
      const pos = im ? aMundo(im.pos) : ([0, 0, 0] as V3);
      const golpe = im?.tipo === 'chispas';
      const r = azar((im?.desde ?? 0) * 7 + i * 0 + 3);
      if (estrella) {
        const p = t / (5 + (im?.fuerza ?? 0) * 3);
        estrella.visible = golpe && p < 1;
        if (estrella.visible && im) {
          estrella.position.set(...pos);
          estrella.quaternion.copy(camera.quaternion);
          estrella.rotateZ(r() * 6);
          estrella.scale.setScalar((0.35 + im.fuerza * 0.75) * (0.55 + 0.45 * Math.sqrt(p)));
          (estrella.material as MeshBasicMaterial).opacity = 1 - p * p;
        }
      }
      if (onda) {
        const p = t / 13;
        onda.visible = golpe && !!im && im.fuerza >= 0.8 && p < 1;
        if (onda.visible && im) {
          onda.position.set(...pos);
          onda.quaternion.copy(camera.quaternion);
          onda.scale.setScalar(im.fuerza * (0.3 + 1.35 * Math.sqrt(p)));
          (onda.material as MeshBasicMaterial).opacity = 0.7 * (1 - p);
        }
      }
      for (let k = 0; k < CHISPAS; k++) {
        const fuerza = im?.fuerza ?? 0;
        const vida = 9 + r() * (9 + fuerza * 12);
        const vivo = golpe && t < vida && k < 8 + fuerza * 12;
        const vel = (0.018 + r() * 0.05) * (0.55 + fuerza * 0.5);
        const a = r() * Math.PI * 2;
        const sube = r() * 1.7 - 0.7;
        const plano = Math.sqrt(Math.max(0, 1 - Math.min(1, sube * sube * 0.6)));
        v.set(Math.cos(a) * plano * vel, sube * vel + 0.008, Math.sin(a) * plano * vel);
        const n = i * CHISPAS + k;
        if (vivo) {
          const frena = (1 - Math.exp(-t * 0.055)) / 0.055;
          guia.position.set(
            pos[0] + v.x * frena,
            Math.max(0.02, pos[1] + v.y * frena - 0.5 * GRAVEDAD * t * t),
            pos[2] + v.z * frena,
          );
          v.y -= GRAVEDAD * t;
          const largo = v.length();
          guia.quaternion.setFromUnitVectors(EJE_X, v.divideScalar(largo || 1));
          const q = 1 - t / vida;
          guia.scale.set((0.03 + largo * 1.7) * q, 0.015 * q, 0.015 * q);
          chispas.current?.setColorAt(n, TONOS[k % TONOS.length]!);
        } else guia.scale.setScalar(0);
        guia.updateMatrix();
        chispas.current?.setMatrixAt(n, guia.matrix);
      }
      for (let k = 0; k < NUBES; k++) {
        const vida = 26 + r() * 26;
        const a = (k / NUBES) * Math.PI * 2 + r();
        const vel = 0.012 + r() * 0.022;
        const vivo = !!im && !golpe && t < vida;
        if (vivo) {
          const p = t / vida;
          const lejos = (1 - Math.exp(-t * 0.06)) / 0.06;
          guia.position.set(
            pos[0] + Math.cos(a) * vel * lejos,
            pos[1] + 0.05 + t * 0.0022,
            pos[2] + Math.sin(a) * vel * lejos,
          );
          guia.rotation.set(0, 0, 0);
          guia.scale.setScalar((im.fuerza ?? 1) * (0.05 + 0.2 * Math.sqrt(p)) * (1 - p * p));
        } else guia.scale.setScalar(0);
        guia.updateMatrix();
        polvo.current?.setMatrixAt(i * NUBES + k, guia.matrix);
      }
    }
    for (const m of [chispas.current, polvo.current]) {
      if (!m) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  });

  const carteles = (ref: typeof destellos, map: typeof texturas.aro, color: string) => (
    <group ref={ref}>
      {Array.from({ length: LUGARES }, (_, i) => (
        <mesh key={i} visible={false} renderOrder={5}>
          <planeGeometry />
          <meshBasicMaterial
            map={map}
            color={color}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
  return (
    <>
      <instancedMesh
        ref={chispas}
        args={[undefined, undefined, LUGARES * CHISPAS]}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshBasicMaterial color={[1.9, 1.8, 1.6]} />
      </instancedMesh>
      <instancedMesh
        ref={polvo}
        args={[undefined, undefined, LUGARES * NUBES]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 9, 7]} />
        <meshLambertMaterial color="#b9a78f" transparent opacity={0.3} depthWrite={false} />
      </instancedMesh>
      {carteles(destellos, texturas.estrella, '#ffd9a0')}
      {carteles(ondas, texturas.aro, '#ffb35c')}
    </>
  );
}
