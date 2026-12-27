/** Un renglón grande del menú: el nombre y, con el foco, el detalle. */
import { useRef } from 'react';
import type { ReactNode } from 'react';
import { sonarEfecto } from '../audio/blips';

export function Opcion({
  children,
  detalle,
  foco = false,
  onClick,
}: {
  children: ReactNode;
  detalle: string;
  foco?: boolean;
  onClick: () => void;
}) {
  // El foco inicial no hace ruido; los que vienen después, sí.
  const callado = useRef(foco);
  return (
    <button
      className="opcion"
      autoFocus={foco}
      onClick={onClick}
      onMouseEnter={(e) => e.currentTarget.focus()}
      onFocus={() => {
        if (callado.current) callado.current = false;
        else sonarEfecto('menu_mover');
      }}
    >
      <span className="opcion-nombre">{children}</span>
      <small>{detalle}</small>
    </button>
  );
}
