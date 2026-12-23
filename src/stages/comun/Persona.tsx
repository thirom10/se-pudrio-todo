/**
 * Gente de bloques para llenar los fondos: parados, sentados o caminando, con ropa y pelo a elección.
 * Es liviana y no se mueve sola: varias personas entran en un `Fundido` y salen en un solo dibujo.
 */
import type { ReactNode } from 'react';
import { BoxGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { unaVez } from '../../scenes/geometria';
import type { V3 } from '../../scenes/encuadres';

export interface Aspecto {
  piel?: string;
  ropa: string;
  pantalon: string;
  pelo: string;
  peinado?: 'corto' | 'largo' | 'rodete' | 'pelado' | 'gorro';
  detalle?: string;
  zapatos?: string;
  barba?: boolean;
  /** Cartera o mochila. */
  bolso?: string;
}

/** Bloque con el canto apenas redondeado; las piezas finitas van rectas. */
function taco(w: number, h: number, d: number): BufferGeometry {
  if (Math.min(w, h, d) < 0.06) return unaVez(`tr${w}|${h}|${d}`, () => new BoxGeometry(w, h, d));
  return unaVez(
    `tc${w}|${h}|${d}`,
    () => new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.16),
  );
}

export function Taco({ tam, pos, giro, color }: { tam: V3; pos: V3; giro?: V3; color: string }) {
  return (
    <mesh geometry={taco(...tam)} position={pos} rotation={giro ?? [0, 0, 0]} castShadow>
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

function Cabeza({ a }: { a: Aspecto }) {
  const piel = a.piel ?? '#d9a47c';
  const peinado = a.peinado ?? 'corto';
  return (
    <>
      <Taco tam={[0.24, 0.29, 0.24]} pos={[0, 0.15, 0]} color={piel} />
      <Taco tam={[0.05, 0.07, 0.05]} pos={[0, 0.13, 0.13]} color={piel} />
      {[-0.058, 0.058].map((x) => (
        <group key={x}>
          <Taco tam={[0.036, 0.034, 0.01]} pos={[x, 0.18, 0.122]} color="#1c1512" />
          <Taco tam={[0.066, 0.016, 0.014]} pos={[x, 0.22, 0.122]} color={a.pelo} />
        </group>
      ))}
      <Taco tam={[0.09, 0.018, 0.012]} pos={[0, 0.06, 0.122]} color="#8a4b40" />
      {a.barba && <Taco tam={[0.25, 0.1, 0.25]} pos={[0, 0.04, -0.002]} color={a.pelo} />}
      {peinado === 'gorro' ? (
        <>
          <Taco tam={[0.27, 0.13, 0.27]} pos={[0, 0.29, 0]} color={a.detalle ?? '#a5282f'} />
          <Taco tam={[0.28, 0.05, 0.28]} pos={[0, 0.235, 0]} color="#e8e4da" />
        </>
      ) : (
        peinado !== 'pelado' && (
          <>
            <Taco tam={[0.26, 0.09, 0.26]} pos={[0, 0.3, -0.004]} color={a.pelo} />
            <Taco tam={[0.26, 0.2, 0.07]} pos={[0, 0.21, -0.105]} color={a.pelo} />
          </>
        )
      )}
      {peinado === 'largo' && (
        <>
          <Taco tam={[0.28, 0.44, 0.09]} pos={[0, 0.08, -0.11]} color={a.pelo} />
          {[-0.13, 0.13].map((x) => (
            <Taco key={x} tam={[0.05, 0.34, 0.16]} pos={[x, 0.12, -0.04]} color={a.pelo} />
          ))}
        </>
      )}
      {peinado === 'rodete' && (
        <Taco tam={[0.13, 0.12, 0.13]} pos={[0, 0.38, -0.07]} color={a.pelo} />
      )}
    </>
  );
}

/** Brazo desde el hombro. `hombro` y `codo` en radianes, para adelante. */
function Brazo({
  a,
  lado,
  hombro,
  codo,
  children,
}: {
  a: Aspecto;
  lado: 1 | -1;
  hombro: number;
  codo: number;
  children?: ReactNode;
}) {
  return (
    <group position={[lado * 0.23, 0.46, 0]} rotation={[-hombro, 0, lado * 0.07]}>
      <Taco tam={[0.12, 0.32, 0.13]} pos={[0, -0.13, 0]} color={a.ropa} />
      <group position-y={-0.27} rotation-x={-codo}>
        <Taco tam={[0.1, 0.25, 0.11]} pos={[0, -0.1, 0]} color={a.ropa} />
        <Taco tam={[0.08, 0.09, 0.08]} pos={[0, -0.25, 0]} color={a.piel ?? '#d9a47c'} />
        <group position={[0, -0.28, 0.03]}>{children}</group>
      </group>
    </group>
  );
}

export type Pose = 'parado' | 'sentado' | 'celular' | 'mate' | 'brazos-cruzados' | 'charla';

const BRAZOS: Record<Pose, readonly [V3, V3]> = {
  // [hombro, codo, 0] del izquierdo y del derecho.
  parado: [
    [0.04, 0.12, 0],
    [-0.05, 0.16, 0],
  ],
  sentado: [
    [0.45, 0.8, 0],
    [0.5, 0.7, 0],
  ],
  celular: [
    [0.1, 0.15, 0],
    [0.62, 1.45, 0],
  ],
  mate: [
    [0.12, 0.3, 0],
    [0.5, 1.7, 0],
  ],
  'brazos-cruzados': [
    [0.55, 1.5, 0],
    [0.6, 1.35, 0],
  ],
  charla: [
    [0.75, 1, 0],
    [0.1, 0.4, 0],
  ],
};

/** De la cintura para arriba, con el origen en la cadera. */
export function MedioCuerpo({ a, pose, mira = 0 }: { a: Aspecto; pose: Pose; mira?: number }) {
  const [izq, der] = BRAZOS[pose];
  return (
    <>
      <Taco tam={[0.38, 0.52, 0.22]} pos={[0, 0.27, 0]} color={a.ropa} />
      {a.detalle && <Taco tam={[0.385, 0.09, 0.225]} pos={[0, 0.34, 0]} color={a.detalle} />}
      <Taco tam={[0.11, 0.1, 0.11]} pos={[0, 0.56, 0]} color={a.piel ?? '#d9a47c'} />
      <Brazo a={a} lado={-1} hombro={izq[0]} codo={izq[1]} />
      <Brazo a={a} lado={1} hombro={der[0]} codo={der[1]}>
        {pose === 'celular' && (
          <Taco tam={[0.075, 0.02, 0.14]} pos={[-0.02, 0, 0.05]} color="#15181c" />
        )}
        {pose === 'mate' && (
          <>
            <Taco tam={[0.075, 0.08, 0.075]} pos={[-0.02, 0, 0.05]} color="#6b4327" />
            <Taco tam={[0.012, 0.012, 0.14]} pos={[-0.02, 0.05, 0.02]} color="#c9ccce" />
          </>
        )}
      </Brazo>
      <group position={[0, 0.6, 0.01]} rotation={[pose === 'celular' ? 0.35 : 0, mira, 0]}>
        <Cabeza a={a} />
      </group>
      {a.bolso && (
        <>
          <Taco tam={[0.3, 0.24, 0.12]} pos={[0.24, 0.02, 0.1]} color={a.bolso} />
          <Taco tam={[0.03, 0.66, 0.26]} pos={[0, 0.3, 0]} giro={[0, 0, 0.7]} color={a.bolso} />
        </>
      )}
    </>
  );
}

/** Persona quieta. Sentada, el asiento va a 0,5 m y las piernas para +z. */
export function Persona({
  a,
  pos,
  giro = 0,
  pose = 'parado',
  sentado = pose === 'sentado',
  mira,
  escala = 1,
}: {
  a: Aspecto;
  pos: V3;
  giro?: number;
  pose?: Pose;
  sentado?: boolean;
  /** Hacia dónde gira la cabeza (radianes). */
  mira?: number;
  escala?: number;
}) {
  const zapatos = a.zapatos ?? '#2a2c30';
  return (
    <group position={pos} rotation-y={giro} scale={escala}>
      <group position-y={sentado ? 0.5 : 0.86}>
        <MedioCuerpo a={a} pose={pose} mira={mira} />
      </group>
      {[-0.1, 0.1].map((x) =>
        sentado ? (
          <group key={x}>
            <Taco tam={[0.16, 0.16, 0.46]} pos={[x, 0.56, 0.2]} color={a.pantalon} />
            <Taco tam={[0.14, 0.44, 0.15]} pos={[x, 0.3, 0.38]} color={a.pantalon} />
            <Taco tam={[0.12, 0.09, 0.26]} pos={[x, 0.05, 0.43]} color={zapatos} />
          </group>
        ) : (
          <group key={x}>
            <Taco tam={[0.16, 0.82, 0.18]} pos={[x, 0.47, 0]} color={a.pantalon} />
            <Taco tam={[0.12, 0.09, 0.26]} pos={[x, 0.05, 0.04]} color={zapatos} />
          </group>
        ),
      )}
    </group>
  );
}
