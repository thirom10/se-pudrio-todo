/** Caja lisa y mate: con esto está hecho casi todo el barrio. La une `Fundido`. */
import type { V3 } from '../../scenes/encuadres';

export function Caja({
  pos,
  tam,
  color,
  giro,
  sombra = false,
}: {
  pos: V3;
  tam: V3;
  color: string;
  giro?: V3;
  sombra?: boolean;
}) {
  return (
    <mesh position={pos} rotation={giro ?? [0, 0, 0]} castShadow={sombra}>
      <boxGeometry args={tam} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}
