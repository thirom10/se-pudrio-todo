/**
 * Las motos: la de Workill, una pistera de mucha cilindrada negra y roja, y la de Mariano, el mismo
 * fierro en azul y pelado, sin carenado y con el motor a la vista. Mira a +z y el origen es el piso
 * abajo del asiento, así sirve igual de `montura` (con él arriba) y suelta. Las ruedas giran con lo
 * que avanza de verdad.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, CanvasTexture, CylinderGeometry, TorusGeometry, Vector3 } from 'three';
import type { Group } from 'three';
import { bloque, unir } from '../geometria';
import { useDeFrente } from './aparicion';
import { Humo } from './humo';

const RUEDA = 0.33;
const [ADELANTE, ATRAS] = [0.78, -0.72];
const CRUZADO = [0, Math.PI / 2, 0] as const;

const goma = () =>
  unir('moto-goma', () => [
    { g: new TorusGeometry(RUEDA - 0.075, 0.075, 12, 34), pos: [0, 0, 0], rot: CRUZADO },
  ]);
const llanta = () =>
  unir('moto-llanta', () => [
    { g: new TorusGeometry(RUEDA - 0.13, 0.018, 8, 30), pos: [0, 0, 0], rot: CRUZADO },
    { g: new CylinderGeometry(0.05, 0.05, 0.1, 14), pos: [0, 0, 0], rot: [0, 0, Math.PI / 2] },
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * Math.PI * 2;
      return {
        g: bloque(0.03, 0.2, 0.036, 0.008),
        pos: [0, Math.cos(a) * 0.115, Math.sin(a) * 0.115] as const,
        rot: [a, 0, 0] as const,
      };
    }),
  ]);
const disco = () =>
  unir('moto-disco', () =>
    [1, -1].map((s) => ({
      g: new CylinderGeometry(0.13, 0.13, 0.008, 24),
      pos: [s * 0.045, 0, 0] as const,
      rot: [0, 0, Math.PI / 2] as const,
    })),
  );

/** Motor, cuadro, basculante y todo lo que va oscuro. */
const negro = () =>
  unir('moto-negro', () => [
    { g: bloque(0.27, 0.27, 0.36, 0.05), pos: [0, 0.42, 0.1] },
    ...[0, 1, 2, 3, 4].map((i) => ({
      g: bloque(0.3, 0.012, 0.22, 0.004),
      pos: [0, 0.5 + i * 0.03, 0.2 - i * 0.012] as const,
      rot: [-0.25, 0, 0] as const,
    })),
    ...[1, -1].map((s) => ({
      g: bloque(0.035, 0.06, 0.66, 0.014),
      pos: [s * 0.105, 0.36, -0.42] as const,
      rot: [0.04, 0, 0] as const,
    })),
    // Asiento de dos cuerpos.
    { g: bloque(0.24, 0.07, 0.34, 0.03), pos: [0, 0.8, -0.12], rot: [-0.06, 0, 0] },
    { g: bloque(0.18, 0.06, 0.22, 0.025), pos: [0, 0.885, -0.42], rot: [0.16, 0, 0] },
    // Manubrio, puños y espejos.
    ...[1, -1].flatMap((s) => [
      {
        g: new CylinderGeometry(0.013, 0.013, 0.24, 10),
        pos: [s * 0.2, 1.05, 0.54] as const,
        rot: [0, s * 0.3, Math.PI / 2] as const,
      },
      {
        g: new CylinderGeometry(0.02, 0.02, 0.12, 12),
        pos: [s * 0.31, 1.05, 0.505] as const,
        rot: [0, s * 0.3, Math.PI / 2] as const,
      },
      {
        g: new CylinderGeometry(0.006, 0.006, 0.17, 6),
        pos: [s * 0.24, 1.13, 0.56] as const,
        rot: [0.2, 0, -s * 0.5] as const,
      },
      {
        g: bloque(0.11, 0.055, 0.02, 0.014),
        pos: [s * 0.29, 1.21, 0.57] as const,
        rot: [0, s * 0.2, 0] as const,
      },
    ]),
    { g: bloque(0.16, 0.07, 0.03, 0.012), pos: [0, 1.08, 0.6], rot: [-0.7, 0, 0] },
    // Porta patente y posapiés.
    { g: bloque(0.05, 0.03, 0.3, 0.01), pos: [0, 0.74, -0.76], rot: [0.75, 0, 0] },
    {
      g: new CylinderGeometry(0.016, 0.016, 0.52, 10),
      pos: [0, 0.3, 0.06],
      rot: [0, 0, Math.PI / 2],
    },
  ]);
