/**
 * Botella de cerveza de litro: vidrio marrón con la birra adentro, etiqueta, collarín dorado y
 * gotitas de frío. El origen es de donde se la agarra (la parte de abajo del cuerpo) y el pico
 * apunta a +y. Al romperse saltan los vidrios, queda el pico entero y la cerveza en el piso.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  LatheGeometry,
  Object3D,
  SRGBColorSpace,
  SphereGeometry,
  Vector2,
} from 'three';
import type { InstancedMesh, Mesh, MeshLambertMaterial } from 'three';
import { bloque, unaVez, unir } from '../geometria';
import type { Pieza } from '../geometria';
import type { PropsModelo } from './modelo';
import { azar, vuelo } from './pedazos';
import { charco, gotas, sembrar } from './salpicadura';

const RADIO = 0.043;
const FONDO = -0.075;
const HOMBRO = 0.145;
const CUELLO = 0.212;
/** Altura del pico, medida desde la mano. */
export const PICO = 0.305;
const VIDRIO = '#6a3410';

const v = (x: number, y: number) => new Vector2(x, y);

/** Perfil del vidrio desde `desde` hacia arriba, achicado `d` hacia adentro. */
function perfil(d = 0): Vector2[] {
  return [
    v(0, FONDO + 0.006 + d),
    v(RADIO * 0.72 - d, FONDO + d),
    v(RADIO - 0.004 - d, FONDO + 0.004 + d),
    v(RADIO - d, FONDO + 0.014 + d),
    v(RADIO - d, HOMBRO - 0.012),
    v(RADIO * 0.96 - d, HOMBRO),
    v(RADIO * 0.8 - d, HOMBRO + 0.022),
    v(RADIO * 0.55 - d, HOMBRO + 0.043),
    v(0.0185 - d, CUELLO - 0.006),
    v(0.0162 - d, CUELLO + 0.02),
    v(0.0145 - d, PICO - 0.022),
  ];
}

const labio = (): Vector2[] => [
  v(0.0145, PICO - 0.024),
  v(0.0178, PICO - 0.021),
  v(0.0178, PICO - 0.012),
  v(0.0152, PICO - 0.01),
  v(0.0158, PICO),
  v(0.0112, PICO),
  v(0.0105, PICO - 0.03),
];

