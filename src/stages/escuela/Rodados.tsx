/** Bicis y motos estacionadas en la puerta. Van adentro de un `Fundido`. */
import { BoxGeometry, CylinderGeometry, TorusGeometry } from 'three';
import { unir } from '../../scenes/geometria';
import type { Pieza } from '../../scenes/geometria';
import type { V3 } from '../../scenes/encuadres';

/** Caño entre dos puntos del plano de la bici (x, y). */
function cano(x0: number, y0: number, x1: number, y1: number, r = 0.016, z = 0): Pieza {
  const largo = Math.hypot(x1 - x0, y1 - y0);
  return {
    g: new CylinderGeometry(r, r, largo, 6),
    pos: [(x0 + x1) / 2, (y0 + y1) / 2, z],
    rot: [0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2],
  };
}
const rueda = (x: number, radio: number, grosor: number): Pieza => ({
  g: new TorusGeometry(radio - grosor, grosor, 6, 20),
  pos: [x, radio, 0],
});

const cuadroBici = () =>
  unir('escuela-bici', () => [
    cano(-0.5, 0.33, -0.12, 0.3),
    cano(-0.5, 0.33, -0.22, 0.72),
    cano(-0.12, 0.3, -0.26, 0.84),
    cano(-0.12, 0.3, 0.34, 0.74),
    cano(-0.22, 0.72, 0.34, 0.78),
    cano(0.5, 0.33, 0.32, 0.9),
  ]);
const negroBici = () =>
  unir('escuela-bici-negro', () => [
    rueda(-0.5, 0.33, 0.022),
    rueda(0.5, 0.33, 0.022),
    { g: new BoxGeometry(0.24, 0.05, 0.13), pos: [-0.27, 0.87, 0] },
    {
      g: new CylinderGeometry(0.015, 0.015, 0.5, 6),
      pos: [0.31, 0.93, 0],
      rot: [Math.PI / 2, 0, 0],
    },
    {
      g: new CylinderGeometry(0.07, 0.07, 0.02, 12),
      pos: [-0.12, 0.3, 0.03],
      rot: [Math.PI / 2, 0, 0],
    },
    // Rayos
    ...[-0.5, 0.5].flatMap((x) =>
      [0, 1, 2].map((i) => ({
        g: new BoxGeometry(0.58, 0.007, 0.007),
        pos: [x, 0.33, 0] as const,
        rot: [0, 0, (i * Math.PI) / 3] as const,
      })),
    ),
  ]);

export function Bici({ pos, giro, color }: { pos: V3; giro: V3; color: string }) {
  return (
    <group position={pos} rotation={giro}>
      <mesh geometry={cuadroBici()} castShadow>
        <meshLambertMaterial color={color} />
      </mesh>
      <mesh geometry={negroBici()} castShadow>
        <meshLambertMaterial color="#22252a" />
      </mesh>
    </group>
  );
}

const negroMoto = () =>
  unir('escuela-moto-negro', () => [
    rueda(-0.62, 0.31, 0.055),
    rueda(0.64, 0.31, 0.05),
    { g: new BoxGeometry(0.72, 0.1, 0.24), pos: [-0.3, 0.8, 0], rot: [0, 0, -0.06] },
    { g: new BoxGeometry(0.42, 0.32, 0.26), pos: [0, 0.42, 0] },
    {
      g: new CylinderGeometry(0.02, 0.02, 0.66, 8),
      pos: [0.42, 1.03, 0],
      rot: [Math.PI / 2, 0, 0],
    },
    { g: new BoxGeometry(0.34, 0.03, 0.14), pos: [-0.66, 0.66, 0], rot: [0, 0, 0.3] },
    ...[-0.26, 0.26].map((z) => ({
      g: new BoxGeometry(0.02, 0.1, 0.14),
      pos: [0.4, 1.2, z] as const,
    })),
    ...[-0.26, 0.26].map((z) => cano(0.42, 1.03, 0.4, 1.2, 0.008, z)),
  ]);
const metalMoto = () =>
  unir('escuela-moto-metal', () => [
    cano(0.64, 0.31, 0.42, 1.03, 0.026, 0.08),
    cano(0.64, 0.31, 0.42, 1.03, 0.026, -0.08),
    cano(-0.62, 0.31, -0.02, 0.36, 0.022, 0.1),
    cano(-0.78, 0.3, 0.1, 0.24, 0.042, 0.17),
    {
      g: new CylinderGeometry(0.09, 0.09, 0.09, 14),
      pos: [0.54, 0.86, 0],
      rot: [0, 0, Math.PI / 2],
    },
  ]);

export function Moto({ pos, giro, color }: { pos: V3; giro: V3; color: string }) {
  return (
    <group position={pos} rotation={giro}>
      <mesh geometry={negroMoto()} castShadow>
        <meshLambertMaterial color="#1c1e22" />
      </mesh>
      <mesh geometry={metalMoto()} castShadow>
        <meshLambertMaterial color="#9a9ea3" />
      </mesh>
      <mesh position={[0.2, 0.8, 0]} rotation-z={-0.12} castShadow>
        <boxGeometry args={[0.44, 0.2, 0.22]} />
        <meshLambertMaterial color={color} />
      </mesh>
      <mesh position={[-0.68, 0.79, 0]}>
        <boxGeometry args={[0.07, 0.09, 0.16]} />
        <meshLambertMaterial color="#c0241c" />
      </mesh>
      <mesh position={[0.6, 0.88, 0]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.07, 0.07, 0.02, 14]} />
        <meshLambertMaterial color="#f2ecd0" />
      </mesh>
      <mesh position={[-0.86, 0.56, 0]} rotation-z={0.25}>
        <boxGeometry args={[0.012, 0.13, 0.22]} />
        <meshLambertMaterial color="#e8e8e2" />
      </mesh>
    </group>
  );
}
