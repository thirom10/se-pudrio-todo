import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshLambertMaterial } from 'three';
import type { Group, Mesh } from 'three';
import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import { cuarto, partidaDe } from '../../escena/ayudas';
import type { Leer } from '../../escena/comunes';
import { LISTO, TOCO } from '../../escena/poses';
import { useMinis } from '../../estado';
import type { Reflejos } from './motor';

const estudio = (o: Obra) => {
  cuarto(o, 7, -3, '#3a3350');
  o.bloque([0, 0, -0.2], [12.4, 0.02, 3.4], '#6a4fa0');
  o.bloque([0, 0, 1.55], [12.4, 0.06, 0.12], '#ffc83a');
  // Un cartel de luces, como de programa de la tele.
  for (let k = 0; k < 17; k++)
    o.bocha([(k - 8) * 0.75, 4.35, -2.8], 0.12, k % 2 ? '#ffc83a' : '#ff7b39');
};

const leer: Leer<Reflejos> = (s, i, t) => {
  const c = s.gente[i]!;
  const base = { x: c.x, z: c.z, rumbo: 0 };
  if (c.afuera !== null)
    return { ...base, z: c.z - 0.5, pose: poseEscena('ko', t), caida: 9, aro: null };
  if (s.fase === 'fin') return { ...base, pose: {}, festeja: true };
  if (s.momento === 'resultado' && s.lleva > 20)
    return { ...base, pose: poseEscena('win', t + i * 0.3) };
  const toco = c.tardo !== null || c.apurado;
  return { ...base, pose: toco ? TOCO : LISTO, rapidez: toco ? 45 : 14 };
};

const PIE = new MeshLambertMaterial({ color: '#2a2d36' });

/** El botón de cada uno, de su color: se hunde cuando lo toca. */
function Boton({ i, color }: { i: number; color: string }) {
  const grupo = useRef<Group>(null);
  const tapa = useRef<Mesh>(null);
  useFrame((_, dt) => {
    const s = partidaDe<Reflejos>();
    const c = s?.gente[i];
    if (!c || !grupo.current || !tapa.current) return;
    grupo.current.position.set(c.x + 0.12, 0, c.z + 0.62);
    grupo.current.visible = c.afuera === null;
    const y = c.tardo !== null || c.apurado ? 0.83 : 0.9;
    tapa.current.position.y += (y - tapa.current.position.y) * Math.min(1, dt * 30);
  });
  return (
    <group ref={grupo}>
      <mesh material={PIE} position-y={0.4} castShadow>
        <boxGeometry args={[0.5, 0.8, 0.42]} />
      </mesh>
      <mesh ref={tapa} position-y={0.9}>
        <cylinderGeometry args={[0.17, 0.17, 0.16, 20]} />
        <meshLambertMaterial color={color} emissive={color} emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
}

export function EscenaDeReflejos() {
  const participantes = useMinis((s) => s.participantes);
  const n = participantes.length;
  return (
    <>
      <Decorado armar={estudio} />
      {participantes.map((p, i) => (
        <Boton key={p.id} i={i} color={p.color} />
      ))}
      <Gente leer={leer} />
      <Efectos<Reflejos> donde={(s, i) => s.gente[i]!} />
      <Camara centro={[0, 1.05, 0]} medioX={Math.max(3, n * 0.68)} medioZ={0.9} grados={12} />
    </>
  );
}
