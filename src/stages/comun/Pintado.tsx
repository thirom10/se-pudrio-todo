/** Planos con dibujos de un atlas, unidos en una sola malla: un dibujo en vez de muchos. */
import { useEffect, useMemo } from 'react';
import { DoubleSide, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Atlas } from './crearAtlas';
import type { V3 } from '../../scenes/encuadres';

export interface Plano<N extends string = string> {
  dibujo: N;
  pos: V3;
  tam: readonly [ancho: number, alto: number];
  giro?: V3;
}

function unirPlanos<N extends string>(
  atlas: Atlas<N>,
  planos: readonly Plano<N>[],
): BufferGeometry | null {
  const sueltos = planos.map(({ dibujo, pos, tam, giro }) =>
    atlas
      .planoDe(dibujo, tam[0], tam[1])
      .applyMatrix4(
        new Matrix4().compose(
          new Vector3(...pos),
          new Quaternion().setFromEuler(new Euler(...(giro ?? [0, 0, 0]))),
          new Vector3(1, 1, 1),
        ),
      ),
  );
  const union = mergeGeometries(sueltos);
  for (const g of sueltos) g.dispose();
  return union;
}

/**
 * `mate`: carteles que reciben la luz. `calco`: pintado sobre otra cosa, con partes transparentes
 * (letras, grafitis, sombras). `luz`: pantallas, que no dependen de la luz. `planos` tiene que ser
 * una constante o venir de un `useMemo`.
 */
export function Pintado<N extends string>({
  atlas,
  planos,
  tipo = 'mate',
}: {
  atlas: Atlas<N>;
  planos: readonly Plano<N>[];
  tipo?: 'mate' | 'calco' | 'luz';
}) {
  const geometria = useMemo(() => unirPlanos(atlas, planos), [atlas, planos]);
  useEffect(() => () => geometria?.dispose(), [geometria]);
  if (!geometria) return null;
  const textura = atlas.textura();
  return (
    <mesh
      geometry={geometria}
      receiveShadow={tipo !== 'luz'}
      renderOrder={tipo === 'calco' ? 1 : 0}
    >
      {tipo === 'luz' ? (
        <meshBasicMaterial map={textura} />
      ) : tipo === 'calco' ? (
        <meshLambertMaterial
          map={textura}
          transparent
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      ) : (
        <meshLambertMaterial map={textura} side={DoubleSide} />
      )}
    </mesh>
  );
}