const pintura = (pelada: boolean) =>
  unir(`moto-pintura${pelada}`, () => [
    // Tanque, con las rodilleras marcadas.
    { g: bloque(0.3, 0.2, 0.42, 0.085), pos: [0, 0.89, 0.24], rot: [0.12, 0, 0] },
    { g: bloque(0.22, 0.09, 0.16, 0.04), pos: [0, 0.83, 0.02], rot: [0.2, 0, 0] },
    // Carenado y máscara, o las cachas de los costados.
    ...(pelada
      ? [1, -1].map((s) => ({
          g: bloque(0.024, 0.17, 0.26, 0.012),
          pos: [s * 0.118, 0.66, -0.2] as const,
          rot: [0.12, 0, 0] as const,
        }))
      : [
          ...[1, -1].map((s) => ({
            g: bloque(0.03, 0.34, 0.4, 0.014),
            pos: [s * 0.16, 0.6, 0.38] as const,
            rot: [-0.32, s * -0.08, 0] as const,
          })),
          {
            g: bloque(0.26, 0.22, 0.2, 0.07),
            pos: [0, 0.93, 0.68] as const,
            rot: [0.32, 0, 0] as const,
          },
        ]),
    // Cola levantada y guardabarros.
    { g: bloque(0.2, 0.09, 0.4, 0.04), pos: [0, 0.85, -0.5], rot: [0.26, 0, 0] },
    { g: bloque(0.12, 0.03, 0.34, 0.014), pos: [0, 0.69, 0.76], rot: [0.12, 0, 0] },
    ...(pelada ? [] : [{ g: bloque(0.24, 0.1, 0.36, 0.04), pos: [0, 0.26, 0.14] as const }]),
  ]);
/** Lo que se ve sin el carenado: los caños del cuadro, el radiador y el farol redondo. */
const alAire = () =>
  unir('moto-al-aire', () => [
    ...[1, -1].flatMap((s) => [
      {
        g: new CylinderGeometry(0.018, 0.018, 0.5, 12),
        pos: [s * 0.11, 0.64, 0.42] as const,
        rot: [0.5, 0, 0] as const,
      },
      {
        g: new CylinderGeometry(0.018, 0.018, 0.62, 12),
        pos: [s * 0.12, 0.73, 0.2] as const,
        rot: [1.2, 0, 0] as const,
      },
    ]),
    { g: bloque(0.2, 0.24, 0.04, 0.012), pos: [0, 0.62, 0.46], rot: [-0.12, 0, 0] },
    { g: new CylinderGeometry(0.105, 0.075, 0.13, 22), pos: [0, 0.94, 0.7], rot: [1.45, 0, 0] },
  ]);
const metal = () =>
  unir('moto-metal', () => [
    ...[1, -1].map((s) => ({
      g: new CylinderGeometry(0.024, 0.03, 0.8, 14),
      pos: [s * 0.095, 0.66, 0.655] as const,
      rot: [-0.34, 0, 0] as const,
    })),
    {
      g: new CylinderGeometry(0.028, 0.028, 0.42, 12),
      pos: [-0.1, 0.25, -0.06],
      rot: [1.45, 0, 0],
    },
    {
      g: new CylinderGeometry(0.056, 0.046, 0.46, 16),
      pos: [-0.17, 0.47, -0.46],
      rot: [-1.15, 0, 0],
    },
    { g: new CylinderGeometry(0.03, 0.03, 0.2, 10), pos: [0, 0.5, -0.3], rot: [0.5, 0, 0] },
  ]);
