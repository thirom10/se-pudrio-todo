/** Cosas que alumbran: se arman igual que el decorado, pero no les importa si están a la sombra. */
import { useEffect, useMemo } from 'react';
import { MeshBasicMaterial } from 'three';
import type { Pista } from '../motor/tipos';
import { Obra } from './obra';

const PRENDIDO = new MeshBasicMaterial({ vertexColors: true });

export function Luces({ pista, armar }: { pista: Pista; armar: (o: Obra, pista: Pista) => void }) {
  const mallas = useMemo(() => {
    const o = new Obra();
    armar(o, pista);
    return o.terminar();
  }, [pista, armar]);
  useEffect(
    () => () => {
      for (const g of mallas) g.dispose();
    },
    [mallas],
  );
  return mallas.map((g) => <mesh key={g.uuid} geometry={g} material={PRENDIDO} />);
}