let pintura: { etiqueta: CanvasTexture; collarin: CanvasTexture } | null = null;
function texturas() {
  if (pintura) return pintura;
  const lienzo = (w: number, h: number, dibujar: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) dibujar(g);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const etiqueta = lienzo(1024, 512, (g) => {
    g.fillStyle = '#f3e6c4';
    g.fillRect(0, 0, 1024, 512);
    for (const y of [0, 480]) {
      g.fillStyle = '#b98a2e';
      g.fillRect(0, y, 1024, 32);
      g.fillStyle = '#7d1420';
      g.fillRect(0, y ? y - 14 : 32, 1024, 14);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const cx of [256, 768]) {
      g.fillStyle = '#9e1b2b';
      g.beginPath();
      g.ellipse(cx, 246, 214, 138, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#d9ae4a';
      g.lineWidth = 10;
      g.stroke();
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(cx, 246, 194, 119, 0, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#fff4d8';
      g.font = '900 108px Impact, "Arial Black", sans-serif';
      g.fillText('BIRRA', cx, 236);
      g.font = 'italic 700 32px Georgia, serif';
      g.fillText('de oficina', cx, 312);
      g.fillStyle = '#d9ae4a';
      g.font = '700 24px Georgia, serif';
      g.fillText('★ DESDE LAS 18 HS ★', cx, 158);
      g.fillStyle = '#4a2a12';
      g.font = '700 26px Georgia, serif';
      g.fillText('RUBIA · 1 LITRO · 5% BUGS', cx, 424);
    }
  });
  const collarin = lienzo(256, 128, (g) => {
    const oro = g.createLinearGradient(0, 0, 0, 128);
    oro.addColorStop(0, '#f0cf73');
    oro.addColorStop(0.5, '#c4942f');
    oro.addColorStop(1, '#9a6c1c');
    g.fillStyle = oro;
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#9e1b2b';
    g.fillRect(0, 84, 256, 14);
    for (let x = 0; x < 256; x += 8) {
      g.fillStyle = x % 16 ? 'rgba(255,240,190,.28)' : 'rgba(80,50,0,.18)';
      g.fillRect(x, 0, 4, 128);
    }
  });
  pintura = { etiqueta, collarin };
  return pintura;
}

/** Gotitas de la botella recién sacada de la heladera. */
const frio = () =>
  unir('frio-botella', () => {
    const r = azar(19);
    return Array.from({ length: 34 }, () => {
      const a = r() * Math.PI * 2;
      const y = FONDO + 0.02 + r() * (HOMBRO - FONDO - 0.02);
      const tam = 0.0011 + r() * 0.0019;
      return {
        g: new SphereGeometry(tam, 6, 5),
        pos: [Math.sin(a) * (RADIO + 0.0012), y, Math.cos(a) * (RADIO + 0.0012)] as const,
      };
    });
  });

/**
 * Dedos cerrados sobre la botella: cuatro que la rodean por adelante y el pulgar del otro lado. La
 * palma es la del luchador, que queda atrás (en -z de la botella).
 */
const dedos = () =>
  unir('dedos-botella', () => {
    const alto = 0.027;
    const afuera = RADIO + 0.0125;
    const falange = (y: number, a: number, largo: number): Pieza => ({
      g: bloque(largo, alto, 0.026, 0.008),
      pos: [Math.sin(a) * afuera, y, Math.cos(a) * afuera],
      rot: [0, a, 0],
    });
    return [
      // Palma apoyada en el vidrio y el talón de la mano hacia la muñeca.
      { g: bloque(0.112, 0.122, 0.034, 0.014), pos: [-0.006, 0, -(RADIO + 0.014)] },
      { g: bloque(0.098, 0.1, 0.05, 0.02), pos: [0, 0, -(RADIO + 0.045)] },
      ...[-1.5, -0.5, 0.5, 1.5].flatMap((i) => {
        const y = i * (alto + 0.0025);
        const corto = Math.abs(i) > 1 ? 0.92 : 1;
        return [
          falange(y, -2.15, 0.046),
          falange(y, -1.36, 0.047 * corto),
          falange(y, -0.55, 0.047 * corto),
          falange(y, 0.18 * corto, 0.036 * corto),
        ];
      }),
      // Pulgar, cruzado más arriba.
      { ...falange(0.03, 2.2, 0.046), rot: [0, 2.2, 0.3] },
      { ...falange(0.045, 1.42, 0.044), rot: [0, 1.42, 0.25] },
    ];
  });

export function Botella({ roto, reloj, altura, enMano, colores }: PropsModelo) {
  if (roto) return <BotellaRota reloj={reloj} altura={altura} />;
  const { etiqueta, collarin } = texturas();
  return (
    // En la mano queda apenas adelante del puño, apoyada en la palma.
    <group position-z={enMano ? 0.034 : 0}>
      <mesh geometry={unaVez('birra-adentro', () => new LatheGeometry(perfil(0.0045), 28))}>
        <meshLambertMaterial color="#d98a1c" emissive="#6e3d06" />
      </mesh>
      <mesh
        geometry={unaVez('botella', () => new LatheGeometry(perfil(), 36))}
        castShadow
        renderOrder={2}
      >
        <meshLambertMaterial color={VIDRIO} emissive="#1c0a02" transparent opacity={0.66} />
      </mesh>
      <mesh geometry={unaVez('botella-labio', () => new LatheGeometry(labio(), 28))}>
        <meshLambertMaterial color="#7a4018" />
      </mesh>
      {/* Brillo del vidrio: dos franjas claras a lo largo, sin reflejos calculados. */}
      <mesh geometry={brillo()} renderOrder={3}>
        <meshBasicMaterial color="#ffe9c4" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <mesh
        position-y={0.052}
        geometry={unaVez(
          'botella-etiqueta',
          () => new CylinderGeometry(RADIO + 0.0008, RADIO + 0.0008, 0.125, 40, 1, true),
        )}
      >
        <meshLambertMaterial map={etiqueta} />
      </mesh>
      <mesh
        geometry={unaVez(
          'botella-collarin',
          () =>
            new LatheGeometry(
              [v(0.0192, CUELLO - 0.003), v(0.0172, CUELLO + 0.02), v(0.0156, PICO - 0.028)],
              28,
            ),
        )}
      >
        <meshLambertMaterial map={collarin} side={DoubleSide} />
      </mesh>
      <mesh geometry={frio()}>
        <meshLambertMaterial color="#eaf6ff" emissive="#4a5660" />
      </mesh>
      {enMano && (
        <mesh geometry={dedos()} castShadow>
          <meshLambertMaterial color={colores?.piel ?? '#c98f6b'} />
        </mesh>
      )}
    </group>
  );
}

const brillo = () =>
  unir('brillo-botella', () =>
    [0.75, -2.2].map((a) => ({
      g: bloque(0.006, 0.19, 0.0012, 0.0005),
      pos: [Math.sin(a) * (RADIO + 0.0004), 0.035, Math.cos(a) * (RADIO + 0.0004)] as const,
      rot: [0, a, 0] as const,
    })),
  );

const VIDRIOS = 46;
const DATOS = (() => {
  const r = azar(53);
  return {
    vidrios: Array.from({ length: VIDRIOS }, () => {
      const a = r() * Math.PI * 2;
      const f = 0.005 + r() * 0.021;
      return {
        vx: Math.cos(a) * f,
        vz: Math.sin(a) * f,
        vy: 0.012 + r() * 0.05,
        giro: 0.12 + r() * 0.4,
        eje: r() * 6.28,
        tam: 0.5 + r() * 0.95,
        ancho: 0.6 + r() * 0.8,
      };
    }),
    birra: gotas(71, 150, 0.04, 0.075),
    espuma: gotas(83, 40, 0.026, 0.045),
  };
})();
const guia = new Object3D();

function BotellaRota({ reloj, altura }: Pick<PropsModelo, 'reloj' | 'altura'>) {
  const vidrios = useRef<InstancedMesh>(null);
  const birra = useRef<InstancedMesh>(null);
  const espuma = useRef<InstancedMesh>(null);
  const pico = useRef<Mesh>(null);
  const derrame = useRef<Mesh>(null);
  useFrame(() => {
    const t = reloj?.() ?? 0;
    const piso = -(altura?.() ?? 0.06);
    const m = vidrios.current;
    if (m) {
      DATOS.vidrios.forEach((d, i) => {
        const s = vuelo({ y0: 0.02, piso: piso + 0.007, vy: d.vy, rebote: 0.34, rueda: 7 }, t);
        guia.position.set(d.vx * s.avance, s.y, d.vz * s.avance);
        // Gira en el aire y queda acostado.
        guia.rotation.set(s.quieto ? Math.PI / 2 : d.giro * t, s.quieto ? 0 : d.giro * t, d.eje);
        guia.scale.set(d.tam * d.ancho, d.tam, d.tam);
        guia.updateMatrix();
        m.setMatrixAt(i, guia.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
    if (pico.current) {
      const s = vuelo({ y0: 0.05, piso: piso + 0.02, vy: 0.05, rebote: 0.38, rueda: 40 }, t);
      pico.current.position.set(0.0045 * s.avance, s.y, 0.0055 * s.avance);
      const acostado = Math.min(1, t / 30);
      pico.current.rotation.set(0, -0.9 + s.avance * 0.004, -Math.PI / 2 - (1 - acostado) * 5);
    }
    sembrar(birra.current, DATOS.birra, t, piso, 0.0075, 0.18, 110);
    sembrar(espuma.current, DATOS.espuma, t, piso, 0.0135, 0.04, 170);
    if (derrame.current) {
      const k = 1 - Math.exp(-t / 22);
      derrame.current.position.y = piso + 0.008;
      derrame.current.scale.set(0.55 * k, 0.42 * k, 1);
      (derrame.current.material as MeshLambertMaterial).opacity = 0.7 * Math.min(1, t / 6);
    }
  });
  return (
    <group>
      <instancedMesh
        ref={vidrios}
        args={[
          unaVez(
            'vidrio',
            () => new CylinderGeometry(RADIO, RADIO * 0.94, 0.05, 4, 1, true, 0, 0.95),
          ),
          undefined,
          VIDRIOS,
        ]}
        frustumCulled={false}
        castShadow
      >
        <meshLambertMaterial
          color="#8a4a18"
          emissive="#2a1204"
          transparent
          opacity={0.86}
          side={DoubleSide}
        />
      </instancedMesh>
      <mesh
        ref={pico}
        geometry={unaVez('pico-roto', () => {
          const g = new LatheGeometry(
            [v(0.032, 0), v(0.026, 0.02), v(0.0185, 0.045), v(0.0162, 0.07), v(0.0145, 0.135)],
            20,
          );
          // Borde astillado por donde se partió.
          const p = g.attributes.position!;
          for (let i = 0; i < p.count; i++)
            if (p.getY(i) < 0.005) p.setY(i, (i % 2 ? 0.018 : -0.012) + (i % 5) * 0.004);
          g.computeVertexNormals();
          return g;
        })}
        castShadow
      >
        <meshLambertMaterial color="#7a3d12" emissive="#1c0a02" side={DoubleSide} />
      </mesh>
      <instancedMesh
        ref={birra}
        args={[undefined, undefined, DATOS.birra.length]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 7, 6]} />
        <meshLambertMaterial color="#f0ac2e" emissive="#4a2c06" />
      </instancedMesh>
      <instancedMesh
        ref={espuma}
        args={[undefined, undefined, DATOS.espuma.length]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 8, 6]} />
        <meshLambertMaterial color="#fff6e2" emissive="#3a3428" />
      </instancedMesh>
      <mesh ref={derrame} geometry={charco()} rotation-x={-Math.PI / 2}>
        <meshLambertMaterial color="#d9952a" transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Tapita corona. */
export function Tapita() {
  return (
    <group>
      <mesh
        geometry={unir('tapita', () => [
          { g: new CylinderGeometry(0.0165, 0.0185, 0.008, 21), pos: [0, 0, 0] },
          ...Array.from({ length: 21 }, (_, i) => {
            const a = (i / 21) * Math.PI * 2;
            return {
              g: bloque(0.0034, 0.008, 0.004, 0.001),
              pos: [Math.sin(a) * 0.0185, -0.001, Math.cos(a) * 0.0185] as const,
              rot: [0, a, 0] as const,
            };
          }),
        ])}
        castShadow
      >
        <meshLambertMaterial color="#d9ae4a" />
      </mesh>
      <mesh position-y={0.0045} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.012, 20]} />
        <meshLambertMaterial color="#9e1b2b" />
      </mesh>
    </group>
  );
}
