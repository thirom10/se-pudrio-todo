/** Jacarandá en flor: tronco que se abre y copa de bochas lilas. Va adentro de un `Fundido`. */
import { CylinderGeometry, IcosahedronGeometry } from 'three';
import { unaVez, unir } from '../../scenes/geometria';
import type { V3 } from '../../scenes/encuadres';

const RAMAS: readonly { pos: V3; rot: V3; largo: number }[] = [
  { pos: [0.34, 2.75, 0.05], rot: [0.1, 0, -0.62], largo: 1.5 },
  { pos: [-0.36, 2.7, -0.1], rot: [-0.2, 0, 0.66], largo: 1.4 },
  { pos: [0.02, 2.9, 0.3], rot: [0.55, 0, 0.05], largo: 1.4 },
];
const BOCHAS: readonly { pos: V3; radio: number; tono: number }[] = [
  { pos: [0, 4.3, 0], radio: 0.98, tono: 0 },
  { pos: [1.05, 3.85, 0.15], radio: 0.74, tono: 1 },
  { pos: [-1.1, 3.8, -0.2], radio: 0.78, tono: 2 },
  { pos: [0.2, 3.7, 1.05], radio: 0.72, tono: 1 },
  { pos: [-0.15, 3.8, -1.1], radio: 0.7, tono: 3 },
  { pos: [0.8, 4.65, -0.6], radio: 0.62, tono: 2 },
  { pos: [-0.8, 4.7, 0.55], radio: 0.64, tono: 1 },
  { pos: [1.55, 4.2, 0.75], radio: 0.44, tono: 0 },
  { pos: [-1.6, 4.25, 0.5], radio: 0.46, tono: 3 },
  { pos: [-0.85, 3.45, 0.95], radio: 0.42, tono: 0 },
  { pos: [0.95, 3.4, -0.85], radio: 0.44, tono: 1 },
  { pos: [0.1, 5.05, 0.1], radio: 0.56, tono: 1 },
];
/** Tres lilas y un verde: en flor le queda alguna hoja. */
const LILAS = ['#a685c6', '#bb9fd6', '#9474b6', '#7d8a63'];

const madera = () =>
  unir('escuela-arbol', () => [
    { g: new CylinderGeometry(0.13, 0.2, 2.4, 9), pos: [0, 1.2, 0] },
    ...RAMAS.map(({ pos, rot, largo }) => ({
      g: new CylinderGeometry(0.05, 0.1, largo, 7),
      pos,
      rot,
    })),
  ]);
const bocha = () =>
  unaVez('escuela-bocha', () => {
    const g = new IcosahedronGeometry(1, 1);
    // Caras planas: parece follaje y no un globo.
    g.computeVertexNormals();
    return g;
  });

const VERDES = ['#5f7f45', '#73924f', '#4d6b3a', '#86a05c'];

export function Arbol({
  pos,
  escala = 1,
  giro = 0,
  verde = false,
}: {
  pos: V3;
  escala?: number;
  giro?: number;
  /** Sin flor: el de la puerta de la escuela. */
  verde?: boolean;
}) {
  return (
    <group position={pos} scale={escala} rotation-y={giro}>
      <mesh geometry={madera()} castShadow>
        <meshLambertMaterial color="#5f4a3a" />
      </mesh>
      {BOCHAS.map((b, i) => (
        <mesh
          key={i}
          geometry={bocha()}
          position={b.pos}
          rotation={[i, i * 1.7, 0]}
          scale={[b.radio, b.radio * 0.78, b.radio]}
          castShadow
        >
          <meshLambertMaterial color={(verde ? VERDES : LILAS)[b.tono]!} />
        </mesh>
      ))}
      {/* Cantero */}
      <mesh position-y={0.03}>
        <boxGeometry args={[1.1, 0.06, 1.1]} />
        <meshLambertMaterial color="#5a4632" />
      </mesh>
    </group>
  );
}
