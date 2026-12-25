/**
 * Escena del selector: el sótano de los servidores, de noche. Un ventilador enorme gira a contraluz
 * entre los racks y a cada lado se para el personaje que se está mirando, con la luz de su color. Sin
 * sombras calculadas y con pocas mallas: cuesta bastante menos que la oficina.
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  ShaderMaterial,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import type { Group, InstancedMesh, PointLight, Points } from 'three';
import type { Ficha } from '../characters/ficha';
import { ropaAlternativa } from '../ui/flujo';
import { mostrado } from '../ui/seleccion';
import { useSeleccion } from '../ui/useSeleccion';
import { ADELANTE, armadoPara } from './armadoSeleccion';
import { Camara } from './Camara';
import { EnLaBoca, EnLaMano } from './EnLaMano';
import { bloque, unir } from './geometria';
import { Luchador } from './Luchador';
import { poseDeSeleccion } from './posesSeleccion';

const FONDO = -4.2;
const DORADO = '#ffc83a';
const APAGADO = '#3d4a66';

function lienzo(w: number, h: number, dibujar: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) dibujar(g);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Azar con semilla: el sótano es siempre el mismo. */
const ruido = (i: number) => {
  const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

function useTexturas() {
  return useMemo(
    () => ({
      /** Contraluz del ventilador. */
      brasa: lienzo(256, 256, (g) => {
        const r = g.createRadialGradient(128, 128, 6, 128, 128, 128);
        r.addColorStop(0, '#ffb072');
        r.addColorStop(0.35, '#e2501f');
        r.addColorStop(0.75, '#7a1d1c');
        r.addColorStop(1, '#2c0b16');
        g.fillStyle = r;
        g.fillRect(0, 0, 256, 256);
      }),
      /** Rayos de luz que se cuelan entre las aspas. */
      rayos: lienzo(512, 512, (g) => {
        g.translate(256, 256);
        for (let i = 0; i < 6; i++) {
          g.save();
          g.rotate((i / 6) * Math.PI * 2);
          const r = g.createRadialGradient(0, 0, 40, 0, 0, 250);
          r.addColorStop(0, 'rgba(255,140,80,.55)');
          r.addColorStop(1, 'rgba(255,90,50,0)');
          g.fillStyle = r;
          g.filter = 'blur(9px)';
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, 250, -0.24, 0.24);
          g.fill();
          g.restore();
        }
      }),
      /** Haz del techo: angosto arriba y ancho abajo. */
      haz: lienzo(128, 256, (g) => {
        const v = g.createLinearGradient(0, 0, 0, 256);
        v.addColorStop(0, 'rgba(255,255,255,.75)');
        v.addColorStop(0.75, 'rgba(255,255,255,.16)');
        v.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = v;
        g.filter = 'blur(7px)';
        g.beginPath();
        g.moveTo(50, -10);
        g.lineTo(78, -10);
        g.lineTo(116, 256);
        g.lineTo(12, 256);
        g.fill();
      }),
      /** Marca en el piso donde se para cada uno. */
      marca: lienzo(256, 256, (g) => {
        g.translate(128, 128);
        const r = g.createRadialGradient(0, 0, 10, 0, 0, 120);
        r.addColorStop(0, 'rgba(255,255,255,.5)');
        r.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = r;
        g.fillRect(-128, -128, 256, 256);
        g.strokeStyle = '#fff';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(0, 0, 100, 0, Math.PI * 2);
        g.stroke();
        g.lineWidth = 9;
        for (let i = 0; i < 4; i++) {
          g.beginPath();
          g.arc(0, 0, 114, i * (Math.PI / 2) + 0.25, i * (Math.PI / 2) + 0.75);
          g.stroke();
        }
      }),
      piso: lienzo(512, 512, (g) => {
        g.fillStyle = '#343946';
        g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 900; i++) {
          g.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.09)';
          const s = 2 + ruido(i) * 22;
          g.fillRect(ruido(i + 0.3) * 512, ruido(i + 0.6) * 512, s, s * 0.7);
        }
        g.strokeStyle = '#0d0f14';
        g.lineWidth = 5;
        for (let i = 0; i <= 4; i++) {
          g.beginPath();
          g.moveTo(i * 128, 0);
          g.lineTo(i * 128, 512);
          g.moveTo(0, i * 128);
          g.lineTo(512, i * 128);
          g.stroke();
        }
      }),
    }),
    [],
  );
}

