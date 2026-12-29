import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, MeshLambertMaterial } from 'three';
import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import type { Pose } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import type { Leer } from '../../escena/comunes';
import { cuarto, partidaDe } from '../../escena/ayudas';
import { EMPUJA, RETADO } from '../../escena/poses';
import { VUELA } from './motor';
import type { Latas } from './motor';

const cocina = (o: Obra) => {
  cuarto(o, 7, -3.6, '#8a7f6c');
  for (let f = 0; f < 7; f++)
    for (let c = 0; c < 11; c++)
      if ((f + c) % 2) o.caja([(c - 5) * 1.1, 0.004, (f - 3) * 1.1], [1.1, 0.012, 1.1], '#a99d86');
  // La heladera y la mesada del fondo.
  o.bloque([-4.6, 0, -3], [1.4, 2.7, 0.9], '#d8dee4');
  o.caja([-4.05, 1.6, -2.52], [0.07, 0.8, 0.07], '#7d858f');
  o.bloque([1.6, 0, -3], [6, 1, 0.9], '#5b4636');
  o.bloque([1.6, 1, -3], [6.2, 0.09, 1], '#e8e4da');
  for (let k = 0; k < 9; k++)
    o.cilindro([-0.6 + k * 0.42, 1.27, -3], 0.13, 0.13, 0.36, k % 3 ? '#c8312a' : '#2f6fd0', 14);
  // La mesita del medio, para golpear.
  o.cilindro([0, 0.74, 0], 0.85, 0.85, 0.08, '#c9935c', 28);
  o.cilindro([0, 0.36, 0], 0.09, 0.32, 0.72, '#3a3d46', 14);
};

/** Agarra la lata con las dos manos y la sacude. */
const agita = (t: number): Pose => {
  const v = Math.sin(t * 34) * 0.4;
  return {
    lS: [-1.25 + v, 0, -0.18],
    lE: [-0.75 - v * 0.5],
    rS: [-1.25 + v, 0, 0.18],
    rE: [-0.75 - v * 0.5],
    torso: [0.1],
    head: [-0.1],
    gesto: 'furia',
    open: true,
  };
};
const TIENE: Pose = {
  lS: [-1.1, 0, -0.18],
  lE: [-0.8],
  rS: [-1.1, 0, 0.18],
  rE: [-0.8],
  gesto: 'asombro',
};

const leer: Leer<Latas> = (s, i, t) => {
  const c = s.gente[i]!;
  const base = { x: c.x, z: c.z, rumbo: c.rumbo };
  if (c.afuera !== null) {
    if (c.mojado > 0)
      return { ...base, pose: poseEscena('ko', (70 - c.mojado) / 40), rapidez: 20, aro: null };
    // Desde atrás, golpeando la mesa.
    return { ...base, x: c.x * 1.35, z: c.z * 1.35, pose: c.golpeo ? EMPUJA : RETADO, aro: null };
  }
  if (s.fase === 'fin') return { ...base, rumbo: 0, pose: {}, festeja: true };
  if (c.mojado > 0) return { ...base, pose: RETADO, destello: 0.8, rapidez: 24 };
  const l = s.latas.find((o) => o.de === i);
  if (l && l.vuela === 0) return { ...base, pose: c.agita > 0 ? agita(t) : TIENE, rapidez: 40 };
  return { ...base, pose: poseEscena('stand', t + i * 0.4) };
};

/** Se hincha y tiembla cuanto más cerca está de explotar. */
function Lata({ cual }: { cual: 0 | 1 }) {
  const grupo = useRef<Group>(null);
  const pintura = useRef<MeshLambertMaterial>(null);
  useFrame(({ clock }) => {
    const s = partidaDe<Latas>();
    const l = s?.latas[cual];
    const { current: g } = grupo;
    if (!g) return;
    g.visible = !!l && s!.fase === 'juego';
    if (!s || !l) return;
    const t = clock.elapsedTime;
    const va = Math.min(1, l.presion / l.limite);
    const enMano = (i: number) => {
      const c = s.gente[i]!;
      return { x: c.x + Math.sin(c.rumbo) * 0.5, z: c.z + Math.cos(c.rumbo) * 0.5 };
    };
    const [a, b] = [enMano(l.desde), enMano(l.de)];
    const k = l.vuela > 0 ? 1 - l.vuela / VUELA : 1;
    const sacude = l.vuela === 0 && s.gente[l.de]!.agita > 0 ? Math.sin(t * 34) * 0.16 : 0;
    const tiembla = Math.max(0, va - 0.45) * 0.09;
    g.position.set(
      a.x + (b.x - a.x) * k + Math.sin(t * 61) * tiembla,
      1.32 + Math.sin(k * Math.PI) * 1.5 * (l.vuela > 0 ? 1 : 0) + sacude,
      a.z + (b.z - a.z) * k + Math.cos(t * 53) * tiembla,
    );
    g.rotation.set(l.vuela > 0 ? k * 9 : sacude * 2, t, 0);
    const gorda = 1 + va * va * 0.75;
    g.scale.set(gorda, 1 + va * 0.2, gorda);
    pintura.current?.emissive.setRGB(va * va * (0.5 + 0.5 * Math.sin(t * (4 + va * 22))), 0, 0);
  });
  return (
    <group ref={grupo} visible={false}>
      <mesh castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.5, 20]} />
        <meshLambertMaterial ref={pintura} color={cual ? '#2f6fd0' : '#d8342c'} />
      </mesh>
      <mesh position-y={0.02}>
        <cylinderGeometry args={[0.205, 0.205, 0.15, 20]} />
        <meshLambertMaterial color="#fbf8ee" />
      </mesh>
      {[-0.27, 0.27].map((y) => (
        <mesh key={y} position-y={y}>
          <cylinderGeometry args={[0.16, 0.16, 0.05, 20]} />
          <meshLambertMaterial color="#c3cad2" />
        </mesh>
      ))}
    </group>
  );
}

export function EscenaDeLata() {
  return (
    <>
      <Decorado armar={cocina} />
      <Gente leer={leer} />
      <Lata cual={0} />
      <Lata cual={1} />
      <Efectos<Latas> donde={(s, i) => s.gente[i]!} />
      <Camara centro={[0, 0.5, 0]} medioX={4.4} medioZ={2.5} grados={34} />
    </>
  );
}
