/**
 * Dibuja una vez, bien abajo del piso, lo que va a aparecer de golpe en las cinemáticas (enteros y
 * rotos). Así la placa ya tiene listos los materiales y las texturas y el X-ray no arranca a los
 * tirones. Después queda oculto y no cuesta nada.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DataTexture } from 'three';
import type { Group } from 'three';
import type { Guion } from '../../characters/ficha';
import { ModeloUtileria } from './utileria';

/** Cuadros que se deja dibujado. */
const CUADROS = 3;

export function Precarga({ guiones }: { guiones: readonly (Guion | undefined)[] }) {
  const grupo = useRef<Group>(null);
  const cuadros = useRef(0);
  const relieve = useMemo(() => new DataTexture(new Uint8Array(4), 1, 1), []);
  const tipos = [
    ...new Set(guiones.flatMap((g) => g?.pasos.map((p) => p.utileria?.tipo) ?? [])),
  ].filter((t): t is string => !!t);
  useFrame(() => {
    const g = grupo.current;
    if (!g || cuadros.current > CUADROS) return;
    if (cuadros.current === 0)
      g.traverse((o) => {
        o.frustumCulled = false;
      });
    g.visible = cuadros.current < CUADROS;
    cuadros.current++;
  });
  return (
    <group ref={grupo} position-y={-30}>
      {tipos.map((tipo) => (
        <group key={tipo}>
          <ModeloUtileria tipo={tipo} roto={false} />
          <ModeloUtileria tipo={tipo} roto />
        </group>
      ))}
      {/* El cuerpo en rayos X: translúcido, con y sin relieve de tela. */}
      {[null, relieve].map((bumpMap, i) => (
        <mesh key={i}>
          <planeGeometry />
          <meshLambertMaterial transparent opacity={0.2} depthWrite={false} bumpMap={bumpMap} />
        </mesh>
      ))}
    </group>
  );
}
