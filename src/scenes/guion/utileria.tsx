/**
 * Utilería de los guiones, por `tipo` (`UtileriaGuion.tipo`): `cerveza` (lata), `caja`, `barril`,
 * `gotas_cerveza` (el chorro del trago), `bolsa_papas`, `punos`, `botella` (en la mano va con
 * `giro: 90`, para que el pico quede del lado del pulgar), `tapita`, `corazon` (el origen es la
 * punta de abajo), `biblia`, `resplandor` y `aureola`, `cama`, `manta` y `zetas`, `trompeta`, `notas`
 * y `reflector` (la cama, la manta y el reflector tienen el origen en el piso). Para agregar un tipo sumá una entrada a `MODELOS`; uno desconocido se dibuja como
 * una caja. Las medidas están en metros y el origen del objeto es su centro (en la mano, queda en el
 * puño).
 */
import type { JSX } from 'react';
import { Barril, ChorroCerveza } from './Barril';
import { Aureola, Biblia, Resplandor } from './Biblia';
import { BolsaPapas } from './BolsaPapas';
import { Botella, Tapita } from './Botella';
import { Corazon } from './Corazon';
import type { PropsModelo } from './modelo';
import { PunosRafaga } from './PunosRafaga';
import { Cama, Manta, Zetas } from './Siesta';
import { Notas, Reflector, Trompeta } from './Trompeta';

function Cerveza({ roto }: PropsModelo) {
  if (roto) {
    // Lata aplastada.
    return (
      <mesh scale={[1.3, 0.3, 1.3]}>
        <cylinderGeometry args={[0.033, 0.033, 0.12, 14]} />
        <meshLambertMaterial color="#c9ccd1" />
      </mesh>
    );
  }
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[0.033, 0.033, 0.12, 14]} />
        <meshLambertMaterial color="#c9ccd1" />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.0335, 0.0335, 0.06, 14]} />
        <meshLambertMaterial color="#d4a017" />
      </mesh>
    </group>
  );
}

function Caja({ roto }: PropsModelo) {
  return (
    <mesh scale={roto ? [1.2, 0.3, 1.2] : 1}>
      <boxGeometry args={[0.15, 0.15, 0.15]} />
      <meshLambertMaterial color="#8a6a43" />
    </mesh>
  );
}

/** Registro de tipos de utilería. */
const MODELOS: Record<string, (p: PropsModelo) => JSX.Element> = {
  cerveza: Cerveza,
  caja: Caja,
  barril: Barril,
  bolsa_papas: BolsaPapas,
  gotas_cerveza: ChorroCerveza,
  punos: PunosRafaga,
  botella: Botella,
  tapita: Tapita,
  corazon: Corazon,
  biblia: Biblia,
  resplandor: Resplandor,
  aureola: Aureola,
  cama: Cama,
  manta: Manta,
  zetas: Zetas,
  trompeta: Trompeta,
  notas: Notas,
  reflector: Reflector,
};

export function ModeloUtileria({ tipo, ...p }: PropsModelo & { tipo: string }) {
  const Modelo = MODELOS[tipo] ?? Caja;
  return <Modelo {...p} />;
}
