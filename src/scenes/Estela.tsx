/** Estela que deja el puño o el pie mientras el golpe está activo: una cinta que se apaga. */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Vector3,
} from 'three';
import type { Mesh, Object3D } from 'three';

const TRAMOS = 12;

export interface Trazo {
  /** Articulación del golpe (codo o rodilla): la cinta sale de su punta. */
  desde: Object3D;
  /** Largo del antebrazo o la pierna, en metros. */
  largo: number;
}

export function Estela({ leer, color }: { leer: () => Trazo | null; color: string }) {
  const geo = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(TRAMOS * 6), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(TRAMOS * 6), 3));
    const idx: number[] = [];
    for (let i = 0; i < TRAMOS - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    return g;
  }, []);
  const tono = useMemo(() => new Color(color).lerp(new Color('#ffffff'), 0.45), [color]);
  const malla = useRef<Mesh>(null);
  const puntos = useRef<{ punta: Vector3; base: Vector3; edad: number }[]>([]);

  // Prioridad 0.5: después de mover a los luchadores y antes de dibujar.
  useFrame((_, dt) => {
    const lista = puntos.current;
    for (const p of lista) p.edad += dt;
    while (lista.length && lista[lista.length - 1]!.edad > 0.13) lista.pop();
    const trazo = leer();
    if (trazo) {
      trazo.desde.updateWorldMatrix(true, false);
      lista.unshift({
        punta: trazo.desde.localToWorld(new Vector3(0, -trazo.largo, 0.04)),
        base: trazo.desde.localToWorld(new Vector3(0, -trazo.largo * 0.62, 0)),
        edad: 0,
      });
      if (lista.length > TRAMOS) lista.pop();
    }
    const cinta = malla.current?.geometry.attributes;
    if (!cinta) return;
    const pos = cinta.position as BufferAttribute;
    const col = cinta.color as BufferAttribute;
    for (let i = 0; i < TRAMOS; i++) {
      const p = lista[Math.min(i, lista.length - 1)];
      const k = p && i < lista.length ? (1 - p.edad / 0.13) * 0.8 : 0;
      const a = p?.punta;
      const b = p?.base;
      pos.setXYZ(i * 2, a?.x ?? 0, a?.y ?? 0, a?.z ?? 0);
      pos.setXYZ(i * 2 + 1, b?.x ?? 0, b?.y ?? 0, b?.z ?? 0);
      col.setXYZ(i * 2, tono.r * k, tono.g * k, tono.b * k);
      col.setXYZ(i * 2 + 1, 0, 0, 0);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }, 0.5);

  return (
    <mesh ref={malla} geometry={geo} frustumCulled={false} renderOrder={4}>
      <meshBasicMaterial
        vertexColors
        transparent
        depthWrite={false}
        side={DoubleSide}
        blending={AdditiveBlending}
      />
    </mesh>
  );
}
