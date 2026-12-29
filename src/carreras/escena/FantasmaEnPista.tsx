/** El fantasma de la mejor vuelta: el mismo kart, medio transparente y sin chocar con nadie. */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshLambertMaterial } from 'three';
import type { Group } from 'three';
import { obtenerPersonaje } from '../../characters/registro';
import { miKart, useCarreras } from '../estado';
import { lugarDe } from '../fantasma';
import { ASIENTO, RUEDAS, carroceria, rueda } from './modeloKart';
import { pilotoDe, useHorno } from './pilotos';

const NIEBLA = new MeshLambertMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.38,
  emissive: '#2f6f8f',
});

export function FantasmaEnPista() {
  const corredor = useCarreras((s) => s.fantasma?.corredor ?? null);
  const ficha = corredor ? obtenerPersonaje(corredor) : undefined;
  const raiz = useRef<Group>(null);
  const chasis = useMemo(() => (ficha ? carroceria(ficha) : null), [ficha]);
  useHorno((s) => s.listos);
  const piloto = corredor ? pilotoDe(corredor, 'maneja') : undefined;
  useFrame(() => {
    if (!raiz.current) return;
    const { carrera: c, fantasma, alfa } = useCarreras.getState();
    const k = miKart(c);
    const p =
      c && k && fantasma && c.fase === 'carrera' && k.llegada === null
        ? lugarDe(fantasma, c.tick - 1 + alfa - k.desdeVuelta)
        : null;
    raiz.current.visible = !!p;
    if (!p) return;
    raiz.current.position.set(p.x, p.y, p.z);
    raiz.current.rotation.y = p.rumbo + p.desvio;
  });
  if (!chasis) return null;
  return (
    <group ref={raiz} visible={false}>
      <mesh geometry={chasis} material={NIEBLA} />
      {piloto && (
        <group position={[...ASIENTO]}>
          <mesh geometry={piloto.cuerpo} material={NIEBLA} />
          <mesh geometry={piloto.cabeza} material={NIEBLA} position={piloto.cuello} />
        </group>
      )}
      {RUEDAS.map((r, i) => (
        <mesh
          key={i}
          geometry={rueda()}
          material={NIEBLA}
          position={[r.x, r.r, r.z]}
          scale={[r.ancho, r.r, r.r]}
        />
      ))}
    </group>
  );
}
