/**
 * Elige cómo dibujar un personaje: su `modelo.glb` si la carpeta lo trae, si no el de bloques.
 * Todavía no hay ningún `.glb` (los hace Pollo), así que hoy siempre sale el de bloques.
 */
import { Suspense, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import type { Group } from 'three';
import type { Ficha } from '../characters/ficha';
import { LuchadorBloques } from './LuchadorBloques';
import type { Lectura } from './LuchadorBloques';

const MODELOS = import.meta.glob('../characters/*/modelo.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

function urlDelModelo(id: string): string | undefined {
  return MODELOS[`../characters/${id}/modelo.glb`];
}

interface Props {
  ficha: Ficha;
  leer: (t: number) => Lectura;
  /** Distingue luchadores con la misma ficha (ver `LuchadorBloques`). */
  clave?: string;
  /** Utilería en la mano derecha (sólo el modelo de bloques por ahora). */
  enMano?: ReactNode;
  /** Utilería entre las dos manos. */
  entreManos?: ReactNode;
  /** Utilería que cuelga de la mano derecha. */
  colgando?: ReactNode;
  /** Utilería en la boca (un cigarrillo). */
  enBoca?: ReactNode;
  /** Utilería arriba de la cabeza. */
  enCabeza?: ReactNode;
  /** Utilería pegada al cuerpo desde los pies: una moto, las llamas. */
  montura?: ReactNode;
}

export function Luchador({ ficha, leer, ...resto }: Props) {
  const url = urlDelModelo(ficha.id);
  const bloques = <LuchadorBloques ficha={ficha} leer={leer} {...resto} />;
  if (!url) return bloques;
  return (
    <Suspense fallback={bloques}>
      <ModeloGlb url={url} leer={leer} />
    </Suspense>
  );
}

/** Modelo de Pollo, sin animaciones todavía: solo se ubica y gira según el motor. */
function ModeloGlb({ url, leer }: { url: string; leer: (t: number) => Lectura }) {
  const gltf = useGLTF(url);
  const escena = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  const raiz = useRef<Group>(null);
  useFrame((estado) => {
    const l = leer(estado.clock.elapsedTime);
    if (!raiz.current) return;
    raiz.current.visible = l.visible !== false;
    raiz.current.position.set(l.x, l.y, l.z ?? 0);
    raiz.current.rotation.set(
      l.pose.lie ? -Math.PI / 2 : 0,
      l.rumbo ?? (l.facing * Math.PI) / 2,
      0,
    );
  });
  return (
    <group ref={raiz}>
      <primitive object={escena} />
    </group>
  );
}
