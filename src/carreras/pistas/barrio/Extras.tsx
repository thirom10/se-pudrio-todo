import { Carteles } from '../../escena/Carteles';
import type { Pista } from '../../motor/tipos';
import { ATLAS_BARRIO, CARTELES_BARRIO } from './carteles';

export function ExtrasBarrio({ pista }: { pista: Pista }) {
  return (
    <Carteles atlas={ATLAS_BARRIO} pista={pista} carteles={CARTELES_BARRIO} largada="largada" />
  );
}
