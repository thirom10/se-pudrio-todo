/** El tablero de cada uno arriba de su parte de la pantalla. Con uno solo queda como siempre. */
import type { CSSProperties, ReactNode } from 'react';
import { COLORES_LOCALES, recuadrosDe } from './division';
import type { Forma } from './division';
import { useSinControl } from './nombres';
import { Vista } from './vista';
import './local.css';

export function Recuadros({
  cuantas,
  forma,
  children,
}: {
  cuantas: number;
  forma: Forma;
  children: ReactNode;
}) {
  if (cuantas < 2) return children;
  const parte = (v: number) => `${v * 100}%`;
  return recuadrosDe(cuantas, forma).map(({ x, y, w, h }, i) => (
    <section
      key={i}
      className="recuadro"
      aria-label={`Jugador ${i + 1}`}
      style={
        {
          ...{ left: parte(x), top: parte(y), width: parte(w), height: parte(h) },
          '--jugador': COLORES_LOCALES[i],
        } as CSSProperties
      }
    >
      <Vista.Provider value={i}>{children}</Vista.Provider>
      <b className="recuadro-quien">J{i + 1}</b>
      <Aviso i={i} />
    </section>
  ));
}

function Aviso({ i }: { i: number }) {
  return useSinControl().includes(i) ? (
    <p className="recuadro-aviso" role="status">
      J{i + 1} está sin control: lo maneja la CPU
    </p>
  ) : null;
}
