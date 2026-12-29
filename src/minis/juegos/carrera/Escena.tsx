import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import type { Leer } from '../../escena/comunes';
import { cuarto, partidaDe } from '../../escena/ayudas';
import { useMinis } from '../../estado';
import { CHARCOS, SOPLIDOS } from './motor';
import type { Carrera } from './motor';
import { MITAD, PISTA } from './pista';

const oficina = (o: Obra) => {
  cuarto(o, 11, -7.4, '#5b6a55');
  PISTA.forEach((p, k) => {
    const sig = PISTA[(k + 1) % PISTA.length]!;
    const largo = Math.hypot(sig.x - p.x, sig.z - p.z);
    const giro = Math.atan2(p.tx, p.tz);
    // Un pelo más largo, para que en las curvas no se vea el piso.
    o.caja([p.x, 0.004 + (k % 2) * 0.002, p.z], [MITAD * 2, 0.02, largo * 1.9], '#6c7280', [
      0,
      giro,
      0,
    ]);
    for (const lado of [-1, 1])
      o.caja(
        [p.x - p.tz * lado * (MITAD + 0.06), 0.09, p.z + p.tx * lado * (MITAD + 0.06)],
        [0.14, 0.2, largo * 1.35],
        (k >> 1) % 2 ? '#e5372f' : '#f2efe6',
        [0, giro, 0],
      );
  });
  // La largada, a cuadros: la pista va hacia la izquierda.
  const { x, z } = PISTA[0]!;
  for (let f = 0; f < 2; f++)
    for (let c = 0; c < 10; c++)
      o.caja(
        [x + (f - 0.5) * 0.28, 0.024, z + (c - 4.5) * (MITAD / 5)],
        [0.28, 0.012, MITAD / 5],
        (f + c) % 2 ? '#17181b' : '#f2efe6',
      );
  for (const c of CHARCOS) {
    o.cilindro([c.x, 0.028, c.z], c.radio, c.radio, 0.01, '#4a2c18', 18);
    o.cilindro([c.x + 0.4, 0.027, c.z + 0.28], 0.2, 0.2, 0.01, '#4a2c18', 12);
  }
  for (const c of SOPLIDOS)
    for (let k = -1; k <= 1; k++)
      for (const lado of [-1, 1])
        o.caja(
          [
            c.x + Math.sin(c.rumbo) * k * 0.4 + Math.cos(c.rumbo) * lado * 0.2,
            0.03,
            c.z + Math.cos(c.rumbo) * k * 0.4 - Math.sin(c.rumbo) * lado * 0.2,
          ],
          [0.52, 0.012, 0.13],
          '#46d3c8',
          [0, c.rumbo + lado * 0.6, 0],
        );
  // En el medio, los escritorios de los que siguen trabajando.
  for (const lado of [-1, 1]) {
    o.bloque([lado * 5.6, 0, 0.4], [3.4, 0.72, 1.3], '#8a5a34');
    for (const dx of [-0.9, 0.9]) {
      o.bloque([lado * 5.6 + dx, 0.72, 0.2], [0.9, 0.6, 0.08], '#20232b');
      o.caja([lado * 5.6 + dx, 0.74, 0.65], [0.6, 0.04, 0.24], '#e8e4da');
    }
  }
  o.cilindro([0, 0.4, 2], 0.32, 0.26, 0.8, '#8a4b32', 14);
  o.bocha([0, 1.25, 2], [0.65, 0.8, 0.65], '#3d8a4a');
};

const silla = (o: Obra) => {
  o.caja([0, 0.44, 0], [0.52, 0.1, 0.5], '#2a2d36');
  o.caja([0, 0.82, -0.27], [0.48, 0.62, 0.08], '#2a2d36');
  o.cilindro([0, 0.26, 0], 0.04, 0.04, 0.34, '#9aa1ab', 8);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    o.caja([Math.sin(a) * 0.17, 0.1, Math.cos(a) * 0.17], [0.05, 0.05, 0.34], '#9aa1ab', [0, a, 0]);
    o.bocha([Math.sin(a) * 0.33, 0.05, Math.cos(a) * 0.33], 0.055, '#17181b');
  }
};

/** El trompo: gira dos veces mientras patina. */
const giroDe = (trompo: number): number => (trompo / 48) * Math.PI * 4;

const leer: Leer<Carrera> = (s, i, t) => {
  const c = s.gente[i]!;
  const base = { x: c.x, z: c.z, rumbo: c.rumbo + giroDe(c.trompo) };
  const sentado = poseEscena('sit', t);
  if (c.trompo > 0) return { ...base, pose: { ...sentado, gesto: 'asombro', open: true } };
  if (c.llego !== null || (s.fase === 'fin' && s.puestos![i] === 1))
    return { ...base, pose: { ...sentado, lS: [-2.8, 0, 0.3], rS: [-2.8, 0, -0.3], open: true } };
  // Se inclina para el lado de la curva y rema con las piernas.
  const rema = Math.sin(c.andado * 3.2) * Math.min(1, Math.abs(c.rapidez) / 3);
  return {
    ...base,
    pose: {
      ...sentado,
      torso: [0.18, 0, c.dobla * 0.22],
      lK: [1.25 + rema * 0.4],
      rK: [1.25 - rema * 0.4],
      ...(c.envion > 0 ? { gesto: 'furia' as const, open: true } : {}),
    },
  };
};

function Silla({ i }: { i: number }) {
  const grupo = useRef<Group>(null);
  useFrame(() => {
    const c = partidaDe<Carrera>()?.gente[i];
    const { current: g } = grupo;
    if (!g) return;
    g.visible = !!c;
    if (!c) return;
    // Del mismo modo que la gente: apenas por detrás del motor.
    g.position.x += (c.x - g.position.x) * 0.6;
    g.position.z += (c.z - g.position.z) * 0.6;
    g.rotation.y = c.rumbo + giroDe(c.trompo);
  });
  return (
    <group ref={grupo} visible={false}>
      <Decorado armar={silla} />
    </group>
  );
}

export function EscenaDeCarrera() {
  const participantes = useMinis((s) => s.participantes);
  return (
    <>
      <Decorado armar={oficina} />
      <Gente leer={leer} />
      {participantes.map((p, i) => (
        <Silla key={p.id} i={i} />
      ))}
      <Efectos<Carrera> donde={(s, i) => s.gente[i]!} />
      <Camara centro={[0, 0, 0]} medioX={11.8} medioZ={6} grados={56} />
    </>
  );
}
