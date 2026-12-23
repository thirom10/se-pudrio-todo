/** Lo que se repite en la plaza: bancos de tablas, farolas verdes y la mesa de ajedrez. */
import { CylinderGeometry } from 'three';
import { bloque, unir } from '../../scenes/geometria';
import type { V3 } from '../../scenes/encuadres';
import { Caja } from '../comun/Caja';
import { Pintado } from './Pintado';
import type { Plano } from './Pintado';

const TABLA = ['#8a5a36', '#7a4d2d', '#966540'] as const;
const FIERRO = '#23262a';
const VERDE = '#1f5b41';

/** Banco de plaza: asiento a 0,5 m, mirando para +z. */
export function Banco({ pos, giro = 0, largo = 1.7 }: { pos: V3; giro?: number; largo?: number }) {
  return (
    <group position={pos} rotation-y={giro}>
      {[-0.16, 0, 0.16].map((z, i) => (
        <Caja key={z} pos={[0, 0.48, z]} tam={[largo, 0.045, 0.13]} color={TABLA[i]!} sombra />
      ))}
      {[0.68, 0.86].map((y, i) => (
        <Caja
          key={y}
          pos={[0, y, -0.27 - i * 0.05]}
          tam={[largo, 0.13, 0.04]}
          giro={[-0.24, 0, 0]}
          color={TABLA[i]!}
          sombra
        />
      ))}
      {[-1, 1].map((l) => (
        <group key={l} position-x={l * (largo / 2 - 0.2)}>
          <Caja pos={[0, 0.23, 0.17]} tam={[0.06, 0.46, 0.06]} color={FIERRO} />
          <Caja
            pos={[0, 0.48, -0.24]}
            tam={[0.06, 0.96, 0.06]}
            giro={[-0.2, 0, 0]}
            color={FIERRO}
          />
          <Caja pos={[0, 0.44, -0.02]} tam={[0.06, 0.05, 0.44]} color={FIERRO} />
        </group>
      ))}
    </group>
  );
}

export function Farola({ pos, escala = 1 }: { pos: V3; escala?: number }) {
  const poste = unir('farola', () => [
    { g: new CylinderGeometry(0.035, 0.055, 2.7, 8), pos: [0, 1.4, 0] },
    { g: new CylinderGeometry(0.1, 0.15, 0.36, 10), pos: [0, 0.18, 0] },
    { g: new CylinderGeometry(0.075, 0.075, 0.06, 10), pos: [0, 0.75, 0] },
    { g: new CylinderGeometry(0.09, 0.05, 0.1, 6), pos: [0, 2.78, 0] },
    { g: new CylinderGeometry(0.03, 0.17, 0.16, 6), pos: [0, 3.22, 0] },
    { g: new CylinderGeometry(0.025, 0.025, 0.12, 6), pos: [0, 3.34, 0] },
  ]);
  return (
    <group position={pos} scale={escala}>
      <mesh geometry={poste} castShadow>
        <meshLambertMaterial color={VERDE} />
      </mesh>
      <mesh position-y={2.98}>
        <cylinderGeometry args={[0.14, 0.09, 0.32, 6]} />
        <meshLambertMaterial color="#e9e6d6" />
      </mesh>
    </group>
  );
}

const CODIGO: readonly Plano[] = [
  { dibujo: 'ajedrez', pos: [0, 0.786, 0.0], tam: [0.52, 0.52], giro: [-Math.PI / 2, 0, 0] },
];
const PANTALLA: V3 = [0, 0.945, -0.24];
const pantalla = (dibujo: 'codigo' | 'error'): readonly Plano[] => [
  {
    dibujo,
    pos: [PANTALLA[0], PANTALLA[1] + 0.003, PANTALLA[2] + 0.013],
    tam: [0.42, 0.26],
    giro: [-0.22, 0, 0],
  },
];
const PANTALLAS = { codigo: pantalla('codigo'), error: pantalla('error') };

/** Mesa de ajedrez de hormigón con la notebook arriba. Se sientan donde pide la intro. */
export function MesaDeAjedrez({ pos, giro, error }: { pos: V3; giro: V3; error: boolean }) {
  const dibujo = error ? 'error' : 'codigo';
  return (
    <group position={pos} rotation={giro}>
      <mesh geometry={bloque(0.96, 0.07, 0.78, 0.015)} position-y={0.75} castShadow>
        <meshLambertMaterial color="#b9b4a8" />
      </mesh>
      <mesh position-y={0.37} castShadow>
        <cylinderGeometry args={[0.13, 0.19, 0.72, 10]} />
        <meshLambertMaterial color="#9b968a" />
      </mesh>
      <Caja pos={[0, 0.03, 0]} tam={[0.6, 0.06, 0.6]} color="#8f8a7e" />
      <mesh position={[0, 0.25, 0.79]} castShadow>
        <cylinderGeometry args={[0.2, 0.15, 0.5, 12]} />
        <meshLambertMaterial color="#aaa598" />
      </mesh>
      <mesh geometry={bloque(0.46, 0.31, 0.015, 0.006)} position={PANTALLA} rotation-x={-0.22}>
        <meshLambertMaterial color="#5b6068" />
      </mesh>
      <Caja pos={[0, 0.795, -0.12]} tam={[0.46, 0.018, 0.26]} color="#4c5158" />
      {/* Piezas de una partida que nadie va a terminar */}
      {[
        [-0.36, 0.1, '#e9e4d6'],
        [-0.38, 0.22, '#2b2b2e'],
        [0.37, 0.16, '#e9e4d6'],
        [0.35, 0.28, '#2b2b2e'],
        [0.4, 0.02, '#2b2b2e'],
      ].map(([x, z, color]) => (
        <mesh key={`${x}${z}`} position={[x as number, 0.84, z as number]}>
          <cylinderGeometry args={[0.012, 0.025, 0.1, 7]} />
          <meshLambertMaterial color={color as string} />
        </mesh>
      ))}
      <Pintado planos={CODIGO} />
      <Pintado key={dibujo} planos={PANTALLAS[dibujo]} tipo="luz" />
    </group>
  );
}
