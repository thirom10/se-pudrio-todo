import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh, MeshLambertMaterial } from 'three';
import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import type { Pose } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import type { Leer } from '../../escena/comunes';
import { cuarto, partidaDe, pasoDe } from '../../escena/ayudas';
import { RETADO } from '../../escena/poses';
import { useMinis } from '../../estado';
import { CABLES, PASILLO } from './motor';
import type { Cafe } from './motor';

const LARGO = PASILLO.z * 2 + 1.6;
const pasillo = (o: Obra) => {
  cuarto(o, 9, -PASILLO.z - 1.4, '#56606e');
  const medio = (PASILLO.meta + PASILLO.salida) / 2;
  o.caja([medio, 0.005, 0], [PASILLO.meta - PASILLO.salida, 0.02, LARGO], '#7a8a94');
  o.caja([PASILLO.meta, 0.02, 0], [0.16, 0.02, LARGO], '#ffc83a');
  for (const x of CABLES) {
    o.caja([x, 0.03, 0], [0.09, 0.05, LARGO], '#17181b');
    o.caja([x + 0.16, 0.025, 0], [0.06, 0.04, LARGO], '#c8312a');
  }
  // La máquina de café, a lo largo de toda la salida.
  o.bloque([PASILLO.salida - 1.3, 0, 0], [0.9, 0.95, LARGO], '#5b4636');
  for (const z of [-2.4, 0, 2.4]) {
    o.bloque([PASILLO.salida - 1.35, 0.95, z], [0.7, 0.95, 1.3], '#c8312a');
    o.bloque([PASILLO.salida - 1.02, 1.5, z], [0.3, 0.2, 1], '#2a2d36');
    o.caja([PASILLO.salida - 0.98, 1.78, z], [0.02, 0.14, 0.7], '#8fe0ff');
  }
  // La mesa de la reunión.
  o.bloque([PASILLO.meta + 2.5, 0.72, 0], [1.3, 0.12, LARGO * 0.8], '#8a5a34');
  for (const z of [-2.4, 2.4]) o.bloque([PASILLO.meta + 2.5, 0, z], [0.5, 0.72, 0.5], '#3a3d46');
  for (const z of [-2, -0.7, 0.7, 2])
    o.bloque([PASILLO.meta + 2.4, 0.84, z], [0.5, 0.02, 0.36], '#f4f1e8');
};

/** Con la bandeja en las dos manos. */
const lleva = (paso: Pose): Pose => ({
  ...paso,
  lS: [-0.75, 0, 0.1],
  lE: [-0.95],
  rS: [-0.75, 0, -0.1],
  rE: [-0.95],
  palmas: true,
});

const leer: Leer<Cafe> = (s, i, t) => {
  const c = s.gente[i]!;
  const base = { x: c.x, z: c.z, rumbo: c.rumbo };
  if (c.llego !== null) return { ...base, rumbo: 0, pose: {}, festeja: true };
  if (c.vuelve) return { ...base, pose: pasoDe(c, t) };
  if (c.llena > 0) return { ...base, pose: c.entrego ? poseEscena('stand', t) : RETADO };
  const seVa = Math.hypot(c.olaX, c.olaZ);
  return {
    ...base,
    pose: { ...lleva(pasoDe(c, t)), ...(seVa > 0.8 ? { gesto: 'asombro' as const } : {}) },
    ...(seVa > 1 ? { aro: '#ff3b30' } : {}),
  };
};

/** La bandeja con la taza, y en el piso, adentro del aro, para dónde se está yendo el café. */
function Bandeja({ i }: { i: number }) {
  const grupo = useRef<Group>(null);
  const liquido = useRef<Mesh>(null);
  const gota = useRef<Mesh>(null);
  const tinta = useRef<MeshLambertMaterial>(null);
  useFrame(() => {
    const s = partidaDe<Cafe>();
    const c = s?.gente[i];
    if (!grupo.current || !liquido.current || !gota.current) return;
    const con = !!c && !c.vuelve && c.llego === null;
    grupo.current.visible = con;
    gota.current.visible = con && c.llena === 0;
    if (!con) return;
    grupo.current.position.set(c.x + 0.52, 1.2, c.z);
    grupo.current.rotation.set(c.bandejaZ * 0.45, 0, -c.bandejaX * 0.45);
    liquido.current.position.y = 0.06 + c.cafe * 0.3;
    liquido.current.rotation.set(-Math.PI / 2 + c.olaZ * 0.5, -c.olaX * 0.5, 0);
    liquido.current.visible = c.cafe > 0.02;
    gota.current.position.set(c.x + c.olaX * 0.5, 0.06, c.z + c.olaZ * 0.5);
    gota.current.scale.setScalar(0.4 + c.cafe * 0.6);
    tinta.current?.color.set(Math.hypot(c.olaX, c.olaZ) > 1 ? '#ff3b30' : '#4a2c18');
  });
  return (
    <>
      <group ref={grupo} visible={false}>
        <mesh castShadow>
          <cylinderGeometry args={[0.42, 0.38, 0.05, 28]} />
          <meshLambertMaterial color="#c9d0d8" />
        </mesh>
        <mesh position-y={0.23} castShadow>
          <cylinderGeometry args={[0.25, 0.2, 0.4, 24, 1, true]} />
          <meshLambertMaterial color="#fbf8ee" side={2} />
        </mesh>
        <mesh position={[0, 0.23, 0.29]}>
          <torusGeometry args={[0.1, 0.03, 8, 18]} />
          <meshLambertMaterial color="#fbf8ee" />
        </mesh>
        <mesh ref={liquido} position-y={0.36}>
          <circleGeometry args={[0.225, 24]} />
          <meshLambertMaterial color="#4a2c18" side={2} />
        </mesh>
      </group>
      <mesh ref={gota} rotation-x={-Math.PI / 2} renderOrder={2} visible={false}>
        <circleGeometry args={[0.15, 20]} />
        <meshLambertMaterial ref={tinta} color="#4a2c18" />
      </mesh>
    </>
  );
}

export function EscenaDeCafe() {
  const participantes = useMinis((s) => s.participantes);
  return (
    <>
      <Decorado armar={pasillo} />
      <Gente leer={leer} />
      {participantes.map((p, i) => (
        <Bandeja key={p.id} i={i} />
      ))}
      <Efectos<Cafe> donde={(s, i) => s.gente[i]!} />
      <Camara centro={[0.2, 0, 0]} medioX={8.6} medioZ={PASILLO.z + 0.4} grados={42} />
    </>
  );
}
