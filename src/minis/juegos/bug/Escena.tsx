import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshLambertMaterial } from 'three';
import type { Group } from 'three';
import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import { bocha, cuarto, partidaDe, pasoDe } from '../../escena/ayudas';
import { Extras } from '../../escena/extras';
import type { Leer } from '../../escena/comunes';
import { EMPUJA, conElBug, tropieza } from '../../escena/poses';
import { MUEBLES, PISO } from './motor';
import type { Bug } from './motor';

const oficina = (o: Obra) => {
  cuarto(o, PISO.x, -PISO.z - 0.9, '#56627c');
  o.caja([0, 0.005, 0], [PISO.x * 2, 0.02, PISO.z * 2], '#7f8dab');
  for (let x = -6; x <= 6; x += 2) o.caja([x, 0.017, 0], [0.04, 0.012, PISO.z * 2], '#6f7d9b');
  // Los tabiques marcan hasta dónde se puede correr.
  for (const s of [-1, 1]) {
    o.bloque([s * (PISO.x + 0.12), 0, 0], [0.2, 0.75, PISO.z * 2 + 0.4], '#d98b3f');
    o.bloque([0, 0, s * (PISO.z + 0.12)], [PISO.x * 2 + 0.4, s > 0 ? 0.28 : 0.75, 0.2], '#d98b3f');
  }
  for (const m of MUEBLES) {
    o.bloque([m.x, 0.68, m.z], [m.mx * 2, 0.08, m.mz * 2], '#c9935c');
    for (const x of [-1, 1])
      o.bloque([m.x + x * (m.mx - 0.08), 0, m.z], [0.08, 0.68, m.mz * 1.8], '#3a3d46');
    o.bloque([m.x, 0.76, m.z - 0.15], [0.3, 0.12, 0.16], '#20232b');
    o.caja([m.x, 1.08, m.z - 0.15], [0.8, 0.5, 0.06], '#20232b');
    o.caja([m.x, 1.08, m.z - 0.11], [0.72, 0.42, 0.02], '#3b7dd8');
    o.bloque([m.x, 0.76, m.z + 0.2], [0.6, 0.03, 0.2], '#d9d6cf');
    o.cilindro([m.x + m.mx - 0.25, 0.83, m.z + 0.12], 0.06, 0.05, 0.14, '#f2efe6', 10);
  }
};

const leer: Leer<Bug> = (s, i, t) => {
  const c = s.gente[i]!;
  const tiene = s.bichos.some((b) => b.de === i);
  const base = { x: c.x, z: c.z, rumbo: c.rumbo };
  if (c.afuera !== null) {
    const hace = s.tick - c.afuera;
    return hace < 110
      ? {
          ...base,
          pose: { ...poseEscena('ko', t) },
          tizne: 1,
          caida: 14,
          aro: null,
          visible: hace < 70 || hace % 8 < 4,
        }
      : null;
  }
  if (s.fase === 'fin') return { ...base, rumbo: 0, pose: {}, festeja: true };
  if (c.tropieza > 0) return { ...base, pose: tropieza(t), rapidez: 34 };
  if (c.empuja > 0 && !tiene) return { ...base, pose: EMPUJA, rapidez: 40 };
  const paso = pasoDe(c, t);
  return { ...base, pose: tiene ? conElBug(paso, t) : paso, rapidez: 20 };
};

const NEGRO = new MeshLambertMaterial({ color: '#17181b' });

/** El bicho, arriba de la cabeza del que lo tiene. Late más rápido cuanto menos le queda. */
function Bicho({ cual }: { cual: 0 | 1 }) {
  const grupo = useRef<Group>(null);
  const material = useRef<MeshLambertMaterial>(null);
  const fase = useRef(0);
  useFrame(({ clock }, dt) => {
    const s = partidaDe<Bug>();
    const b = s?.bichos[cual];
    const { current: g } = grupo;
    if (!g) return;
    g.visible = !!b && s!.fase !== 'fin';
    if (!s || !b) return;
    const c = s.gente[b.de]!;
    const va = 1 - b.mecha / b.largo;
    fase.current += dt * (3 + va * va * 26);
    const late = 0.5 + 0.5 * Math.sin(fase.current);
    g.position.x += (c.x - g.position.x) * Math.min(1, dt * 22);
    g.position.z += (c.z - g.position.z) * Math.min(1, dt * 22);
    g.position.y = 2.05 + Math.sin(clock.elapsedTime * 7) * 0.05;
    g.scale.setScalar(1 + va * 0.3 + late * 0.12);
    g.rotation.y = clock.elapsedTime * 2;
    material.current?.color.setRGB(0.35 + va * 0.65, 0.76 - va * 0.6, 0.18);
    material.current?.emissive.setRGB(late * (0.2 + va), late * 0.12, 0);
  });
  return (
    <group ref={grupo} visible={false}>
      <mesh geometry={bocha()} scale={[0.26, 0.2, 0.34]} castShadow>
        <meshLambertMaterial ref={material} color="#58c22e" />
      </mesh>
      <mesh geometry={bocha()} material={NEGRO} scale={0.13} position={[0, 0.02, 0.34]} />
      {[-1, 1].flatMap((x) =>
        [-0.18, 0, 0.18].map((z) => (
          <mesh
            key={`${x}${z}`}
            material={NEGRO}
            position={[x * 0.28, -0.1, z]}
            rotation-z={x * 0.7}
          >
            <boxGeometry args={[0.2, 0.035, 0.035]} />
          </mesh>
        )),
      )}
    </group>
  );
}

export function EscenaDelBug() {
  return (
    <>
      <Decorado armar={oficina} />
      <Gente leer={leer} />
      <Bicho cual={0} />
      <Bicho cual={1} />
      <Extras cosas />
      <Efectos<Bug> donde={(s, i) => s.gente[i]!} />
      <Camara centro={[0, 0, 0]} medioX={PISO.x} medioZ={PISO.z} grados={52} />
    </>
  );
}
