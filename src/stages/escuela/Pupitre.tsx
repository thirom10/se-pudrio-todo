/** Banco de escuela con su silla y la notebook del examen final. */
import { CylinderGeometry } from 'three';
import { bloque, unir } from '../../scenes/geometria';
import type { V3 } from '../../scenes/encuadres';
import { Pintado } from './Pintado';
import type { Plano } from './Pintado';

const CANO = '#2f5d49';
const MADERA = '#b98a52';

const cano = (l: number) => new CylinderGeometry(0.018, 0.018, l, 8);
const patas = () =>
  unir('escuela-pupitre-patas', () => [
    ...[-0.5, 0.5].flatMap((x) =>
      [-0.24, 0.24].map((z) => ({ g: cano(0.72), pos: [x, 0.36, z] as const })),
    ),
    ...[-0.5, 0.5].map((x) => ({
      g: cano(0.48),
      pos: [x, 0.14, 0] as const,
      rot: [Math.PI / 2, 0, 0] as const,
    })),
    // Silla
    ...[-0.18, 0.18].flatMap((x) => [
      { g: cano(0.46), pos: [x, 0.23, 0.6] as const },
      { g: cano(0.92), pos: [x, 0.46, 0.98] as const },
    ]),
  ]);

const CODIGO: readonly Plano[] = [{ dibujo: 'codigo', pos: [0, 0, 0], tam: [0.44, 0.27] }];
const ERROR: readonly Plano[] = [{ dibujo: 'error', pos: [0, 0, 0], tam: [0.44, 0.27] }];

/** Mismo lugar para sentarse que el escritorio de la oficina: la intro no cambia. */
export function Pupitre({ pos, giro, error }: { pos: V3; giro: V3; error: boolean }) {
  return (
    <group position={pos} rotation={giro}>
      <mesh geometry={bloque(1.12, 0.04, 0.6, 0.012)} position-y={0.74} castShadow>
        <meshLambertMaterial color={MADERA} />
      </mesh>
      <mesh geometry={patas()} castShadow>
        <meshLambertMaterial color={CANO} />
      </mesh>
      <mesh geometry={bloque(0.42, 0.04, 0.42, 0.015)} position={[0, 0.48, 0.79]} castShadow>
        <meshLambertMaterial color={MADERA} />
      </mesh>
      <mesh geometry={bloque(0.42, 0.24, 0.03, 0.012)} position={[0, 0.82, 0.97]} castShadow>
        <meshLambertMaterial color={MADERA} />
      </mesh>
      <mesh geometry={bloque(0.48, 0.02, 0.32, 0.008)} position={[0, 0.772, 0.04]}>
        <meshLambertMaterial color="#5b6068" />
      </mesh>
      <group position={[0, 0.93, -0.17]} rotation-x={-0.22}>
        <mesh geometry={bloque(0.48, 0.31, 0.015, 0.006)}>
          <meshLambertMaterial color="#5b6068" />
        </mesh>
        <group position-z={0.012}>
          <Pintado key={error ? 'error' : 'codigo'} planos={error ? ERROR : CODIGO} tipo="luz" />
        </group>
      </group>
    </group>
  );
}
