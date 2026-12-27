/** Carteles al costado de la pista: cada uno con sus patas y el dibujo de un atlas. */
import { useMemo } from 'react';
import { Pintado } from '../../stages/comun/Pintado';
import type { Plano } from '../../stages/comun/Pintado';
import type { Atlas } from '../../stages/comun/crearAtlas';
import { puntoEn } from '../motor/pista';
import type { Pista } from '../motor/tipos';
import { ARCO } from './comunes';
import { lugar } from './patasDeCarteles';
import type { Cartel } from './patasDeCarteles';

export function Carteles<N extends string>({
  atlas,
  pista,
  carteles,
  largada,
  tipo = 'mate',
}: {
  atlas: Atlas<N>;
  pista: Pista;
  carteles: readonly Cartel<N>[];
  /** El dibujo del arco de la largada. */
  largada: N;
  tipo?: 'mate' | 'luz';
}) {
  const planos = useMemo((): Plano<N>[] => {
    const p = puntoEn(pista, ARCO.s, 0);
    const m = pista.muestras[p.i]!;
    const ancho = (m.mitad + Math.max(m.izq, m.der)) * 2;
    // El kart viene de atrás: el cartel del arco mira para el otro lado.
    const giro = p.rumbo + Math.PI;
    return [
      {
        dibujo: largada,
        pos: [p.x + Math.sin(giro) * 0.27, p.y + ARCO.alto + 0.75, p.z + Math.cos(giro) * 0.27],
        tam: [Math.min(ancho, 12), 1.5],
        giro: [0, giro, 0],
      },
      ...carteles.map((c): Plano<N> => {
        const l = lugar(pista, c);
        return {
          dibujo: c.dibujo,
          pos: [l.x, l.y + c.tam[1] / 2, l.z],
          tam: c.tam,
          giro: [0, l.giro, 0],
        };
      }),
    ];
  }, [pista, carteles, largada]);
  return <Pintado atlas={atlas} planos={planos} tipo={tipo} />;
}
