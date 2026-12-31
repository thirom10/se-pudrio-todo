/** Lo de Monte Grande que lleva dibujo, alumbra o se mueve: el tanque, el tren, el molino y el avión. */
import { useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { V3 } from '../../../scenes/encuadres';
import { Pintado } from '../../../stages/comun/Pintado';
import type { Plano } from '../../../stages/comun/Pintado';
import { ATLAS } from '../../../stages/plaza-monte-grande/atlas';
import type { Dibujado } from '../../../stages/plaza-monte-grande/atlas';
import { Tanque, TanqueLiso } from '../../../stages/plaza-monte-grande/Tanque';
import { TANQUE as EN_LA_PELEA } from '../../../stages/plaza-monte-grande/medidas';
import { Bandera } from '../../escena/Bandera';
import { Carteles } from '../../escena/Carteles';
import { PISO } from '../../escena/cinta';
import { Luces } from '../../escena/Luces';
import { Obra } from '../../escena/obra';
import { MATE } from '../../escena/mate';
import { Terreno } from '../../escena/terreno';
import type { Pista } from '../../motor/tipos';
import { localesDeAlem, lucesDeAlem } from './alem';
import { ATLAS_MONTE_GRANDE, CARTELES_MONTE_GRANDE, LOCALES } from './carteles';
import type { DibujoDeMonteGrande } from './carteles';
import { ESTACION, LOCAL, MOLINO, TANQUE, VIA } from './lugares';

const DE_COSTADO: V3 = [0, Math.PI / 2, 0];
const enLaPared = (
  dibujo: Dibujado,
  k: number,
  y: number,
  tam: [number, number],
  sale: number,
) => ({
  dibujo,
  pos: [ESTACION.x + sale, PISO + y, ESTACION.z - k] as V3,
  tam,
  giro: DE_COSTADO,
});
const DE_LA_ESTACION: readonly Plano<Dibujado>[] = [
  enLaPared('estacion', 0, 6.9, [11.2, 2.28], -0.26),
  enLaPared('bicicletero', -16.5, 2.4, [25, 3.5], -0.36),
  enLaPared('bicicletero', 16.5, 2.4, [25, 3.5], -0.36),
  enLaPared('papeles', -2.2, 1.9, [1.5, 1.5], 0.42),
];
const LED: readonly Plano<Dibujado>[] = [
  enLaPared('led', -17, 5.7, [6.6, 1.3], 0.34),
  enLaPared('led', 17, 5.7, [6.6, 1.3], 0.34),
];

const luces = (o: Obra, pista: Pista) => lucesDeAlem(o, pista, new Terreno(pista));

export function ExtrasMonteGrande({ pista }: { pista: Pista }) {
  const marquesinas = useMemo((): Plano<DibujoDeMonteGrande>[] => {
    const t = new Terreno(pista);
    return localesDeAlem().map(({ s, lado, cual }) => {
      const { x, z, giro } = t.costado(s, lado, LOCAL.lejos);
      return {
        dibujo: LOCALES[cual]!,
        pos: [x - Math.sin(giro) * 0.22, PISO + 4, z - Math.cos(giro) * 0.22],
        tam: [6.2, 1.6],
        giro: [0, giro, 0],
      };
    });
  }, [pista]);
  const k = TANQUE.escala / EN_LA_PELEA.escala;
  return (
    <>
      <Carteles
        atlas={ATLAS_MONTE_GRANDE}
        pista={pista}
        carteles={CARTELES_MONTE_GRANDE}
        largada="largada"
      />
      <Pintado atlas={ATLAS_MONTE_GRANDE} planos={marquesinas} tipo="luz" />
      <Pintado atlas={ATLAS} planos={DE_LA_ESTACION} />
      <Pintado atlas={ATLAS} planos={LED} tipo="luz" />
      {/* El mismo de las peleas, corrido a su lugar y a escala real. */}
      <group position={[TANQUE.x, PISO, TANQUE.z]} rotation-y={-Math.PI / 2} scale={k}>
        <group position={[-EN_LA_PELEA.x, 0, -EN_LA_PELEA.z]}>
          <Tanque />
          <TanqueLiso />
        </group>
      </group>
      <Bandera pos={[TANQUE.x - 18, PISO, TANQUE.z - 12]} alto={12} ancho={5} giro={0.4} />
      <Luces pista={pista} armar={luces} />
      <Tren x={VIA.x} sentido={1} desfase={0} />
      <Tren x={VIA.x - VIA.separacion} sentido={-1} desfase={11} />
      <Aspas />
      <Avion />
    </>
  );
}

/** Piezas lisas en una sola malla, para lo que se mueve entero. */
function Pieza({ armar, encendida = false }: { armar: (o: Obra) => void; encendida?: boolean }) {
  const g = useMemo(() => {
    const o = new Obra();
    armar(o);
    return o.una();
  }, [armar]);
  return encendida ? (
    <mesh geometry={g}>
      <meshBasicMaterial vertexColors />
    </mesh>
  ) : (
    <mesh geometry={g} material={MATE} castShadow />
  );
}

const COCHE = 19;
const COCHES = [-2, -1, 0, 1, 2];

/** Formación eléctrica celeste y blanca, con la trompa amarilla. */
function formacion(o: Obra): void {
  for (const n of COCHES)
    o.en([0, 0, n * (COCHE + 0.6)], 0, () => {
      o.caja([0, 2.5, 0], [2.9, 2.7, COCHE], '#eef0f1');
      o.caja([0, 1.35, 0], [2.94, 0.6, COCHE + 0.04], '#2f7fc1');
      o.caja([0, 3.95, 0], [2.5, 0.24, COCHE - 0.4], '#8f969b');
      o.caja([0, 0.7, 0], [2.3, 0.7, COCHE - 1.4], '#26292c');
      for (const k of [-6.4, 0, 6.4]) o.caja([0, 2.2, k], [2.98, 2.1, 1.5], '#b9c0c6');
    });
  const punta = 2.5 * (COCHE + 0.6) - 0.2;
  for (const s of [1, -1]) {
    o.caja([0, 1.5, s * punta], [2.8, 0.9, 0.3], '#f0b429');
    o.caja([0, 3, s * punta], [2.5, 1.2, 0.3], '#26333b');
  }
}
function ventanillas(o: Obra): void {
  for (const n of COCHES)
    for (const k of [-8.3, -4.4, -2.2, 2.2, 4.4, 8.3])
      o.caja([0, 2.85, n * (COCHE + 0.6) + k], [2.97, 0.95, 1.5], '#ffe6ad');
  for (const s of [1, -1])
    for (const x of [-0.95, 0.95])
      o.bocha([x, 1.55, s * (2.5 * (COCHE + 0.6) + 0.02)], 0.17, '#fff8dc', 0);
}

/** Cada tanto pasa uno; el resto del tiempo está demorado. */
function Tren({ x, sentido, desfase }: { x: number; sentido: 1 | -1; desfase: number }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = (clock.elapsedTime + desfase) % 24;
    g.current.position.z = sentido * (t * 34 - 390);
  });
  return (
    <group ref={g} position={[x, PISO + 0.4, -sentido * 390]}>
      <Pieza armar={formacion} />
      <Pieza armar={ventanillas} encendida />
    </group>
  );
}

