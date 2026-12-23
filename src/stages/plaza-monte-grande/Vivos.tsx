/**
 * Lo que se mueve en la plaza: las palomas que picotean, las hojas y volantes del piso, la gente de
 * los bancos y el que sale a correr. Con los golpes que hacen temblar todo reacciona cada uno.
 */
import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { PlaneGeometry } from 'three';
import type { Group } from 'three';
import { Fundido } from '../../scenes/Fundido';
import { azar } from '../../scenes/guion/pedazos';
import { leerSismo, saltoPorOnda } from '../../scenes/sismo';
import type { V3 } from '../../scenes/encuadres';
import { MedioCuerpo, Persona, Taco } from '../comun/Persona';
import type { Aspecto } from '../comun/Persona';
import { Sueltos } from '../comun/Sueltos';
import type { Acomodar, Suelto } from '../comun/Sueltos';
import { formaPaloma, saltoDePaloma } from '../comun/palomas';
import { ATLAS } from './atlas';
import { VEREDA } from './medidas';

/** Grupo de gente que pega un saltito cuando le llega la onda, y si no respira apenas. */
export function Asustadizos({ x, z, children }: { x: number; z: number; children: ReactNode }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    const o = g.current;
    if (!o) return;
    o.position.y = saltoPorOnda(leerSismo(), x, z).y * 0.55;
    o.rotation.z = Math.sin(clock.elapsedTime * 1.1 + x) * 0.0022;
  });
  return (
    <group ref={g}>
      <Fundido>{children}</Fundido>
    </group>
  );
}

const LECTORA: Aspecto = {
  ropa: '#2f3340',
  pantalon: '#2b3f5c',
  pelo: '#2a1c15',
  peinado: 'largo',
  bolso: '#7a3b2a',
};
const PIBE_1: Aspecto = {
  piel: '#c98f68',
  ropa: '#8c9096',
  detalle: '#2b2e35',
  pantalon: '#3d5a80',
  pelo: '#1d1613',
  zapatos: '#e6e3da',
};
const PIBE_2: Aspecto = {
  ropa: '#24272d',
  pantalon: '#4a4f57',
  pelo: '#17120f',
  peinado: 'gorro',
  detalle: '#2f6fa8',
  zapatos: '#e6e3da',
};
const PANCHERO: Aspecto = {
  piel: '#d4a07a',
  ropa: '#f1ede2',
  detalle: '#c0282f',
  pantalon: '#3a3d42',
  pelo: '#6b6258',
  barba: true,
  peinado: 'gorro',
};
const CORREDORA: Aspecto = {
  ropa: '#e0447a',
  pantalon: '#23262d',
  pelo: '#5a3a22',
  peinado: 'rodete',
  zapatos: '#f0ede4',
};

/** Da la vuelta a la plaza trotando, de una punta a la otra. */
function Corredora() {
  const todo = useRef<Group>(null);
  const piernas = useRef<(Group | null)[]>([]);
  useFrame(({ clock }) => {
    const o = todo.current;
    if (!o) return;
    const t = clock.elapsedTime;
    const ida = 27;
    const k = (t % (ida * 2)) / ida;
    const vuelve = k >= 1;
    const x = -21 + 42 * (vuelve ? 2 - k : k);
    o.position.set(x, 0.14 + Math.abs(Math.sin(t * 8)) * 0.06, vuelve ? -16.9 : -6.45);
    o.rotation.y = vuelve ? -Math.PI / 2 : Math.PI / 2;
    piernas.current.forEach((p, i) => p?.rotation.set(Math.sin(t * 8 + i * Math.PI) * 0.8, 0, 0));
  });
  return (
    <group ref={todo}>
      <Fundido>
        <group position-y={0.86} rotation-x={0.12}>
          <MedioCuerpo a={CORREDORA} pose="brazos-cruzados" />
        </group>
      </Fundido>
      {[-0.09, 0.09].map((x, i) => (
        <group
          key={x}
          position={[x, 0.86, 0]}
          ref={(p) => {
            piernas.current[i] = p;
          }}
        >
          <Fundido>
            <Taco tam={[0.15, 0.8, 0.16]} pos={[0, -0.39, 0]} color={CORREDORA.pantalon} />
            <Taco tam={[0.12, 0.09, 0.26]} pos={[0, -0.81, 0.04]} color={CORREDORA.zapatos!} />
          </Fundido>
        </group>
      ))}
    </group>
  );
}

