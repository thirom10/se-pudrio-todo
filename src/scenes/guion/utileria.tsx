/**
 * Modelos de bloques de la utilería de los guiones, por `tipo` (`UtileriaGuion.tipo`).
 * Para agregar un tipo (por ejemplo `barril` o `bolsa_papas` del X-ray) sumá una entrada a
 * `MODELOS`; un tipo desconocido se dibuja como una caja. Las medidas están en metros y el
 * origen del objeto es su centro (en la mano, el centro queda en el puño).
 */
import type { JSX } from 'react';

export interface PropsModelo {
  /** Se rompió (`accion: 'romper'`). */
  roto: boolean;
  /** Ticks desde que se rompió, para animar los pedazos. */
  rotoTicks: number;
}

function Cerveza({ roto }: PropsModelo) {
  if (roto) {
    // Lata aplastada.
    return (
      <mesh scale={[1.3, 0.3, 1.3]}>
        <cylinderGeometry args={[0.033, 0.033, 0.12, 14]} />
        <meshStandardMaterial color="#c9ccd1" metalness={0.7} roughness={0.35} />
      </mesh>
    );
  }
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[0.033, 0.033, 0.12, 14]} />
        <meshStandardMaterial color="#c9ccd1" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.0335, 0.0335, 0.06, 14]} />
        <meshStandardMaterial color="#d4a017" roughness={0.5} />
      </mesh>
    </group>
  );
}

function Caja({ roto }: PropsModelo) {
  return (
    <mesh scale={roto ? [1.2, 0.3, 1.2] : 1}>
      <boxGeometry args={[0.15, 0.15, 0.15]} />
      <meshStandardMaterial color="#8a6a43" roughness={0.8} />
    </mesh>
  );
}

/** Registro de tipos de utilería. */
const MODELOS: Record<string, (p: PropsModelo) => JSX.Element> = {
  cerveza: Cerveza,
  caja: Caja,
};

export function ModeloUtileria({ tipo, ...p }: PropsModelo & { tipo: string }) {
  const Modelo = MODELOS[tipo] ?? Caja;
  return <Modelo {...p} />;
}
