/** Un renglón del menú con varias opciones: izquierda y derecha las cambian, y Enter pasa a la próxima. */
import { useRef } from 'react';
import { sonarEfecto } from '../../audio/blips';

export function Fila<T extends string>({
  nombre,
  valor,
  opciones,
  alElegir,
  foco = false,
}: {
  nombre: string;
  valor: T;
  opciones: readonly (readonly [T, string])[];
  alElegir: (v: T) => void;
  foco?: boolean;
}) {
  const callado = useRef(foco);
  const i = opciones.findIndex(([id]) => id === valor);
  const mover = (paso: 1 | -1) => {
    sonarEfecto('menu_mover');
    alElegir(opciones[(i + paso + opciones.length) % opciones.length]![0]);
  };
  return (
    // `data-fila`: el joystick le manda izquierda y derecha en vez de pasar de renglón.
    <button
      className="opcion fila"
      data-fila=""
      autoFocus={foco}
      aria-label={`${nombre}: ${opciones[i]?.[1]}`}
      onMouseEnter={(e) => e.currentTarget.focus()}
      onFocus={() => {
        if (callado.current) callado.current = false;
        else sonarEfecto('menu_mover');
      }}
      onKeyDown={(e) => {
        const paso = ['ArrowRight', 'KeyD'].includes(e.nativeEvent.code)
          ? 1
          : ['ArrowLeft', 'KeyA'].includes(e.nativeEvent.code)
            ? -1
            : 0;
        if (paso) mover(paso);
      }}
      onClick={(e) => {
        // Con el mouse, la mitad izquierda vuelve; con Enter no hay posición y avanza.
        const caja = e.currentTarget.getBoundingClientRect();
        const izquierda = e.detail > 0 && e.clientX < caja.left + caja.width / 2;
        mover(izquierda ? -1 : 1);
      }}
    >
      <small className="fila-nombre">{nombre}</small>
      <span className="fila-valor">
        <i aria-hidden="true">◀</i>
        <span className="opcion-nombre">{opciones[i]?.[1]}</span>
        <i aria-hidden="true">▶</i>
      </span>
    </button>
  );
}
