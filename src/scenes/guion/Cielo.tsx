/**
 * El set del cielo, para lo que pasa bien arriba del escenario: una cúpula pintada con los campos
 * allá abajo, las nubes que suben al caer y el avión de carga del que se tira Mateo. El origen es el
 * centro de la cúpula.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BackSide,
  CanvasTexture,
  CylinderGeometry,
  LatheGeometry,
  Object3D,
  SRGBColorSpace,
  Vector2,
} from 'three';
import type { Group, InstancedMesh } from 'three';
import { bloque, unir } from '../geometria';
import { useDesdeQueAparece } from './aparicion';
import { azar } from './pedazos';

const RADIO = 30;
const guia = new Object3D();

let pintura: CanvasTexture | null = null;
function cupula(): CanvasTexture {
  if (pintura) return pintura;
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const g = c.getContext('2d');
  if (g) {
    const r = azar(404);
    const cielo = g.createLinearGradient(0, 0, 0, 560);
    cielo.addColorStop(0, '#1f6fc6');
    cielo.addColorStop(0.72, '#62aee8');
    cielo.addColorStop(1, '#c2e1f6');
    g.fillStyle = cielo;
    g.fillRect(0, 0, 2048, 560);
    // Los campos: manzanas de distintos verdes, con la bruma del horizonte arriba.
    const verdes = ['#7da35b', '#93b567', '#b9b46a', '#678f4f', '#a9c27a', '#8a9c55'];
    for (let y = 556; y < 1024; y += 34)
      for (let x = 0; x < 2048; x += 64) {
        g.fillStyle = verdes[Math.floor(r() * verdes.length)]!;
        g.fillRect(x, y, 65, 35);
        if (r() < 0.16) {
          g.fillStyle = '#e8e2d2';
          for (let k = 0; k < 9; k++) g.fillRect(x + r() * 54, y + r() * 26, 5, 4);
        }
      }
    g.strokeStyle = '#d9cfae';
    g.lineWidth = 5;
    for (const x of [300, 900, 1500]) {
      g.beginPath();
      g.moveTo(x, 556);
      g.bezierCurveTo(x + 160, 700, x - 90, 830, x + 60, 1024);
      g.stroke();
    }
    const bruma = g.createLinearGradient(0, 540, 0, 760);
    bruma.addColorStop(0, '#c2e1f6ff');
    bruma.addColorStop(1, '#c2e1f600');
    g.fillStyle = bruma;
    g.fillRect(0, 540, 2048, 220);
    // Nubes lejanas.
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 22; i++) {
      const [x, y, w] = [r() * 2048, 250 + r() * 270, 50 + r() * 90];
      g.globalAlpha = 0.5 + r() * 0.4;
      for (let k = 0; k < 6; k++) {
        // Repetida del otro lado del borde, para que no se vea la costura.
        for (const dx of [-2048, 0, 2048]) {
          g.beginPath();
          g.ellipse(
            x + dx + (k - 2.5) * w * 0.3,
            y - Math.sin((k / 5) * 3.1) * w * 0.16,
            w * 0.28,
            w * 0.15,
            0,
            0,
            7,
          );
          g.fill();
        }
      }
    }
    g.globalAlpha = 1;
  }
  pintura = new CanvasTexture(c);
  pintura.colorSpace = SRGBColorSpace;
  return pintura;
}

export function Cielo() {
  return (
    <mesh renderOrder={-1}>
      <sphereGeometry args={[RADIO, 40, 24]} />
      <meshBasicMaterial map={cupula()} side={BackSide} fog={false} />
    </mesh>
  );
}

const NUBES = 26;
const BOLAS = 5;
/** Nubes que pasan para arriba a toda velocidad: la sensación de estar cayendo. */
export function NubesCayendo() {
  const todo = useRef<Group>(null);
  const malla = useRef<InstancedMesh>(null);
  const desde = useDesdeQueAparece();
  const datos = useMemo(() => {
    const r = azar(60);
    return Array.from({ length: NUBES }, () => {
      const a = r() * Math.PI * 2;
      // Lejos del medio, para no tapar al que cae.
      const lejos = 6 + r() * 13;
      return {
        x: Math.cos(a) * lejos,
        z: Math.sin(a) * lejos - 3,
        y: r() * 26,
        tam: 0.6 + r() * 0.9,
      };
    });
  }, []);
  useFrame(({ clock }) => {
    const t = desde(todo.current, clock.elapsedTime);
    const m = malla.current;
    if (t === null || !m) return;
    datos.forEach((d, i) => {
      const y = ((d.y + t * 13) % 26) - 13;
      for (let k = 0; k < BOLAS; k++) {
        const s = (k - (BOLAS - 1) / 2) / 2;
        guia.position.set(d.x + s * 1.5 * d.tam, y + (k % 2) * 0.22 * d.tam, d.z + (k % 3) * 0.3);
        guia.scale.set(0.95 * d.tam, (0.62 - Math.abs(s) * 0.26) * d.tam, 0.8 * d.tam);
        guia.updateMatrix();
        m.setMatrixAt(i * BOLAS + k, guia.matrix);
      }
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={todo}>
      <instancedMesh ref={malla} args={[undefined, undefined, NUBES * BOLAS]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 2]} />
        <meshBasicMaterial color="#f6fbff" fog={false} />
      </instancedMesh>
    </group>
  );
}

const fuselaje = () =>
  unir('avion-fuselaje', () => [
    {
      g: new LatheGeometry(
        [
          [0, -4.6],
          [0.35, -4.5],
          [0.7, -3.4],
          [1.02, -1.9],
          [1.05, 2.4],
          [0.9, 3.4],
          [0.5, 4.15],
          [0, 4.4],
        ].map(([r, z]) => new Vector2(r, z)),
        24,
      ).rotateX(Math.PI / 2),
      pos: [0, 0, 0],
    },
    { g: bloque(12.4, 0.16, 1.5, 0.07), pos: [0, 0.86, 0.5] },
    { g: bloque(4.6, 0.12, 0.95, 0.05), pos: [0, 0.55, -4.0] },
  ]);
const franjas = () =>
  unir('avion-franjas', () => [
    {
      g: new CylinderGeometry(1.062, 1.062, 4.1, 24, 1, true).rotateX(Math.PI / 2).scale(1, 0.2, 1),
      pos: [0, 0.02, 0.3],
    },
    { g: bloque(0.14, 1.75, 1.25, 0.06), pos: [0, 1.3, -4.05], rot: [-0.3, 0, 0] },
    ...[1, -1].flatMap((s) => [
      { g: bloque(0.62, 0.62, 1.7, 0.24), pos: [s * 2.6, 0.72, 1.0] as const },
      { g: bloque(0.9, 0.18, 1.52, 0.07), pos: [s * 5.9, 0.87, 0.5] as const },
    ]),
  ]);
const vidrios = () =>
  unir('avion-vidrios', () => [
    { g: bloque(1.1, 0.36, 0.5, 0.12), pos: [0, 0.5, 3.35], rot: [0.42, 0, 0] },
    ...[1, -1].flatMap((s) =>
      Array.from({ length: 7 }, (_, i) => ({
        g: bloque(0.04, 0.24, 0.24, 0.05),
        pos: [s * 0.985, 0.4, 2.0 - i * 0.58] as const,
      })),
    ),
    // La bodega abierta.
    { g: bloque(1.15, 0.95, 0.3, 0.05), pos: [0, -0.12, -3.05], rot: [0.55, 0, 0] },
  ]);

let cartel: CanvasTexture | null = null;
function letrero(): CanvasTexture {
  if (cartel) return cartel;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#17355c';
    g.font = '900 72px Impact, "Arial Black", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('VUELO 404', 256, 50);
  }
  cartel = new CanvasTexture(c);
  cartel.colorSpace = SRGBColorSpace;
  return cartel;
}

export function Avion() {
  const helices = useRef<(Group | null)[]>([]);
  useFrame(({ clock }) => {
    for (const h of helices.current) if (h) h.rotation.z = clock.elapsedTime * 34;
  });
  return (
    <group>
      <mesh geometry={fuselaje()}>
        <meshLambertMaterial color="#eef1f3" emissive="#4a5058" />
      </mesh>
      <mesh geometry={franjas()}>
        <meshLambertMaterial color="#2467b8" emissive="#0d2a4e" />
      </mesh>
      <mesh geometry={vidrios()}>
        <meshLambertMaterial color="#1a2230" />
      </mesh>
      {/* La rampa por donde se tiran. */}
      <mesh position={[0, -0.95, -3.55]} rotation-x={0.5}>
        <boxGeometry args={[1.2, 0.08, 1.5]} />
        <meshLambertMaterial color="#9aa1a8" emissive="#33373b" />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[s * 1.055, -0.32, 0.6]} rotation-y={(s * Math.PI) / 2}>
          <planeGeometry args={[2.9, 0.54]} />
          <meshBasicMaterial map={letrero()} transparent />
        </mesh>
      ))}
      {[1, -1].map((s, i) => (
        <group
          key={s}
          position={[s * 2.6, 0.72, 1.92]}
          ref={(g) => {
            helices.current[i] = g;
          }}
        >
          {[0, 1, 2].map((k) => (
            <mesh key={k} rotation-z={(k * Math.PI * 2) / 3}>
              <boxGeometry args={[0.12, 1.9, 0.04]} />
              <meshLambertMaterial color="#2b2f35" />
            </mesh>
          ))}
          <mesh>
            <circleGeometry args={[0.98, 28]} />
            <meshBasicMaterial
              color="#cfd8e0"
              transparent
              opacity={0.22}
              depthWrite={false}
              side={2}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
