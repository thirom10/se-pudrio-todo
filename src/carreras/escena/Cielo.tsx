/** Cielo y bruma de una pista. Se ponen a mano en la escena y se sacan al salir. */
import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Color, Fog } from 'three';
import type { Texture } from 'three';

export function Cielo({
  textura,
  niebla,
}: {
  /** Sin textura, el cielo es del color de la bruma. */
  textura?: () => Texture;
  niebla: { color: string; desde: number; hasta: number };
}) {
  const get = useThree((s) => s.get);
  useLayoutEffect(() => {
    const { scene } = get();
    scene.background = textura ? textura() : new Color(niebla.color);
    scene.fog = new Fog(niebla.color, niebla.desde, niebla.hasta);
    return () => {
      scene.background = null;
      scene.fog = null;
    };
  }, [get, textura, niebla]);
  return null;
}
