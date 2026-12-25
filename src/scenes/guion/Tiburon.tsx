/**
 * El tiburón de Mateo: mira a +z y el origen queda a la altura de los pies del que lo monta, que va
 * sentado en el lomo agarrado de la aleta. Mueve la cola y tira tarascones. `Aleta` es lo que se ve
 * cuando ya se metió abajo del piso.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferAttribute,
  Color,
  ConeGeometry,
  LatheGeometry,
  SphereGeometry,
  Vector2,
} from 'three';
import type { BufferGeometry, Group } from 'three';
import { bloque, unaVez, unir } from '../geometria';
import { Humo } from './humo';

/** Altura del centro del cuerpo. */
const Y = 0.44;
const LOMO = '#5b7d99';
const PANZA = '#e9eff2';

/** Pinta el lomo gris azulado y la panza blanca, con el corte ondulado. */
function dosColores(g: BufferGeometry): BufferGeometry {
  const p = g.attributes.position!;
  const c = new Float32Array(p.count * 3);
  const [lomo, panza] = [new Color(LOMO), new Color(PANZA)];
  for (let i = 0; i < p.count; i++) {
    const corte = -0.08 + Math.sin(p.getZ(i) * 4) * 0.03;
    const k = p.getY(i) > corte ? lomo : panza;
    c.set([k.r, k.g, k.b], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
}

const cuerpo = () =>
  unaVez('tiburon-cuerpo', () => {
    const perfil = [
      [0.0, -1.5],
      [0.07, -1.46],
      [0.12, -1.15],
      [0.24, -0.7],
      [0.36, -0.2],
      [0.42, 0.25],
      [0.41, 0.6],
      [0.35, 0.95],
      [0.25, 1.22],
      [0.13, 1.42],
      [0.0, 1.5],
    ].map(([r, z]) => new Vector2(r, z));
    const g = new LatheGeometry(perfil, 22).rotateX(Math.PI / 2);
    // La trompa apunta un poco para arriba y le deja lugar a la boca.
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const [y, z] = [p.getY(i), p.getZ(i)];
      const boca = Math.max(0, z - 0.7);
      p.setY(i, y < 0 ? y * (1 - boca * 0.95) + boca * 0.1 : y * 0.98 + boca * 0.05);
    }
    g.computeVertexNormals();
    return dosColores(g);
  });

const aletas = () =>
  unir('tiburon-aletas', () => [
    // La del lomo, de donde se agarra.
    ...aletaDorsal(0.38, 0.52),
    ...[1, -1].map((s) => ({
      g: bloque(0.5, 0.05, 0.26, 0.022),
      pos: [s * 0.52, -0.2, 0.32] as const,
      rot: [0.1, s * 0.5, -s * 0.42] as const,
    })),
    { g: bloque(0.04, 0.14, 0.16, 0.016), pos: [0, 0.2, -0.86], rot: [-0.5, 0, 0] },
  ]);

/** Aleta en punta, tirada para atrás: dos bloques y el filo. */
function aletaDorsal(alto: number, z: number) {
  return [
    {
      g: new ConeGeometry(alto * 0.62, alto * 1.5, 4).rotateY(Math.PI / 4).scale(0.16, 1, 1),
      pos: [0, 0.34 + alto * 0.55, z - 0.06] as const,
      rot: [-0.38, 0, 0] as const,
    },
  ];
}

const cola = () =>
  unir('tiburon-cola', () => [
    { g: bloque(0.045, 0.52, 0.17, 0.02), pos: [0, 0.24, -0.16], rot: [-0.62, 0, 0] },
    { g: bloque(0.045, 0.34, 0.15, 0.02), pos: [0, -0.15, -0.12], rot: [0.62, 0, 0] },
  ]);

const dientes = (abajo: boolean) =>
  unir(`tiburon-dientes${abajo}`, () =>
    Array.from({ length: 9 }, (_, i) => {
      const a = ((i - 4) / 4) * 1.25;
      return {
        g: new ConeGeometry(0.022, 0.07, 4),
        pos: [Math.sin(a) * 0.185, abajo ? 0.045 : -0.03, Math.cos(a) * 0.3] as const,
        rot: [abajo ? 0 : Math.PI, 0, 0] as const,
      };
    }),
  );

const ojo = () =>
  unir('tiburon-ojo', () =>
    [1, -1].map((s) => ({
      g: new SphereGeometry(0.05, 14, 10),
      pos: [s * 0.3, 0.16, 0.98] as const,
    })),
  );
const pupila = () =>
  unir('tiburon-pupila', () =>
    [1, -1].map((s) => ({
      g: new SphereGeometry(0.03, 12, 8),
      pos: [s * 0.333, 0.158, 1.003] as const,
    })),
  );
const oscuros = () =>
  unir('tiburon-oscuros', () => [
    // Las cejas de malo y las branquias.
    ...[1, -1].flatMap((s) => [
      {
        g: bloque(0.02, 0.026, 0.13, 0.008),
        pos: [s * 0.325, 0.215, 0.99] as const,
        rot: [0.5, s * 0.3, 0] as const,
      },
      ...[0, 1, 2].map((i) => ({
        g: bloque(0.012, 0.17, 0.016, 0.005),
        pos: [s * (0.412 - i * 0.002), -0.01, 0.62 - i * 0.07] as const,
        rot: [0.18, 0, 0] as const,
      })),
    ]),
  ]);

export function Tiburon() {
  const rabo = useRef<Group>(null);
  const mandibula = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (rabo.current) rabo.current.rotation.y = Math.sin(t * 9) * 0.42;
    // Abre grande y cierra de golpe.
    if (mandibula.current) {
      const k = (t * 1.5) % 1;
      mandibula.current.rotation.x = 0.62 * (k < 0.75 ? Math.min(1, k * 2.4) : (1 - k) * 4) + 0.04;
    }
  });
  return (
    <group position-y={Y}>
      <mesh geometry={cuerpo()} castShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={aletas()} castShadow>
        <meshLambertMaterial color={LOMO} />
      </mesh>
      <group ref={rabo} position-z={-1.34}>
        <mesh geometry={cola()} castShadow>
          <meshLambertMaterial color={LOMO} />
        </mesh>
      </group>
      <mesh geometry={ojo()}>
        <meshLambertMaterial color="#f6f4ee" emissive="#55534e" />
      </mesh>
      <mesh geometry={pupila()}>
        <meshBasicMaterial color="#0b0d10" />
      </mesh>
      <mesh geometry={oscuros()}>
        <meshLambertMaterial color="#2c4153" />
      </mesh>
      {/* La boca: el paladar, los dientes y la mandíbula que se abre. */}
      <group position={[0, -0.13, 0.94]}>
        <mesh position={[0, -0.005, 0.12]} scale={[1, 0.3, 1.35]}>
          <sphereGeometry args={[0.215, 18, 12]} />
          <meshLambertMaterial color="#7d1f2b" emissive="#2a070c" />
        </mesh>
        <mesh geometry={dientes(false)} position={[0, -0.03, 0.09]}>
          <meshLambertMaterial color="#fdfbf4" emissive="#4d4b45" />
        </mesh>
        <group ref={mandibula} position={[0, -0.05, -0.08]}>
          <mesh position={[0, -0.035, 0.17]} scale={[1, 0.34, 1.45]}>
            <sphereGeometry args={[0.22, 18, 12]} />
            <meshLambertMaterial color={PANZA} />
          </mesh>
          <mesh position={[0, 0.012, 0.17]} scale={[0.86, 0.2, 1.3]}>
            <sphereGeometry args={[0.22, 18, 12]} />
            <meshLambertMaterial color="#8e2734" emissive="#2a070c" />
          </mesh>
          <mesh geometry={dientes(true)} position={[0, 0.035, 0.17]}>
            <meshLambertMaterial color="#fdfbf4" emissive="#4d4b45" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** La aleta sola, cortando el piso, con la tierra que levanta. */
export function Aleta() {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 7) * 0.08;
  });
  const geo = unir('aleta-sola', () => aletaDorsal(0.46, 0.06));
  return (
    <group>
      <group ref={g} position-y={-0.32}>
        <mesh geometry={geo} castShadow>
          <meshLambertMaterial color={LOMO} />
        </mesh>
      </group>
      <group position-z={-0.1}>
        <Humo
          cuantas={16}
          color="#b9aa94"
          opacidad={0.62}
          vida={0.6}
          tam={[0.05, 0.13]}
          adelante={-1.3}
          sube={0.4}
          abre={0.28}
        />
      </group>
    </group>
  );
}