/** Hacia dónde mira y dónde está cada rack: dos hileras que se cierran hacia el ventilador. */
const RACKS = [-1, 1].flatMap((lado) =>
  Array.from({ length: 6 }, (_, i) => ({
    x: lado * (4.35 - i * 0.36),
    z: 0.75 - i * 0.93,
    giro: -lado * 1.2,
  })),
);
const ALTO_RACK = 2.75;

/** Reloj de las lucecitas, compartido con el material. */
const RELOJ = { value: 0 };

/** Lucecitas de los racks: cada una prende y apaga por su cuenta, todo en la placa de video. */
const crearLuces = () =>
  new ShaderMaterial({
    uniforms: { t: RELOJ },
    vertexShader: `varying vec2 vUv; flat varying float vId;
      void main() {
        vUv = uv; vId = float(gl_InstanceID);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform float t; varying vec2 vUv; flat varying float vId;
      float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main() {
        vec2 g = vUv * vec2(24.0, 60.0);
        vec2 c = floor(g), f = fract(g) - 0.5;
        vec3 color = vec3(0.012, 0.015, 0.024);
        // Bandejas: una línea clara cada cuatro filas.
        color += vec3(0.034, 0.042, 0.06) * step(3.0, mod(c.y, 4.0)) * step(0.0, f.y);
        float azar = h(vec3(c, vId));
        float hay = step(0.58, azar) * step(1.0, c.x) * step(c.x, 22.0) * step(mod(c.y, 4.0), 1.5);
        // De un lado las luces, del otro la rejilla de ventilación de cada equipo.
        hay *= step(c.x, 8.0) + step(20.0, c.x);
        float reja = step(10.0, c.x) * step(c.x, 18.0) * step(mod(c.y, 4.0), 1.5);
        color += vec3(0.02, 0.025, 0.036) * reja * step(0.0, f.x);
        float ritmo = 0.6 + azar * 3.0;
        float prende = step(0.38, h(vec3(c, vId + floor(t * ritmo + azar * 9.0))));
        float punto = smoothstep(0.34, 0.16, max(abs(f.x), abs(f.y) * 0.8));
        vec3 tono = mix(vec3(0.05, 0.75, 1.0), vec3(0.12, 1.0, 0.45), step(0.9, azar));
        tono = mix(tono, vec3(1.0, 0.16, 0.08), step(0.965, azar));
        color += tono * hay * punto * (0.08 + prende * 1.5);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

function Racks() {
  const cajas = useRef<InstancedMesh>(null);
  const frentes = useRef<InstancedMesh>(null);
  const luces = useMemo(() => crearLuces(), []);
  useLayoutEffect(() => {
    const o = new Object3D();
    RACKS.forEach((r, i) => {
      o.position.set(r.x, ALTO_RACK / 2, r.z);
      o.rotation.set(0, r.giro, 0);
      o.updateMatrix();
      cajas.current?.setMatrixAt(i, o.matrix);
      o.translateZ(0.431);
      o.updateMatrix();
      frentes.current?.setMatrixAt(i, o.matrix);
    });
    for (const m of [cajas.current, frentes.current]) if (m) m.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(({ clock }) => {
    RELOJ.value = clock.elapsedTime;
  });
  return (
    <>
      <instancedMesh ref={cajas} args={[undefined, undefined, RACKS.length]} frustumCulled={false}>
        <boxGeometry args={[0.88, ALTO_RACK, 0.86]} />
        <meshLambertMaterial color="#151922" />
      </instancedMesh>
      <instancedMesh
        ref={frentes}
        args={[undefined, undefined, RACKS.length]}
        material={luces}
        frustumCulled={false}
      >
        <planeGeometry args={[0.78, ALTO_RACK - 0.12]} />
      </instancedMesh>
    </>
  );
}

const RADIO = 2.25;
const CENTRO: [number, number, number] = [0, 1.75, FONDO];

function Ventilador({ brasa, rayos }: { brasa: CanvasTexture; rayos: CanvasTexture }) {
  const aspas = useRef<Group>(null);
  const luz = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const a = -clock.elapsedTime * 0.55;
    if (aspas.current) aspas.current.rotation.z = a;
    if (luz.current) luz.current.rotation.z = a + 0.35;
  });
  const helices = unir('ventilador', () =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return {
        g: bloque(RADIO * 0.86, 0.8, 0.05, 0.02),
        pos: [Math.cos(a) * RADIO * 0.52, Math.sin(a) * RADIO * 0.52, 0] as const,
        rot: [0.55, 0, a] as const,
      };
    }),
  );
  const reja = unir('reja', () => [
    ...[0.32, 0.55, 0.78, 1].map((k) => ({
      g: new TorusGeometry(RADIO * k, k === 1 ? 0.13 : 0.018, 8, 48),
      pos: [0, 0, k === 1 ? 0 : 0.2] as const,
    })),
    ...[0, 1, 2, 3].map((i) => ({
      g: bloque(RADIO * 2, 0.045, 0.03, 0.01),
      pos: [0, 0, 0.2] as const,
      rot: [0, 0, (i * Math.PI) / 4] as const,
    })),
  ]);
  return (
    <group position={CENTRO}>
      <mesh position-z={-0.3}>
        <circleGeometry args={[RADIO, 48]} />
        <meshBasicMaterial map={brasa} />
      </mesh>
      <group ref={aspas}>
        <mesh geometry={helices}>
          <meshLambertMaterial color="#0c0d12" />
        </mesh>
        <mesh rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.27, 0.27, 0.22, 24]} />
          <meshLambertMaterial color="#14161d" />
        </mesh>
      </group>
      <mesh geometry={reja}>
        <meshLambertMaterial color="#1a1d26" />
      </mesh>
      <mesh ref={luz} position-z={0.9} renderOrder={2}>
        <planeGeometry args={[8.6, 8.6]} />
        <meshBasicMaterial
          map={rayos}
          transparent
          opacity={0.42}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

/** Cables que cuelgan del techo. */
const cables = () =>
  unir('cables', () =>
    [
      [-3.4, -1.2, -1.6, 0.75],
      [-2.7, -2.2, -2.1, 0.5],
      [1.1, 3.5, -1.9, 0.8],
      [2.1, 3.1, -2.7, 0.45],
      [-1.4, 1.3, -3.3, 0.35],
    ].map(([a = 0, b = 0, z = 0, cae = 0]) => ({
      g: new TubeGeometry(
        new CatmullRomCurve3([
          new Vector3(a, 3.75, z),
          new Vector3(a * 0.7 + b * 0.3, 3.7 - cae, z),
          new Vector3(a * 0.3 + b * 0.7, 3.7 - cae * 0.9, z),
          new Vector3(b, 3.75, z),
        ]),
        18,
        0.022,
        6,
      ),
      pos: [0, 0, 0] as const,
    })),
  );

const MOTAS = 70;

/** Polvo en el aire, que sube despacio. */
function Polvo() {
  const puntos = useRef<Points>(null);
  const geo = useMemo(() => {
    const g = new BufferGeometry();
    const p = Array.from({ length: MOTAS }, (_, i) => [
      (ruido(i) - 0.5) * 8,
      ruido(i + 200) * 3.6,
      ruido(i + 400) * 5 - 3,
    ]).flat();
    g.setAttribute('position', new Float32BufferAttribute(p, 3));
    return g;
  }, []);
  useFrame(({ clock }, dt) => {
    const p = puntos.current?.geometry.attributes.position;
    if (!p) return;
    const paso = Math.min(dt, 0.05);
    for (let i = 0; i < MOTAS; i++) {
      p.setY(i, (p.getY(i) + paso * (0.05 + ruido(i + 7) * 0.09)) % 3.6);
      p.setX(i, p.getX(i) + Math.sin(clock.elapsedTime * 0.5 + i) * paso * 0.05);
    }
    p.needsUpdate = true;
  });
  return (
    <points ref={puntos} geometry={geo} frustumCulled={false}>
      <pointsMaterial
        color="#ffc9a0"
        size={0.022}
        transparent
        opacity={0.5}
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}

const SIGNO = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'];
const LADRILLO = 0.165;

/** El signo de pregunta de "al azar", de bloques. Mientras sortea, gira. */
function Signo({ x, girando }: { x: number; girando: boolean }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    if (!g.current) return;
    // Quieto se hamaca, para que siempre se lea; sorteando da vueltas.
    if (girando) g.current.rotation.y += Math.min(dt, 0.05) * 17;
    else g.current.rotation.y = Math.sin(clock.elapsedTime * 1.4) * 0.55;
    g.current.position.y = 1.12 + Math.sin(clock.elapsedTime * 2) * 0.05;
  });
  const geo = unir('signo', () =>
    SIGNO.flatMap((fila, f) =>
      [...fila].flatMap((c, i) =>
        c === '#'
          ? [
              {
                g: bloque(LADRILLO, LADRILLO, LADRILLO * 1.2, 0.022),
                pos: [(i - 2) * LADRILLO, (3 - f) * LADRILLO, 0] as const,
              },
            ]
          : [],
      ),
    ),
  );
  return (
    <group ref={g} position={[x, 1.12, ADELANTE]}>
      <mesh geometry={geo}>
        <meshLambertMaterial color={DORADO} emissive="#7a4a00" />
      </mesh>
    </group>
  );
}

/** Entra desde afuera de la pantalla y frena en su lugar. */
const entrada = (t: number) => (1 - Math.min(1, t / 0.28)) ** 3;

function Parado({
  ficha,
  clave,
  lado,
  x,
  festeja,
}: {
  ficha: Ficha;
  clave: string;
  lado: 1 | -1;
  x: number;
  festeja: boolean;
}) {
  const nacio = useRef<number | null>(null);
  const vivo = useRef(0);
  return (
    <Luchador
      ficha={ficha}
      clave={clave}
      colgando={<EnLaMano id={ficha.id} tiempo={() => (festeja ? 0 : vivo.current)} />}
      enBoca={<EnLaBoca id={ficha.id} />}
      leer={(t) => {
        nacio.current ??= t;
        vivo.current = t - nacio.current;
        return {
          x: x + lado * entrada(vivo.current) * 1.1,
          y: 0,
          z: ADELANTE,
          facing: 0,
          giro: -lado * 0.34,
          pose: poseDeSeleccion(ficha.id, vivo.current, festeja),
          rapidez: vivo.current < 0.05 ? 1000 : festeja ? 16 : 9,
        };
      }}
    />
  );
}

const NEGRO = new MeshLambertMaterial({ color: '#0b0e17' });
const OJOS = new MeshBasicMaterial({ color: '#c9d4ee' });
/** Color del blanco de los ojos del modelo de bloques. */
const BLANCO = 'f2efe8';

/** Un personaje que todavía no está: la silueta, y nada más que los ojos. */
function Silueta({ children }: { children: ReactNode }) {
  const g = useRef<Group>(null);
  useLayoutEffect(() => {
    g.current?.traverse((o) => {
      if (!(o instanceof Mesh) || !(o.material instanceof MeshLambertMaterial)) return;
      o.material = o.material.color.getHexString() === BLANCO ? OJOS : NEGRO;
    });
  }, []);
  return <group ref={g}>{children}</group>;
}

function Lado({
  lado,
  x,
  fichas,
  haz,
  marca,
}: {
  lado: 0 | 1;
  x: number;
  fichas: readonly Ficha[];
  haz: CanvasTexture;
  marca: CanvasTexture;
}) {
  const s = useSeleccion((e) => e.s);
  const que = mostrado(s, lado);
  const otro = mostrado(s, 0);
  const elegida = que.tipo === 'personaje' ? fichas.find((f) => f.id === que.id) : undefined;
  // Los dos con el mismo: el segundo ya se ve con la otra ropa.
  const repetido =
    lado === 1 && que.tipo === 'personaje' && otro.tipo === 'personaje' && otro.id === que.id;
  const ficha = useMemo(
    () => (elegida && repetido ? ropaAlternativa(elegida) : elegida),
    [elegida, repetido],
  );
  const sombra = useMemo(() => fichas[0] && { ...fichas[0], id: 'misterio' }, [fichas]);
  const festeja = !!s.elegido[lado] && !s.girando[lado];
  const signo = lado ? 1 : -1;

  const color = useMemo(
    () => new Color(que.tipo === 'azar' ? DORADO : (elegida?.colores.acento ?? APAGADO)),
    [que.tipo, elegida],
  );
  const contraluz = useRef<PointLight>(null);
  const brilla = useRef<(MeshBasicMaterial | null)[]>([]);
  const golpe = useRef({ color, t: 0 });
  useFrame((_, dt) => {
    // Al cambiar de personaje la luz pega un fogonazo y se acomoda en su color.
    if (golpe.current.color !== color) golpe.current = { color, t: 1 };
    golpe.current.t = Math.max(0, golpe.current.t - dt * 3);
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 10);
    const extra = 1 + golpe.current.t * 1.3 + (festeja ? 0.7 : 0);
    if (contraluz.current) {
      contraluz.current.color.lerp(color, k);
      contraluz.current.intensity = 15 * extra;
    }
    brilla.current.forEach((m, i) => {
      if (!m) return;
      m.color.lerp(color, k);
      m.opacity = (i ? 0.6 : 0.3) * extra;
    });
  });
  return (
    <>
      <pointLight
        ref={contraluz}
        position={[x + signo * 0.75, 2.1, ADELANTE - 1.15]}
        distance={6}
        decay={1.6}
      />
      <mesh position={[x, 1.85, ADELANTE - 0.45]} renderOrder={1}>
        <planeGeometry args={[2, 3.8]} />
        <meshBasicMaterial
          ref={(m) => {
            brilla.current[0] = m;
          }}
          map={haz}
          transparent
          depthWrite={false}
          side={DoubleSide}
          blending={AdditiveBlending}
        />
      </mesh>
      <mesh position={[x, 0.006, ADELANTE]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1.7, 1.7]} />
        <meshBasicMaterial
          ref={(m) => {
            brilla.current[1] = m;
          }}
          map={marca}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
      {que.tipo === 'azar' && (
        <Signo x={x} girando={s.girando[lado] || (s.modo === 'versus' && s.girando[0])} />
      )}
      {ficha && (
        <Parado
          key={`${ficha.id}${repetido}`}
          ficha={ficha}
          clave={`sel${lado}`}
          lado={signo}
          x={x}
          festeja={festeja}
        />
      )}
      {que.tipo === 'bloqueado' && sombra && (
        <Silueta>
          <Parado ficha={sombra} clave={`sel${lado}`} lado={signo} x={x} festeja={false} />
        </Silueta>
      )}
    </>
  );
}

export function EscenaSeleccion({ fichas }: { fichas: readonly Ficha[] }) {
  const texturas = useTexturas();
  const { x, lejos, alto, mira } = armadoPara(useThree((s) => s.size.width / s.size.height));
  return (
    <>
      <color attach="background" args={['#05060a']} />
      <fog attach="fog" args={['#0a0a12', 5, 13]} />
      <hemisphereLight args={['#8fa3d6', '#2c1c1c', 0.95]} />
      <directionalLight position={[0.6, 3.2, 6]} color="#ffe6c8" intensity={1.55} />
      <pointLight position={[0, 1.9, FONDO + 1.3]} color="#ff5a2a" intensity={13} distance={7} />
      <mesh rotation-x={-Math.PI / 2} position-z={-0.5}>
        <planeGeometry args={[14, 10]} />
        <meshLambertMaterial map={texturas.piso} />
      </mesh>
      <mesh position={[0, 2, FONDO - 0.5]}>
        <planeGeometry args={[14, 5]} />
        <meshLambertMaterial color="#171a24" />
      </mesh>
      <mesh position={[0, 3.8, -1]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[14, 9]} />
        <meshLambertMaterial color="#0b0d13" />
      </mesh>
      <mesh geometry={cables()}>
        <meshLambertMaterial color="#0a0b10" />
      </mesh>
      <Ventilador brasa={texturas.brasa} rayos={texturas.rayos} />
      <Racks />
      <Polvo />
      <Lado lado={0} x={-x} fichas={fichas} haz={texturas.haz} marca={texturas.marca} />
      <Lado lado={1} x={x} fichas={fichas} haz={texturas.haz} marca={texturas.marca} />
      <Camara
        key={x}
        encuadre={(t) => ({
          pos: [Math.sin(t * 0.35) * 0.09, alto + Math.sin(t * 0.5) * 0.02, ADELANTE + lejos],
          mira: [0, mira, ADELANTE],
          k: 4,
        })}
      />
    </>
  );
}