const HOJAS: readonly Suelto[] = (() => {
  const r = azar(71);
  const tonos = ['#b8923e', '#9a6b2f', '#c7b04a', '#8d8a3c'];
  return Array.from({ length: 170 }, (_, i) => {
    // Se juntan contra el cordón; el resto, por la calle y la vereda.
    const lugar = i % 5;
    const z =
      lugar < 2 ? -3.18 + r() * r() * 1.4 : lugar < 4 ? -0.8 + (r() - 0.5) * 4.2 : -3.6 - r() * 3.2;
    return {
      x: (r() - 0.5) * 26,
      z,
      giro: r() * Math.PI,
      escala: 0.7 + r() * 0.9,
      color: tonos[i % tonos.length]!,
      piso: (z < -3.3 ? VEREDA : 0) + 0.008 + (i % 9) * 0.0006,
    };
  });
})();

const VOLANTES: readonly Suelto[] = (() => {
  const r = azar(29);
  return Array.from({ length: 13 }, (_, i) => ({
    x: (r() - 0.5) * 12,
    z: i % 3 ? -0.9 - r() * 2 : 1.1 + r() * 1.2,
    giro: r() * Math.PI * 2,
    escala: 1,
    piso: 0.014 + i * 0.0005,
  }));
})();

const PALOMAS: readonly Suelto[] = (() => {
  const r = azar(83);
  const tonos = ['#8d95a3', '#7c8492', '#c9c5bc', '#9aa1ad'];
  return Array.from({ length: 26 }, (_, i) => {
    // Bandada al lado del carrito, otra en el medio de la vereda y algunas en la copa del tanque.
    const [x, z, piso] =
      i < 10
        ? [-4.9 + (r() - 0.5) * 2.6, -4.9 + (r() - 0.5) * 1.9, VEREDA]
        : i < 20
          ? [0.6 + (r() - 0.5) * 3.4, -5.6 + (r() - 0.5) * 1.9, VEREDA]
          : [0.2 + Math.sin(i * 1.3) * 3.5, -19.6 + Math.cos(i * 1.3) * 3.5, 9.52];
    return { x, z, piso, giro: r() * 7, escala: 1, color: tonos[i % tonos.length]! };
  });
})();

const hoja: Acomodar = (o, s, _i, sismo) => {
  const { y, k } = saltoPorOnda(sismo, s.x, s.z);
  o.position.set(s.x, s.piso + y * 1.5, s.z);
  o.rotation.set(-Math.PI / 2 + k * Math.PI * 4, k * Math.sin(k * 14), s.giro + k * 3);
};
const volante: Acomodar = (o, s, _i, sismo) => {
  const { y, k } = saltoPorOnda(sismo, s.x, s.z);
  o.position.set(s.x, s.piso + y, s.z);
  o.rotation.set(-Math.PI / 2 + k * Math.PI * 2, k * Math.sin(k * 9) * 0.7, s.giro);
};

export function Vivos({ sueltos }: { sueltos: boolean }) {
  const hojita = useMemo(() => new PlaneGeometry(0.1, 0.075), []);
  const papel = useMemo(() => ATLAS.planoDe('volante', 0.2, 0.28), []);
  useEffect(
    () => () => {
      hojita.dispose();
      papel.dispose();
    },
    [hojita, papel],
  );
  const pies: V3 = [0, 0.02, 0];
  return (
    <>
      <Sueltos lista={HOJAS} geometria={hojita} acomodar={hoja} />
      {sueltos && (
        <Sueltos lista={VOLANTES} geometria={papel} acomodar={volante} textura={ATLAS.textura()} />
      )}
      <Sueltos lista={PALOMAS} geometria={formaPaloma()} acomodar={saltoDePaloma} />
      <Asustadizos x={0} z={-7}>
        <group position={[-6.2, 0.18, -7.5]} rotation-y={0.12}>
          <Persona a={LECTORA} pos={pies} sentado pose="celular" />
        </group>
        <group position={[3.1, 0.18, -7.6]} rotation-y={-0.1}>
          <Persona a={PIBE_1} pos={[-0.42, 0.02, 0]} sentado pose="charla" mira={0.5} />
          <Persona a={PIBE_2} pos={[0.38, 0.02, 0]} sentado pose="mate" mira={-0.4} />
        </group>
        <Persona a={PANCHERO} pos={[-7.5, VEREDA, -6]} pose="brazos-cruzados" mira={0.3} />
      </Asustadizos>
      <Corredora />
    </>
  );
}
