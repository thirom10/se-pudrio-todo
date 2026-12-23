/**
 * Todo lo que tiene alto del lado de la cámara de la pelea: el kiosco y las casas de enfrente, la
 * parada, los árboles, los cables con zapatillas, el contenedor y los autos. En la pelea está
 * oculto, porque la taparía; se ve en los X-ray.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, CylinderGeometry } from 'three';
import type { Group } from 'three';
import { Fundido } from '../../scenes/Fundido';
import { bloque, unir } from '../../scenes/geometria';
import type { Pieza } from '../../scenes/geometria';
import { leerSismo } from '../../scenes/sismo';
import { Arbol } from './Arbol';
import { Caja } from '../comun/Caja';
import { Enfrente } from './Enfrente';
import { Pintado } from './Pintado';
import type { Plano } from './Pintado';

const FIERRO = '#4b545c';

/** Mirando a la pelea (−z). */
const MIRA = Math.PI;
const PARADA = { x: -5.4, z: 4.25 };

const CARTELES: readonly Plano[] = [
  {
    dibujo: 'parada',
    pos: [PARADA.x + 2.1, 2.32, PARADA.z - 0.44],
    tam: [0.62, 0.88],
    giro: [0, MIRA, 0],
  },
  {
    dibujo: 'mesas',
    pos: [PARADA.x - 0.7, 1.45, PARADA.z + 0.5],
    tam: [0.6, 0.77],
    giro: [0, MIRA, 0.05],
  },
];
const CALCOS: readonly Plano[] = [
  { dibujo: 'despacio', pos: [5.2, 2.45, 4.66], tam: [1, 1], giro: [0, MIRA, 0] },
  { dibujo: 'basura', pos: [-9.4, 0.82, 3.69], tam: [1.5, 0.42], giro: [0, MIRA, 0] },
  { dibujo: 'mancha', pos: [-9.4, 0.006, 4.2], tam: [3, 2.2], giro: [-Math.PI / 2, 0, 0] },
];

function Parada() {
  return (
    <group position={[PARADA.x, 0, PARADA.z]}>
      <Caja pos={[0, 2.5, 0]} tam={[3.4, 0.09, 1.5]} color="#2b5e95" sombra />
      <Caja pos={[0, 1.45, 0.6]} tam={[3.1, 1.7, 0.04]} color="#8fa9b3" />
      {[-1.55, 1.55].flatMap((x) =>
        [-0.6, 0.6].map((z) => (
          <Caja key={`${x}${z}`} pos={[x, 1.25, z]} tam={[0.08, 2.5, 0.08]} color={FIERRO} />
        )),
      )}
      <Caja pos={[0, 0.48, 0.28]} tam={[2.3, 0.06, 0.42]} color="#b98a52" sombra />
      {[-0.9, 0.9].map((x) => (
        <Caja key={x} pos={[x, 0.23, 0.28]} tam={[0.07, 0.46, 0.36]} color={FIERRO} />
      ))}
      <Caja pos={[2.1, 1.35, -0.38]} tam={[0.07, 2.7, 0.07]} color={FIERRO} />
      <Caja pos={[2.1, 2.32, -0.41]} tam={[0.68, 0.94, 0.05]} color="#173f73" />
    </group>
  );
}

/** Auto cuadrado de los ochenta con una puerta de otro color. */
function Auto({ x, z }: { x: number; z: number }) {
  const rueda = unir('escuela-ruedas', () =>
    [-1.25, 1.25].flatMap((rx) =>
      [-0.72, 0.72].map((rz) => ({
        g: new CylinderGeometry(0.32, 0.32, 0.2, 16),
        pos: [rx, 0.32, rz] as const,
        rot: [Math.PI / 2, 0, 0] as const,
      })),
    ),
  );
  return (
    <group position={[x, -0.15, z]}>
      <mesh geometry={bloque(4, 0.62, 1.62, 0.07)} position-y={0.62}>
        <meshLambertMaterial color="#6f8fa3" />
      </mesh>
      <mesh geometry={bloque(2.15, 0.56, 1.44, 0.08)} position={[0.1, 1.16, 0]}>
        <meshLambertMaterial color="#6f8fa3" />
      </mesh>
      <Caja pos={[0.1, 1.17, 0]} tam={[1.9, 0.36, 1.47]} color="#2c363c" />
      <Caja pos={[0.1, 1.17, 0]} tam={[2.18, 0.34, 1.26]} color="#2c363c" />
      <Caja pos={[0.12, 1.16, 0]} tam={[0.08, 0.42, 1.48]} color="#6f8fa3" />
      <Caja pos={[-0.42, 0.66, -0.8]} tam={[0.98, 0.52, 0.05]} color="#b0452f" />
      <Caja pos={[0, 0.42, 0]} tam={[4.14, 0.13, 1.66]} color="#2b2e30" />
      {[-0.55, 0.55].map((l) => (
        <group key={l}>
          <Caja pos={[-2, 0.7, l]} tam={[0.04, 0.17, 0.3]} color="#f0ead0" />
          <Caja pos={[2, 0.7, l]} tam={[0.04, 0.17, 0.3]} color="#b3262e" />
        </group>
      ))}
      <mesh geometry={rueda}>
        <meshLambertMaterial color="#1d1f21" />
      </mesh>
    </group>
  );
}

