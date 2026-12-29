import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MeshLambertMaterial, Object3D } from 'three';
import type { InstancedMesh } from 'three';
import type { Obra } from '../../../carreras/escena/obra';
import { bloque } from '../../../scenes/geometria';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import { partidaDe, pasoDe } from '../../escena/ayudas';
import { Extras } from '../../escena/extras';
import type { Leer } from '../../escena/comunes';
import { EMPUJA, SALTA, cae, tropieza } from '../../escena/poses';
import { COLUMNAS, FILAS, LADO, TIEMBLA, centroDe } from './motor';
import type { Piso } from './motor';

/** Abajo está la sala de servidores, prendida fuego. */
const subsuelo = (o: Obra) => {
  o.caja([0, -7.2, 0], [40, 0.4, 30], '#7a1f10');
  for (let i = 0; i < 26; i++) {
    const [x, z] = [((i * 37) % 29) - 14, ((i * 23) % 17) - 8.5];
    const alto = 2 + ((i * 13) % 5) * 0.4;
    o.bloque([x, -7, z], [1.2, alto, 1], '#1d2230');
    for (let k = 0; k < 4; k++)
      o.caja([x, -6.6 + k * 0.45, z + 0.52], [0.9, 0.1, 0.04], k % 2 ? '#ff8a2a' : '#46d369');
  }
  for (let i = 0; i < 18; i++)
    o.cono(
      [((i * 41) % 31) - 15, -6.4, ((i * 19) % 19) - 9.5],
      0.6,
      1.6,
      i % 2 ? '#ff7a1a' : '#ffc02e',
      6,
    );
};

const ENTERA = new Color('#f1ece0');
const GASTADA = new Color('#b5532f');
const color = new Color();
const molde = new Object3D();
const MATERIAL = new MeshLambertMaterial();

function Baldosas() {
  const malla = useRef<InstancedMesh>(null);
  const total = COLUMNAS * FILAS;
  useFrame(({ clock }) => {
    const { current: m } = malla;
    const s = partidaDe<Piso>();
    if (!m || !s) return;
    s.baldosas.forEach((b, i) => {
      const { x, z } = centroDe(i);
      const cayendo = Math.max(0, b.tiembla - TIEMBLA) / 60;
      const tiembla =
        b.tiembla > 0 && cayendo === 0 ? Math.sin(clock.elapsedTime * 60 + i) * 0.035 : 0;
      molde.position.set(x + tiembla, -0.15 - cayendo * cayendo * 11, z);
      molde.rotation.set(cayendo * 2, 0, cayendo * 1.4);
      molde.scale.setScalar(cayendo > 1.2 ? 0 : 1);
      molde.updateMatrix();
      m.setMatrixAt(i, molde.matrix);
      // Un damero muy suave, para medir los saltos.
      const claro = (Math.floor(i / COLUMNAS) + (i % COLUMNAS)) % 2 ? 1 : 0.93;
      m.setColorAt(
        i,
        color
          .copy(GASTADA)
          .lerp(ENTERA, b.vida / s.vida)
          .multiplyScalar(claro),
      );
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  // Los colores por baldosa cambian el material: se avisa una vez.
  useEffect(() => {
    MATERIAL.needsUpdate = true;
  }, []);
  return (
    <instancedMesh
      ref={malla}
      args={[bloque(LADO * 0.96, 0.3, LADO * 0.96, 0.04), MATERIAL, total]}
      receiveShadow
      castShadow
      frustumCulled={false}
    />
  );
}

const leer: Leer<Piso> = (s, i, t) => {
  const c = s.gente[i]!;
  const base = { x: c.x, y: c.y, z: c.z, rumbo: c.rumbo };
  if (c.afuera !== null)
    return {
      ...base,
      pose: cae(t),
      vuelco: (s.tick - c.afuera) * 0.06,
      visible: s.tick - c.afuera < 100,
    };
  if (s.fase === 'fin') return { ...base, rumbo: 0, pose: {}, festeja: true };
  if (c.tropieza > 0) return { ...base, pose: tropieza(t), rapidez: 34 };
  if (c.empuja > 0) return { ...base, pose: EMPUJA, rapidez: 40 };
  return { ...base, pose: c.y > 0.05 ? SALTA : pasoDe(c, t), rapidez: c.y > 0.05 ? 26 : 16 };
};

export function EscenaDelPiso() {
  return (
    <>
      <Decorado armar={subsuelo} />
      <Baldosas />
      <Gente leer={leer} />
      <Extras cosas />
      <Efectos<Piso> donde={(s, i) => s.gente[i]!} />
      <Camara
        centro={[0, 0, 0]}
        medioX={(COLUMNAS * LADO) / 2}
        medioZ={(FILAS * LADO) / 2}
        grados={54}
      />
    </>
  );
}
