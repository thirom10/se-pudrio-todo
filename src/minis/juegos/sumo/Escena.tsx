import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import { cuarto, partidaDe, pasoDe } from '../../escena/ayudas';
import { Extras } from '../../escena/extras';
import type { Leer } from '../../escena/comunes';
import { EMBISTE, PLANTADO, cae } from '../../escena/poses';
import { MESA } from './motor';
import type { Sumo } from './motor';

const ABAJO = -5;
/** La mesa apoya acá: el resto de la oficina queda abajo y atrás, a otra escala. */
const oficina = (o: Obra) => {
  cuarto(o, 9, -9, '#5d6b86', ABAJO);
  // Una compu gigante atrás: los que pelean son del tamaño de una lapicera.
  o.bloque([0, ABAJO, -7.4], [15, 4.6, 2.4], '#7a5a3c');
  o.bloque([0, ABAJO + 4.6, -7.4], [2.6, 0.2, 1.4], '#2a2d36');
  o.bloque([0, ABAJO + 4.8, -7.5], [0.6, 1, 0.4], '#2a2d36');
  o.caja([0, ABAJO + 7.6, -7.3], [7.4, 4.2, 0.35], '#20232b');
  o.caja([0, ABAJO + 7.6, -7.1], [6.9, 3.7, 0.1], '#2f6fd0');
  for (let i = 0; i < 7; i++)
    o.caja(
      [-2.2 + (i % 3) * 0.3, ABAJO + 8.9 - i * 0.42, -7.03],
      [1.6 + ((i * 7) % 5) * 0.4, 0.14, 0.05],
      i % 3 ? '#cfe6ff' : '#ffc83a',
    );
  o.cilindro([5.4, ABAJO + 5.5, -7], 0.8, 0.75, 1.8, '#d8453a', 20);
  o.cilindro([5.4, ABAJO + 6.36, -7], 0.68, 0.68, 0.1, '#3a2114', 20);
  o.caja([6.4, ABAJO + 5.5, -7], [0.5, 0.9, 0.2], '#d8453a');
};
const tabla = (o: Obra) => {
  o.caja([0, -0.14, 0], [MESA.x * 2, 0.28, MESA.z * 2], '#c08a55');
  o.caja([0, -0.13, 0], [MESA.x * 2 + 0.08, 0.2, MESA.z * 2 + 0.08], '#e5372f');
  // La marca del ring.
  o.cilindro([0, 0.004, 0], 2.35, 2.35, 0.01, '#f2efe6', 48);
  o.cilindro([0, 0.008, 0], 2.22, 2.22, 0.012, '#c9935c', 48);
};
const patas = (o: Obra) => {
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      o.bloque([x * MESA.x * 0.24, ABAJO, z * MESA.z * 0.24], [0.5, -ABAJO - 0.28, 0.5], '#3a3d46');
};

const leer: Leer<Sumo> = (s, i, t) => {
  const c = s.gente[i]!;
  const base = { x: c.x, y: c.y, z: c.z, rumbo: c.rumbo };
  if (c.afuera !== null)
    return {
      ...base,
      pose: cae(t),
      vuelco: (s.tick - c.afuera) * 0.07,
      visible: s.tick - c.afuera < 85,
    };
  if (s.fase === 'fin') return { ...base, rumbo: 0, pose: {}, festeja: true };
  if (c.embiste > 0) return { ...base, pose: EMBISTE, rapidez: 34 };
  if (c.mareo > 0) return { ...base, pose: poseEscena('aturdido', t), rapidez: 30, destello: 0.7 };
  if (c.aguanta) return { ...base, pose: PLANTADO, rapidez: 30 };
  return { ...base, pose: pasoDe(c, t) };
};

export function EscenaDeSumo() {
  const mesa = useRef<Group>(null);
  useFrame(() => {
    const s = partidaDe<Sumo>();
    if (mesa.current && s) mesa.current.scale.set(s.mesa, 1, s.mesa);
  });
  return (
    <>
      <Decorado armar={oficina} />
      <Decorado armar={patas} />
      <group ref={mesa}>
        <Decorado armar={tabla} />
      </group>
      <Gente leer={leer} />
      <Extras cosas />
      <Efectos<Sumo> donde={(s, i) => s.gente[i]!} />
      <Camara centro={[0, 0, 0]} medioX={MESA.x} medioZ={MESA.z} grados={48} />
    </>
  );
}
