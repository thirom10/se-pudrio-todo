import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { MeshBasicMaterial, SpotLight } from 'three';
import { Object3D } from 'three';
import type { Obra } from '../../../carreras/escena/obra';
import { personajesJugables } from '../../../characters/registro';
import type { Ficha } from '../../../characters/ficha';
import { Luchador } from '../../../scenes/Luchador';
import { poseEscena } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import { cuarto, partidaDe, pasoDe } from '../../escena/ayudas';
import type { Leer } from '../../escena/comunes';
import { DISIMULA, EMPUJA, RETADO, tropieza } from '../../escena/poses';
import { EMPUJON, PASILLO } from './motor';
import type { Jefe } from './motor';

const X = PASILLO.meta + 2.1;
const pasillo = (o: Obra) => {
  cuarto(o, 9, -PASILLO.z - 1.2, '#4d566b');
  const largo = PASILLO.meta - PASILLO.salida;
  const medio = (PASILLO.meta + PASILLO.salida) / 2;
  o.caja([medio, 0.005, 0], [largo, 0.02, PASILLO.z * 2 + 1.2], '#8d5a4a');
  for (let k = 0; k < 9; k++)
    o.caja(
      [PASILLO.salida + 0.9 + k * 1.65, 0.017, 0],
      [0.06, 0.01, PASILLO.z * 2 + 1.2],
      '#7d4e40',
    );
  o.caja([PASILLO.salida + 0.35, 0.02, 0], [0.12, 0.02, PASILLO.z * 2 + 1.2], '#f2efe6');
  // La meta, a cuadros.
  for (let f = 0; f < 2; f++)
    for (let c = 0; c < 14; c++)
      o.caja(
        [PASILLO.meta + f * 0.3 - 0.15, 0.022, (c - 6.5) * 0.6],
        [0.3, 0.02, 0.6],
        (f + c) % 2 ? '#17181b' : '#f2efe6',
      );
  // Las oficinas del costado.
  for (let k = 0; k < 4; k++) {
    const x = -6 + k * 3.6;
    o.bloque([x, 0, -PASILLO.z - 1.05], [1.1, 2.2, 0.1], '#c9935c');
    o.caja([x + 0.4, 1.05, -PASILLO.z - 0.97], [0.08, 0.08, 0.08], '#ffc83a');
  }
  o.cilindro([PASILLO.salida - 0.8, 0.35, -PASILLO.z - 0.4], 0.3, 0.24, 0.7, '#8a4b32', 14);
  o.bocha([PASILLO.salida - 0.8, 1.2, -PASILLO.z - 0.4], [0.6, 0.75, 0.6], '#3d8a4a');
};

const leer: Leer<Jefe> = (s, i, t) => {
  const c = s.gente[i]!;
  const base = { x: c.x, z: c.z, rumbo: c.rumbo };
  if (c.llego !== null) return { ...base, rumbo: 0, pose: {}, festeja: true };
  if (c.reto > 0) return { ...base, pose: RETADO, destello: c.reto > 40 ? 1 : 0, rapidez: 20 };
  if (c.patina > 0) return { ...base, pose: tropieza(t), rapidez: 34 };
  if (c.espera > EMPUJON.espera - 14) return { ...base, pose: EMPUJA, rapidez: 40 };
  const quieto = Math.hypot(c.vx, c.vz) < 0.35;
  if (quieto && s.jefe.mira !== 'espaldas') return { ...base, pose: DISIMULA, rapidez: 24 };
  return { ...base, pose: pasoDe(c, t) };
};

/** Traje y corbata, y más grande que todos. Sin cuerpo propio, se arma a partir de su fuerza. */
const FICHA: Ficha = {
  ...personajesJugables[0]!,
  id: 'jefe-de-minis',
  nombre: 'El jefe',
  stats: { velocidad: 4, fuerza: 9, aguante: 9 },
  colores: {
    primario: '#252a38',
    secundario: '#1c2029',
    piel: '#d9a47c',
    pelo: '#9a9a9a',
    acento: '#e5372f',
  },
};

function ElJefe() {
  const luz = useRef<SpotLight>(null);
  const foco = useRef<MeshBasicMaterial>(null);
  const alfombra = useRef<MeshBasicMaterial>(null);
  const blanco = useMemo(() => {
    const o = new Object3D();
    o.position.set(-2, 0, 0);
    return o;
  }, []);
  useFrame((_, dt) => {
    const mira = partidaDe<Jefe>()?.jefe.mira ?? 'espaldas';
    const k = Math.min(1, dt * 12);
    foco.current?.color.set(
      mira === 'espaldas' ? '#46d369' : mira === 'girando' ? '#ffc83a' : '#ff3b30',
    );
    if (luz.current)
      luz.current.intensity += ((mira === 'mirando' ? 160 : 0) - luz.current.intensity) * k;
    if (alfombra.current)
      alfombra.current.opacity += ((mira === 'mirando' ? 0.3 : 0) - alfombra.current.opacity) * k;
  });
  return (
    <>
      <group position={[X, 0, 0]} scale={1.45}>
        <Luchador
          ficha={FICHA}
          clave="jefe"
          leer={(t) => {
            const s = partidaDe<Jefe>();
            const mira = s?.jefe.mira ?? 'espaldas';
            const reta = !!s && s.gente.some((c) => c.reto > 15);
            return {
              x: 0,
              y: 0,
              z: 0,
              facing: 0,
              // De espaldas mira para afuera; girando, ya se le ve la cara.
              rumbo: mira === 'espaldas' ? Math.PI / 2 : mira === 'girando' ? 0.25 : -Math.PI / 2,
              pose: poseEscena(mira === 'mirando' ? (reta ? 'point' : 'shout') : 'drink', t),
              rapidez: 16,
            };
          }}
        />
      </group>
      <mesh position={[X, 3.5, 0]}>
        <sphereGeometry args={[0.36, 20, 14]} />
        <meshBasicMaterial ref={foco} />
      </mesh>
      <primitive object={blanco} />
      <spotLight
        ref={luz}
        target={blanco}
        position={[X, 3.2, 0]}
        color="#ff5a48"
        angle={0.75}
        penumbra={0.5}
        distance={22}
        intensity={0}
      />
      <mesh rotation-x={-Math.PI / 2} position={[-0.2, 0.04, 0]} renderOrder={1}>
        <planeGeometry args={[14.4, PASILLO.z * 2 + 1.2]} />
        <meshBasicMaterial
          ref={alfombra}
          color="#ff2a1e"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

export function EscenaDelJefe() {
  return (
    <>
      <Decorado armar={pasillo} />
      <ElJefe />
      <Gente leer={leer} />
      <Efectos<Jefe> donde={(s, i) => s.gente[i]!} />
      <Camara centro={[0.6, 0, 0]} medioX={8.6} medioZ={PASILLO.z + 0.4} grados={44} />
    </>
  );
}