const blanco = (pelada: boolean) =>
  unir(`moto-blanco${pelada}`, () => [
    ...(pelada ? [] : [1, -1]).map((s) => ({
      g: bloque(0.006, 0.05, 0.26, 0.002),
      pos: [s * 0.177, 0.66, 0.38] as const,
      rot: [-0.5, s * -0.08, 0] as const,
    })),
    { g: bloque(0.15, 0.085, 0.008, 0.003), pos: [0, 0.6, -0.87], rot: [0.3, 0, 0] },
  ]);

let halo: CanvasTexture | null = null;
function resplandor(): CanvasTexture {
  if (halo) return halo;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,250,230,1)');
    r.addColorStop(0.2, 'rgba(255,238,190,.55)');
    r.addColorStop(1, 'rgba(255,225,160,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  }
  halo = new CanvasTexture(c);
  return halo;
}

const ahora = new Vector3();

function Moto({ color, pelada = false }: { color: string; pelada?: boolean }) {
  const todo = useRef<Group>(null);
  const cuerpo = useRef<Group>(null);
  const ruedas = useRef<(Group | null)[]>([]);
  const faro = useRef<Group>(null);
  const antes = useRef(new Vector3());
  const deFrente = useDeFrente();
  useFrame(({ clock, camera }) => {
    const g = todo.current;
    if (!g) return;
    g.getWorldPosition(ahora);
    const paso = ahora.distanceTo(antes.current);
    antes.current.copy(ahora);
    // Un salto grande es un corte, no un avance.
    if (paso < 1) for (const r of ruedas.current) if (r) r.rotation.x += paso / RUEDA;
    // El motor en marcha la hace vibrar.
    const t = clock.elapsedTime;
    if (cuerpo.current) cuerpo.current.position.y = Math.sin(t * 71) * 0.0022;
    if (faro.current) deFrente(faro.current, camera);
  });
  return (
    <group ref={todo}>
      {[ADELANTE, ATRAS].map((z, i) => (
        <group
          key={z}
          position={[0, RUEDA, z]}
          ref={(g) => {
            ruedas.current[i] = g;
          }}
        >
          <mesh geometry={goma()} castShadow>
            <meshLambertMaterial color="#131316" />
          </mesh>
          <mesh geometry={llanta()}>
            <meshLambertMaterial color={pelada ? '#9aa0a7' : color} />
          </mesh>
          <mesh geometry={disco()}>
            <meshLambertMaterial color="#8f949b" />
          </mesh>
        </group>
      ))}
      <group ref={cuerpo}>
        <mesh geometry={negro()} castShadow>
          <meshLambertMaterial color="#1c1d21" />
        </mesh>
        <mesh geometry={pintura(pelada)} castShadow>
          <meshLambertMaterial color={color} />
        </mesh>
        {pelada && (
          <mesh geometry={alAire()} castShadow>
            <meshLambertMaterial color="#2b2d33" />
          </mesh>
        )}
        <mesh geometry={metal()} castShadow>
          <meshLambertMaterial color="#a3a8ae" />
        </mesh>
        <mesh geometry={blanco(pelada)}>
          <meshLambertMaterial color="#f1efe8" />
        </mesh>
        <mesh position={[0, 0.94, 0.785]} rotation-x={0.32} scale={[1, 0.6, 0.35]}>
          <sphereGeometry args={[0.095, 18, 12]} />
          <meshBasicMaterial color="#fff6da" />
        </mesh>
        <mesh position={[0, 0.89, -0.705]}>
          <boxGeometry args={[0.12, 0.035, 0.02]} />
          <meshBasicMaterial color="#ff2d20" />
        </mesh>
        <group ref={faro} position={[0, 0.94, 0.86]}>
          <mesh>
            <planeGeometry args={[0.8, 0.8]} />
            <meshBasicMaterial
              map={resplandor()}
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
              opacity={0.75}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export function MotoDeWorkill() {
  return <Moto color="#c3252c" />;
}

export function MotoDeMariano() {
  return <Moto color="#2553a0" pelada />;
}

/** Lo que levanta la goma de atrás al derrapar. */
export function HumoDeGoma() {
  return (
    <Humo
      cuantas={26}
      color="#d9d6d0"
      opacidad={0.5}
      vida={1.1}
      tam={[0.12, 0.5]}
      sube={0.35}
      abre={0.7}
      rafaga={0.45}
    />
  );
}
