/**
 * Cielo y bruma de la escena. Se ponen a mano en la escena porque el decorado vive adentro de un
 * grupo (`Sacudido`), y ahí un `attach="background"` queda enganchado del grupo y no se ve.
 */
import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Fog } from 'three';
import { cielo } from './cielo';

export function Aire({ niebla }: { niebla: string }) {
  const get = useThree((s) => s.get);
  useLayoutEffect(() => {
    const { scene } = get();
    const antes = { fondo: scene.background, niebla: scene.fog };
    scene.background = cielo();
    scene.fog = new Fog(niebla, 24, 70);
    return () => {
      scene.background = antes.fondo;
      scene.fog = antes.niebla;
    };
  }, [get, niebla]);
  return null;
}
