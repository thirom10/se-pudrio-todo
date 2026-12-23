/**
 * El piso de toda la cuadra y las casas de los costados. Está siempre montado, así que del lado de la
 * cámara de la pelea (que se aleja hasta z = 13,4) hay sólo piso: lo que tiene alto va en `Frente`.
 */
import { useMemo } from 'react';
import { PlaneGeometry } from 'three';
import { Fundido } from '../../scenes/Fundido';
import { Arbol } from './Arbol';
import { Caja } from '../comun/Caja';
import { Pintado } from './Pintado';
import type { Plano } from './Pintado';
import { baldosas } from './atlas';
import { CORDON, ENFRENTE } from './medidas';

const PINTADO: readonly Plano[] = [
  { dibujo: 'mural', pos: [-15.98, 2.3, 0.6], tam: [8.4, 3.5], giro: [0, Math.PI / 2, 0] },
];

/** Baldosas con el dibujo a escala: 2,4 m por repetición. */
function usePiso() {
  return useMemo(() => {
    const [ancho, largo] = [84, CORDON + 8];
    const g = new PlaneGeometry(ancho, largo);
    const uv = g.attributes.uv!;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (uv.getX(i) * ancho) / 3.4, (uv.getY(i) * largo) / 3.4);
    return g;
  }, []);
}

export function Calle() {
  const piso = usePiso();
  return (
    <>
      <mesh
        geometry={piso}
        rotation-x={-Math.PI / 2}
        position={[0, 0, (CORDON - 8) / 2]}
        receiveShadow
      >
        <meshLambertMaterial map={baldosas()} />
      </mesh>
      {/* Costados y calle: se ven en la pelea cuando se separan mucho. */}
      <Fundido>
        <Caja pos={[0, -0.06, CORDON + 0.1]} tam={[84, 0.13, 0.22]} color="#d9b43a" />
        <Caja
          pos={[0, -0.2, (CORDON + ENFRENTE) / 2]}
          tam={[84, 0.1, ENFRENTE - CORDON]}
          color="#55575a"
        />
        {Array.from({ length: 13 }, (_, i) => (
          <Caja
            key={i}
            pos={[-36 + i * 6, -0.145, (CORDON + ENFRENTE) / 2]}
            tam={[2.2, 0.01, 0.14]}
            color="#c9c8c0"
          />
        ))}
        {/* Parches de bacheo y la tapa de la cloaca */}
        {[
          [-2.4, 6.5, 2.6, 1.3],
          [5.4, 8, 3.4, 1],
          [-13, 7, 1.8, 1.6],
          [12, 6.6, 2.8, 1.4],
        ].map(([x, z, ancho, largo]) => (
          <Caja key={x} pos={[x!, -0.148, z!]} tam={[ancho!, 0.01, largo!]} color="#47494c" />
        ))}
        <mesh position={[2.9, -0.146, 6.7]}>
          <cylinderGeometry args={[0.42, 0.42, 0.012, 20]} />
          <meshLambertMaterial color="#3a3b3d" />
        </mesh>
        {/* Zanja y vereda de tierra de enfrente, con la entrada del kiosco */}
        <Caja pos={[0, -0.14, ENFRENTE - 0.2]} tam={[84, 0.03, 0.5]} color="#5d6a63" />
        <Caja pos={[0, -0.1, ENFRENTE + 6]} tam={[84, 0.18, 12]} color="#94806a" />
        {[
          [-9, 10.4, 5, 1.4],
          [7.5, 11, 6, 1.1],
          [-17, 10.8, 4, 1.6],
          [16, 10.2, 5, 1.3],
        ].map(([x, z, ancho, largo]) => (
          <Caja key={x} pos={[x!, -0.008, z!]} tam={[ancho!, 0.012, largo!]} color="#7f8052" />
        ))}
        {/* Senda peatonal elevada, a la altura de la vereda: por ahí se va el que gana */}
        <Caja
          pos={[0, -0.1, (CORDON + ENFRENTE) / 2]}
          tam={[2.8, 0.2, ENFRENTE - CORDON]}
          color="#6b6d70"
        />
        {Array.from({ length: 6 }, (_, i) => (
          <Caja
            key={i}
            pos={[0, 0.002, CORDON + 0.5 + i * 0.6]}
            tam={[2.4, 0.008, 0.32]}
            color="#d2d1c9"
          />
        ))}
        {/* Medianera con el mural y la casa del otro costado */}
        <Caja pos={[-19, 2.3, -1]} tam={[6, 4.6, 13.6]} color="#d8d2c4" sombra />
        <Caja pos={[-19, 4.66, -1]} tam={[6.2, 0.14, 13.8]} color="#8b5442" />
        <Caja pos={[20.4, 2.7, -1]} tam={[6.6, 5.4, 13.6]} color="#c08a72" />
        <Caja pos={[20.4, 5.46, -1]} tam={[6.8, 0.14, 13.8]} color="#8b857a" />
        {/* Reja del patio entre el ala y la casa vecina */}
        {Array.from({ length: 19 }, (_, i) => (
          <Caja
            key={i}
            pos={[16.9, 1.1, -0.9 + i * 0.32]}
            tam={[0.04, 2.2, 0.04]}
            color="#41596b"
          />
        ))}
        <Caja pos={[16.9, 2.12, 2]} tam={[0.05, 0.06, 5.9]} color="#41596b" />
        <Arbol pos={[13.2, 0.42, 0.6]} escala={0.95} giro={1} />
        <Arbol pos={[-13.9, 0, -1.6]} escala={1.15} giro={2.4} verde />
      </Fundido>
      <Pintado planos={PINTADO} />
    </>
  );
}
