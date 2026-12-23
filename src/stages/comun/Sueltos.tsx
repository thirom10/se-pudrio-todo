/** Cosas iguales sueltas (hojas, papeles, palomas) en un solo dibujo, que saltan con el temblor. */
import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, Object3D } from 'three';
import type { BufferGeometry, InstancedMesh, Texture } from 'three';
import { leerSismo } from '../../scenes/sismo';
import type { Sismo } from '../../scenes/sismo';

const pieza = new Object3D();

/** Pone una cosa en su lugar según cómo venga el temblor. */
export type Acomodar = (o: Object3D, s: Suelto, i: number, sismo: Sismo) => void;

export interface Suelto {
  x: number;
  z: number;
  giro: number;
  escala: number;
  color?: string;
  piso: number;
}

/** Cosas iguales tiradas en el piso: la onda las levanta cuando les pasa por abajo. */
export function Sueltos({
  lista,
  geometria,
  acomodar,
  textura,
}: {
  lista: readonly Suelto[];
  geometria: BufferGeometry;
  acomodar: Acomodar;
  /** Con un dibujo del atlas en vez de color liso. */
  textura?: Texture;
}) {
  const malla = useRef<InstancedMesh>(null);
  const volando = useRef(false);
  useLayoutEffect(() => {
    const m = malla.current;
    if (!m) return;
    const color = new Color();
    lista.forEach((s, i) => {
      acomodar(pieza, s, i, leerSismo());
      pieza.scale.setScalar(s.escala);
      pieza.updateMatrix();
      m.setMatrixAt(i, pieza.matrix);
      if (s.color) m.setColorAt(i, color.set(s.color));
    });
    m.instanceMatrix.needsUpdate = true;
  }, [lista, acomodar]);
  useFrame(() => {
    const sismo = leerSismo();
    const m = malla.current;
    if (!m || (sismo.onda <= 0 && !volando.current)) return;
    volando.current = sismo.onda > 0;
    lista.forEach((s, i) => {
      acomodar(pieza, s, i, sismo);
      pieza.scale.setScalar(s.escala);
      pieza.updateMatrix();
      m.setMatrixAt(i, pieza.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={malla}
      args={[geometria, undefined, lista.length]}
      receiveShadow
      frustumCulled={false}
    >
      {textura ? (
        <meshLambertMaterial map={textura} side={DoubleSide} />
      ) : (
        <meshLambertMaterial side={DoubleSide} />
      )}
    </instancedMesh>
  );
}
