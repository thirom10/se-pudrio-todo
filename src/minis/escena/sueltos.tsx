/** Lo que hay tirado en la sala y en el podio para agarrar y lanzar. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { Obra } from '../../carreras/escena/obra';
import { useMinis } from '../estado';
import type { TipoSuelto } from '../motor/patio';
import { Decorado } from './comunes';

/** Parados en el piso: `y` 0 es donde apoyan. */
const MODELOS: Readonly<Record<TipoSuelto, (o: Obra) => void>> = {
  taza: (o) => {
    o.cilindro([0, 0.14, 0], 0.14, 0.12, 0.28, '#e5372f', 16);
    o.cilindro([0, 0.275, 0], 0.115, 0.115, 0.02, '#3a2114', 16);
    o.caja([0.18, 0.15, 0], [0.09, 0.15, 0.05], '#e5372f');
  },
  pelota: (o) => {
    o.bocha([0, 0.24, 0], 0.24, '#ff7b39');
    o.caja([0, 0.24, 0], [0.49, 0.03, 0.03], '#22242b');
    o.caja([0, 0.24, 0], [0.03, 0.49, 0.03], '#22242b');
    o.caja([0, 0.24, 0], [0.03, 0.03, 0.49], '#22242b');
  },
  teclado: (o) => {
    o.caja([0, 0.04, 0], [0.85, 0.07, 0.32], '#2a2d36');
    for (let f = 0; f < 3; f++)
      for (let c = 0; c < 9; c++)
        o.caja([(c - 4) * 0.087, 0.085, (f - 1) * 0.088], [0.066, 0.03, 0.066], '#e9e4d8');
  },
  caja: (o) => {
    o.bloque([0, 0, 0], [0.62, 0.46, 0.5], '#c99a5b');
    o.caja([0, 0.462, 0], [0.1, 0.01, 0.51], '#e6cf9c');
    o.caja([0, 0.3, 0.252], [0.24, 0.12, 0.01], '#f4efe4');
  },
  maceta: (o) => {
    o.cilindro([0, 0.17, 0], 0.26, 0.19, 0.34, '#b5532f', 14);
    o.cilindro([0, 0.32, 0], 0.28, 0.28, 0.06, '#c96a42', 14);
    o.bocha([0, 0.6, 0], [0.32, 0.36, 0.32], '#46a354');
    o.bocha([0.14, 0.82, 0.06], [0.18, 0.2, 0.18], '#5cbb69');
  },
  silla: (o) => {
    o.cilindro([0, 0.24, 0], 0.045, 0.045, 0.38, '#3a3d46', 10);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      o.caja([Math.sin(a) * 0.17, 0.05, Math.cos(a) * 0.17], [0.07, 0.06, 0.34], '#3a3d46', [
        0,
        a,
        0,
      ]);
    }
    o.caja([0, 0.47, 0], [0.58, 0.1, 0.56], '#3b7dd8');
    o.caja([0, 0.86, -0.27], [0.54, 0.62, 0.09], '#3b7dd8');
  },
};
/** Alrededor de dónde da vueltas en el aire. */
const MEDIO: Readonly<Record<TipoSuelto, number>> = {
  taza: 0.14,
  pelota: 0.24,
  teclado: 0.05,
  caja: 0.23,
  maceta: 0.4,
  silla: 0.5,
};

function Uno({ cual, tipo }: { cual: number; tipo: TipoSuelto }) {
  const grupo = useRef<Group>(null);
  useFrame(() => {
    const s = useMinis.getState().patio.sueltos[cual];
    if (!s || !grupo.current) return;
    grupo.current.position.set(s.x, s.y + MEDIO[tipo], s.z);
    grupo.current.rotation.set(s.vuelta, s.rumbo, 0, 'YXZ');
  });
  return (
    <group ref={grupo}>
      <group position-y={-MEDIO[tipo]}>
        <Decorado armar={MODELOS[tipo]} />
      </group>
    </group>
  );
}

export function Sueltos() {
  const sueltos = useMinis((s) => s.patio.sueltos);
  return sueltos.map((s, k) => <Uno key={k} cual={k} tipo={s.tipo} />);
}