function Gira({ children, pos }: { children: ReactNode; pos: V3 }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.z = clock.elapsedTime * 1.7;
  });
  return (
    <group position={pos} rotation-y={-Math.PI / 2}>
      <group ref={g}>{children}</group>
    </group>
  );
}
function rueda(o: Obra): void {
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    o.caja(
      [Math.cos(a) * 1.35, Math.sin(a) * 1.35, 0],
      [1.5, 0.42, 0.05],
      i % 7 ? '#d6dadd' : '#c5231d',
      [0.4, 0, a],
    );
  }
  o.bocha([0, 0, 0.1], 0.28, '#6d7278', 0);
}
const Aspas = () => (
  <Gira pos={[MOLINO[0] - 0.8, MOLINO[1] + 10.4, MOLINO[2]]}>
    <Pieza armar={rueda} />
  </Gira>
);

function avion(o: Obra): void {
  o.cilindro([0, 0, 0], 1.9, 1.9, 26, '#f4f6f8', 14, [Math.PI / 2, 0, 0]);
  o.esfera([0, 0, 13], [1.9, 1.9, 3.4], '#f4f6f8');
  o.cono([0, 0.5, -16], 1.9, 7, '#f4f6f8', 14, [-Math.PI / 2, 0, 0]);
  o.caja([0, 0.2, 0], [3.86, 0.5, 25], '#74b2e2');
  for (const s of [1, -1]) {
    o.caja([s * 8.5, -0.6, -1.5], [15, 0.3, 3.6], '#dfe4e8', [0, s * 0.42, s * 0.06]);
    o.caja([s * 3.4, 0.9, -16.4], [6, 0.24, 2], '#dfe4e8', [0, s * 0.42, 0]);
    o.cilindro([s * 6, -1.7, 1.4], 0.95, 0.85, 3.4, '#2f5f9a', 12, [Math.PI / 2, 0, 0]);
  }
  o.caja([0, 3.6, -16.6], [0.34, 5.6, 3.4], '#74b2e2', [-0.4, 0, 0]);
}

/** El que baja a Ezeiza, por arriba de la colonia y de la plaza. */
function Avion() {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = (clock.elapsedTime + 4) % 30;
    g.current.position.set(420 - t * 32, 92 - t * 1.5, -130 + t * 9);
  });
  return (
    <group ref={g} position={[420, 92, -130]} rotation={[0.05, -1.3, 0]}>
      <Pieza armar={avion} />
    </group>
  );
}
