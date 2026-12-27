/** Lo que hay suelto en la pista: cajas, empanadas, bugs, barriles, charcos y el semáforo. */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Object3D } from 'three';
import type { BufferGeometry, Group, InstancedMesh, MeshBasicMaterial } from 'three';
import { useCarreras } from '../estado';
import { TICKS_LARGADA } from '../motor/constantes';
import { puntoEn } from '../motor/pista';
import type { Carrera, Pista } from '../motor/tipos';
import { MATE } from './mate';
import { ARCO } from './comunes';
import { Obra } from './obra';

const pieza = new Object3D();

function unaSola(hacer: (o: Obra) => void): () => BufferGeometry {
  let g: BufferGeometry | null = null;
  return () => {
    if (!g) {
      const o = new Obra();
      hacer(o);
      g = o.una();
    }
    return g;
  };
}

/** Un paquete de npm: nadie sabe qué trae adentro. */
const caja = unaSola((o) => {
  o.caja([0, 0, 0], [1.15, 1.15, 1.15], '#c98d4f');
  for (const s of [1, -1]) {
    o.caja([s * 0.585, 0, 0], [0.02, 1.15, 0.24], '#e6c58f');
    o.caja([0, s * 0.585, 0], [0.24, 0.02, 1.17], '#e6c58f');
    // El signo de pregunta, a bloques, en las cuatro caras.
    for (const giro of [0, Math.PI / 2])
      o.en([0, 0, 0], giro + (s > 0 ? 0 : Math.PI), () => {
        const z = 0.6;
        const rojo = '#c5231d';
        o.caja([0, 0.34, z], [0.4, 0.12, 0.05], rojo);
        o.caja([-0.2, 0.26, z], [0.12, 0.16, 0.05], rojo);
        o.caja([0.2, 0.2, z], [0.12, 0.28, 0.05], rojo);
        o.caja([0.06, 0.03, z], [0.2, 0.12, 0.05], rojo);
        o.caja([0, -0.1, z], [0.12, 0.18, 0.05], rojo);
        o.caja([0, -0.34, z], [0.13, 0.13, 0.05], rojo);
      });
  }
});

const empanada = unaSola((o) => {
  o.esfera([0, 0, 0], [0.42, 0.3, 0.17], '#d99a45');
  o.caja([0, -0.13, 0], [0.8, 0.12, 0.1], '#c98434');
  // El repulgue.
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    o.bocha([Math.cos(a) * 0.42, Math.sin(a) * 0.3, 0], 0.075, '#b8742a', 0);
  }
});

const bug = unaSola((o) => {
  o.bocha([0, 0.55, 0], [0.5, 0.42, 0.7], '#c5231d');
  o.bocha([0, 0.6, 0.72], [0.34, 0.3, 0.3], '#17181b');
  for (const s of [1, -1]) {
    o.esfera([s * 0.15, 0.72, 0.95], 0.09, '#f4f1e8');
    o.cilindro([s * 0.16, 1, 0.9], 0.02, 0.02, 0.42, '#17181b', 5, [0.5, 0, -s * 0.4]);
    for (const z of [-0.35, 0.05, 0.42])
      o.caja([s * 0.6, 0.3, z], [0.5, 0.07, 0.07], '#17181b', [0, 0, -s * 0.6]);
    for (const z of [-0.3, 0.2]) o.bocha([s * 0.3, 0.86, z], 0.11, '#17181b', 0);
  }
  o.caja([0, 0.96, -0.05], [0.04, 0.05, 1.1], '#17181b');
});

/** Acostado en X, para que ruede. */
const barril = unaSola((o) => {
  const acostado: [number, number, number] = [0, 0, Math.PI / 2];
  o.cilindro([0, 0, 0], 0.62, 0.62, 1.3, '#8a5a2e', 12, acostado);
  for (const x of [-0.5, 0, 0.5]) o.cilindro([x, 0, 0], 0.66, 0.66, 0.12, '#4a4f57', 12, acostado);
  for (const s of [1, -1]) o.caja([s * 0.66, 0.25, 0], [0.03, 0.5, 0.2], '#e6c58f');
});

const charco = unaSola((o) => {
  o.cilindro([0, 0.02, 0], 1.15, 1.2, 0.04, '#e0a92e', 14);
  for (const [x, z, r] of [
    [0.85, 0.5, 0.55],
    [-0.8, 0.6, 0.5],
    [-0.5, -0.9, 0.55],
    [0.7, -0.75, 0.42],
  ] as const)
    o.cilindro([x, 0.018, z], r, r, 0.036, '#e0a92e', 12);
  for (let i = 0; i < 16; i++)
    o.bocha(
      [
        Math.sin(i * 2.4) * (0.2 + (i % 5) * 0.22),
        0.05,
        Math.cos(i * 2.4) * (0.2 + (i % 5) * 0.22),
      ],
      0.09 + (i % 3) * 0.04,
      '#fff3cf',
      0,
    );
  // El vaso que la causó.
  o.cilindro([0.3, 0.2, 0.2], 0.18, 0.15, 0.5, '#f2efe6', 10, [0, 0.6, Math.PI / 2]);
});

const MAX_TIROS = 16;
const MAX_CHARCOS = 14;

