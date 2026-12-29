/** Lo que cae a partir de la mitad: la marca en el piso, que se llena, y lo que viene bajando. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import { pisoEn } from '../../scenes/marco';
import type { FichaEscenario } from '../../stages/fichaEscenario';
import { useBardo } from '../estado';
import { MAX_PELIGROS, RADIO_DE_PELIGRO, TICKS_DE_AVISO } from '../motor/constantes';

/** Cuánto antes del golpe se lo ve bajar (ticks), y a qué rapidez (m por tick). */
const SE_VE = 26;
const CAE = 0.2;

export function Peligros({ escenario }: { escenario: FichaEscenario }) {
  const marcas = useRef<(Group | null)[]>([]);
  const rellenos = useRef<(Mesh | null)[]>([]);
  const cosas = useRef<(Group | null)[]>([]);
  useFrame(() => {
    const peligros = useBardo.getState().pelea?.peligros ?? [];
    for (let i = 0; i < MAX_PELIGROS; i++) {
      const [marca, relleno, cosa] = [marcas.current[i], rellenos.current[i], cosas.current[i]];
      if (!marca || !relleno || !cosa) continue;
      const p = peligros[i];
      marca.visible = !!p;
      cosa.visible = !!p && p.ticks < SE_VE;
      if (!p) continue;
      const piso = pisoEn(escenario, p.x, p.z);
      marca.position.set(p.x, piso + 0.025, p.z);
      relleno.scale.setScalar(Math.max(0.05, 1 - p.ticks / TICKS_DE_AVISO));
      cosa.position.set(p.x, piso + 0.1 + p.ticks * CAE, p.z);
      // Cada una cae a su manera.
      cosa.rotation.set(p.ticks * 0.05, p.x * 9, p.ticks * 0.03);
    }
  });
  return Array.from({ length: MAX_PELIGROS }, (_, i) => (
    <group key={i}>
      <group
        ref={(g) => {
          marcas.current[i] = g;
        }}
        rotation-x={-Math.PI / 2}
        visible={false}
      >
        <mesh renderOrder={1}>
          <ringGeometry args={[RADIO_DE_PELIGRO - 0.09, RADIO_DE_PELIGRO, 36]} />
          <meshBasicMaterial color="#ff4a2c" transparent opacity={0.95} depthWrite={false} />
        </mesh>
        <mesh
          ref={(m) => {
            rellenos.current[i] = m;
          }}
          renderOrder={1}
        >
          <circleGeometry args={[RADIO_DE_PELIGRO - 0.05, 32]} />
          <meshBasicMaterial color="#ff4a2c" transparent opacity={0.38} depthWrite={false} />
        </mesh>
      </group>
      <group
        ref={(g) => {
          cosas.current[i] = g;
        }}
        visible={false}
      >
        <LoQueCae id={escenario.id} />
      </group>
    </group>
  ));
}

type Caja = readonly [tam: [number, number, number], pos: [number, number, number], color: string];
const CAJAS: Readonly<Record<string, readonly Caja[]>> = {
  // Un panel del cielorraso con su tubo.
  oficina: [
    [[1.15, 0.06, 1.15], [0, 0, 0], '#e6e2d6'],
    [[0.95, 0.07, 0.16], [0, -0.06, 0], '#fff7cf'],
    [[1.19, 0.03, 0.05], [0, 0.02, 0.58], '#8d9096'],
  ],
  // Un banco de escuela.
  escuela: [
    [[1.05, 0.06, 0.6], [0, 0.36, 0], '#c79558'],
    [[0.06, 0.7, 0.06], [-0.45, 0, 0.24], '#3d4148'],
    [[0.06, 0.7, 0.06], [0.45, 0, 0.24], '#3d4148'],
    [[0.06, 0.7, 0.06], [-0.45, 0, -0.24], '#3d4148'],
    [[0.06, 0.7, 0.06], [0.45, 0, -0.24], '#3d4148'],
  ],
  // Una caja de cohetes que volvió.
  'plaza-monte-grande': [
    [[0.5, 0.5, 0.5], [0, 0, 0], '#d5342b'],
    [[0.52, 0.12, 0.52], [0, 0.1, 0], '#ffd34a'],
    [[0.1, 0.4, 0.1], [0.12, 0.4, 0], '#4fb3ff'],
    [[0.1, 0.4, 0.1], [-0.12, 0.4, 0.08], '#6fdc6a'],
  ],
};

function LoQueCae({ id }: { id: string }) {
  return (CAJAS[id] ?? CAJAS.oficina!).map(([tam, pos, color], i) => (
    <mesh key={i} position={pos} castShadow>
      <boxGeometry args={tam} />
      <meshLambertMaterial color={color} />
    </mesh>
  ));
}