/** Línea de los postes de luz, al borde de la vereda. */
const POSTES = 4.95;

/** Altura del cable a `x` metros del medio: cuelga entre los dos postes. */
const cuelga = (x: number) => 5.1 + 0.55 * (x / 9.5) ** 2;

function Cables() {
  const cable = unir('escuela-cables', () => {
    const piezas: Pieza[] = [];
    for (const [dy, dz] of [
      [0, 0],
      [0.32, 0.18],
    ] as const)
      for (let i = 0; i < 16; i++) {
        const [a, b] = [-9.5 + (i * 19) / 16, -9.5 + ((i + 1) * 19) / 16];
        const [ya, yb] = [cuelga(a), cuelga(b)];
        piezas.push({
          g: new BoxGeometry(Math.hypot(b - a, yb - ya) + 0.02, 0.025, 0.025),
          pos: [(a + b) / 2, (ya + yb) / 2 + dy, POSTES + dz],
          rot: [0, 0, Math.atan2(yb - ya, b - a)],
        });
      }
    return piezas;
  });
  return (
    <>
      <mesh geometry={cable}>
        <meshLambertMaterial color="#26282a" />
      </mesh>
      {[-9.5, 9.5].map((x) => (
        <group key={x}>
          <mesh position={[x, 3, POSTES]} castShadow>
            <cylinderGeometry args={[0.1, 0.15, 6, 10]} />
            <meshLambertMaterial color="#7b6a55" />
          </mesh>
          <Caja pos={[x, 5.75, POSTES]} tam={[0.12, 0.1, 1]} color="#5f5140" />
        </group>
      ))}
    </>
  );
}

/** Las zapatillas colgadas del cable, que se hamacan solas y más con los golpes. */
function Zapatillas({ x }: { x: number }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    const f = Math.min(1.5, leerSismo().fuerza);
    const t = clock.elapsedTime;
    g.current?.rotation.set(
      Math.sin(t * 1.7) * 0.1,
      0,
      Math.sin(t * (1.3 + f * 5)) * (0.08 + f * 0.6),
    );
  });
  return (
    <group ref={g} position={[x, cuelga(x), POSTES]}>
      <Fundido>
        {[-0.07, 0.07].map((dx, i) => (
          <group key={dx} position-x={dx}>
            <Caja pos={[0, -0.22, 0]} tam={[0.012, 0.44, 0.012]} color="#e8e4da" />
            <mesh geometry={bloque(0.12, 0.12, 0.3, 0.04)} position={[0, -0.5 - i * 0.1, 0.03]}>
              <meshLambertMaterial color="#b3262e" />
            </mesh>
            <Caja pos={[0, -0.56 - i * 0.1, 0.03]} tam={[0.13, 0.035, 0.31]} color="#efece2" />
          </group>
        ))}
      </Fundido>
    </group>
  );
}

export default function FrenteEscuela() {
  return (
    <group>
      <Enfrente />
      <Fundido>
        <Parada />
        <Auto x={-8.6} z={8.2} />
        <Auto x={11.5} z={8.2} />
        <Cables />
        <Arbol pos={[-12.4, 0, 4.2]} escala={0.95} />
        <Arbol pos={[8, 0, 4.2]} escala={1.02} giro={2} />
        {/* Cartel de la escuela y contenedor */}
        <Caja pos={[5.2, 1.3, 4.7]} tam={[0.06, 2.6, 0.06]} color="#9aa0a4" />
        <mesh geometry={bloque(1.9, 1.05, 1, 0.06)} position={[-9.4, 0.66, 4.22]} castShadow>
          <meshLambertMaterial color="#3a4a42" />
        </mesh>
        <mesh geometry={bloque(2, 0.16, 1.1, 0.05)} position={[-9.4, 1.26, 4.26]} rotation-x={0.08}>
          <meshLambertMaterial color="#2a362f" />
        </mesh>
        {[-0.75, 0.75].map((x) => (
          <mesh key={x} position={[-9.4 + x, 0.08, 3.9]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.08, 0.08, 0.08, 10]} />
            <meshLambertMaterial color="#1d1f21" />
          </mesh>
        ))}
      </Fundido>
      <Pintado planos={CARTELES} />
      <Pintado planos={CALCOS} tipo="calco" />
      <Zapatillas x={3} />
    </group>
  );
}