export function Cosas() {
  const cajas = useRef<InstancedMesh>(null);
  const empanadas = useRef<InstancedMesh>(null);
  const bugs = useRef<InstancedMesh>(null);
  const barriles = useRef<InstancedMesh>(null);
  const charcos = useRef<InstancedMesh>(null);
  const cuantas = useCarreras((s) => s.carrera?.cajas.length ?? 0);
  const cuantasEmpanadas = useCarreras((s) => s.carrera?.empanadas.length ?? 0);

  useFrame(({ clock }) => {
    const { carrera: c } = useCarreras.getState();
    if (!c) return;
    const t = clock.elapsedTime;
    /** Reaparece creciendo de a poco. */
    const tamano = (vuelve: number) =>
      vuelve > c.tick ? 0 : vuelve === 0 ? 1 : Math.min(1, (c.tick - vuelve) / 14 + 0.05);
    poner(cajas.current, c.cajas, cuantas, (o, i) => {
      pieza.position.set(o.x, o.y + 0.95 + Math.sin(t * 2.2 + i) * 0.1, o.z);
      pieza.rotation.set(0, t * 1.1 + i, 0);
      pieza.scale.setScalar(tamano(o.vuelve));
    });
    poner(empanadas.current, c.empanadas, cuantasEmpanadas, (o, i) => {
      pieza.position.set(o.x, o.y + 0.65 + Math.sin(t * 3 + i * 0.7) * 0.07, o.z);
      pieza.rotation.set(0, t * 2.4 + i * 0.4, 0);
      pieza.scale.setScalar(tamano(o.vuelve) * 1.15);
    });
    poner(
      bugs.current,
      c.tiros.filter((o) => o.tipo === 'bug'),
      MAX_TIROS,
      (o) => {
        pieza.position.set(o.x, o.y + Math.abs(Math.sin(t * 24)) * 0.12, o.z);
        pieza.rotation.set(0, o.rumbo, Math.sin(t * 30) * 0.12);
        pieza.scale.setScalar(1.15);
      },
    );
    poner(
      barriles.current,
      c.tiros.filter((o) => o.tipo === 'barril'),
      MAX_TIROS,
      (o) => {
        pieza.position.set(o.x, o.y + 0.66, o.z);
        pieza.rotation.set(o.hecho / 0.66, o.rumbo, 0, 'YXZ');
        pieza.scale.setScalar(1);
      },
    );
    pieza.rotation.order = 'XYZ';
    poner(charcos.current, c.charcos, MAX_CHARCOS, (o) => {
      pieza.position.set(o.x, o.y + 0.07, o.z);
      pieza.rotation.set(0, o.id * 1.7, 0);
      pieza.scale.setScalar(Math.min(1, (50 - o.seguro) / 12 + 0.2, o.vida / 20));
    });
  });

  return (
    <>
      <Tanda malla={cajas} geometria={caja()} cuantas={cuantas} />
      <Tanda malla={empanadas} geometria={empanada()} cuantas={cuantasEmpanadas} />
      <Tanda malla={bugs} geometria={bug()} cuantas={MAX_TIROS} />
      <Tanda malla={barriles} geometria={barril()} cuantas={MAX_TIROS} />
      <Tanda malla={charcos} geometria={charco()} cuantas={MAX_CHARCOS} sombra={false} />
    </>
  );
}

function poner<T>(
  malla: InstancedMesh | null,
  lista: readonly T[],
  tope: number,
  acomodar: (o: T, i: number) => void,
): void {
  if (!malla) return;
  const n = Math.min(lista.length, tope);
  malla.count = n;
  for (let i = 0; i < n; i++) {
    acomodar(lista[i]!, i);
    pieza.updateMatrix();
    malla.setMatrixAt(i, pieza.matrix);
  }
  malla.instanceMatrix.needsUpdate = true;
}

function Tanda({
  malla,
  geometria,
  cuantas,
  sombra = true,
}: {
  malla: React.RefObject<InstancedMesh | null>;
  geometria: BufferGeometry;
  cuantas: number;
  sombra?: boolean;
}) {
  if (!cuantas) return null;
  return (
    <instancedMesh
      ref={malla}
      args={[geometria, MATE, cuantas]}
      castShadow={sombra}
      receiveShadow
      frustumCulled={false}
    />
  );
}

/** Las luces de la largada, colgadas del arco. */
export function Semaforo({ pista }: { pista: Pista }) {
  const luces = useRef<Group>(null);
  const p = useMemo(() => puntoEn(pista, ARCO.s, 0), [pista]);
  useLayoutEffect(() => {
    // Mira a los que esperan, que están atrás.
    luces.current?.rotation.set(0, p.rumbo + Math.PI, 0);
  }, [p]);
  useFrame(() => {
    const c: Carrera | null = useCarreras.getState().carrera;
    if (!c || !luces.current) return;
    const falta = TICKS_LARGADA - c.tick;
    const prendidas = falta > 180 ? 0 : falta > 120 ? 1 : falta > 60 ? 2 : 3;
    luces.current.children.forEach((m, i) => {
      const material = (m as InstancedMesh).material as unknown as MeshBasicMaterial;
      material.color.set(falta <= 0 ? '#5dff7a' : i < prendidas ? '#ff3b30' : '#3a2020');
    });
  });
  return (
    <group ref={luces} position={[p.x, p.y + ARCO.alto - 0.6, p.z]}>
      {[0.85, 0, -0.85].map((x) => (
        <mesh key={x} position={[x, 0, 0.42]}>
          <sphereGeometry args={[0.33, 16, 12]} />
          <meshBasicMaterial />
        </mesh>
      ))}
    </group>
  );
}
