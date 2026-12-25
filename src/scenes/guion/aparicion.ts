/** Para la utilería con animación propia: cuánto hace que se ve y cómo ponerla de frente a la cámara. */
import { createContext, useContext, useMemo, useRef } from 'react';
import { Quaternion } from 'three';
import type { Camera, Object3D } from 'three';

/** Segundos que lleva en escena el objeto, según el guion; lo pone `ReproductorGuion`. */
export const Edad = createContext<(() => number) | null>(null);

/**
 * Segundos desde que el objeto se ve; `null` mientras está oculto (y vuelve a empezar al salir). Con
 * `delGuion` cuenta los ticks del guion y no el reloj: para lo que pasa una sola vez (una bocanada)
 * y tiene que ir a tiempo con lo demás, también en cámara lenta.
 */
export function useDesdeQueAparece(
  delGuion = false,
): (o: Object3D | null, ahora: number) => number | null {
  const desde = useRef<number | null>(null);
  const edad = useContext(Edad);
  return (o, ahora) => {
    let visible = !!o;
    o?.traverseAncestors((p) => {
      visible &&= p.visible;
    });
    if (!visible) {
      desde.current = null;
      return null;
    }
    if (delGuion && edad) return edad();
    desde.current ??= ahora;
    return ahora - desde.current;
  };
}

/** Gira el objeto para que siempre mire a la cámara, sin importar de quién cuelgue. */
export function useDeFrente(): (o: Object3D, camara: Camera) => void {
  const giro = useMemo(() => new Quaternion(), []);
  return (o, camara) => {
    o.parent?.getWorldQuaternion(giro);
    o.quaternion.copy(giro.invert()).multiply(camara.quaternion);
  };
}

/** Sale de golpe y rebota un poco: escala de 0 a 1 a los `t` segundos. */
export const rebote = (t: number) =>
  t < 0.09 ? Math.max(0.001, t / 0.09) : 1 + Math.exp(-(t - 0.09) * 7) * Math.sin(t * 22) * 0.3;
