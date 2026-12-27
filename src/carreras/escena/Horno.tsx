/** Posa a cada corredor en una escena aparte y lo guarda ya unido (`pilotos.ts`). De a uno por vez. */
import { useMemo, useRef, useState } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { Scene } from 'three';
import type { Group } from 'three';
import type { Ficha } from '../../characters/ficha';
import { LuchadorBloques } from '../../scenes/LuchadorBloques';
import { POSES, hornear, pilotoDe } from './pilotos';
import type { PoseDePiloto } from './pilotos';

/** Cuadros que tarda en quedar quieto en la pose. */
const ESPERA = 4;
const TODAS = Object.keys(POSES) as PoseDePiloto[];

export function Horno({ fichas }: { fichas: readonly Ficha[] }) {
  // Primero todos manejando, que es lo que se ve en la largada.
  const pendientes = useMemo(
    () =>
      TODAS.flatMap((pose) => fichas.map((ficha) => ({ ficha, pose }))).filter(
        (p) => !pilotoDe(p.ficha.id, p.pose),
      ),
    [fichas],
  );
  const [i, setI] = useState(0);
  const p = pendientes[i];
  return p ? (
    <Posado key={`${p.ficha.id}|${p.pose}`} {...p} alTerminar={() => setI(i + 1)} />
  ) : null;
}

function Posado({
  ficha,
  pose,
  alTerminar,
}: {
  ficha: Ficha;
  pose: PoseDePiloto;
  alTerminar: () => void;
}) {
  const escena = useMemo(() => new Scene(), []);
  const grupo = useRef<Group>(null);
  const cuadros = useRef(0);
  useFrame(() => {
    if (++cuadros.current !== ESPERA || !grupo.current) return;
    hornear(ficha.id, pose, grupo.current);
    alTerminar();
  });
  return createPortal(
    <group ref={grupo}>
      <LuchadorBloques
        ficha={ficha}
        clave="kart"
        leer={() => ({ x: 0, y: 0, facing: 0, rapidez: 1000, caida: 1000, pose: POSES[pose] })}
      />
    </group>,
    escena,
  );
}
