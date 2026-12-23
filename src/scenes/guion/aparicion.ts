/** Para la utilería con animación propia: cuánto hace que se ve y cómo ponerla de frente a la cámara. */
import { useMemo, useRef } from 'react';
import { Quaternion } from 'three';
import type { Camera, Object3D } from 'three';

/** Segundos desde que el objeto se ve; `null` mientras está oculto (y vuelve a empezar al salir). */
export function useDesdeQueAparece(): (o: Object3D | null, ahora: number) => number | null {
  const desde = useRef<number | null>(null);
  return (o, ahora) => {
    let visible = !!o;
    o?.traverseAncestors((p) => {
      visible &&= p.visible;
    });
    if (!visible) {
      desde.current = null;
      return null;
    }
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
