/** Lo que comparten las escenas: la cámara, la luz, la gente con su aro y su nombre, y los efectos. */
import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { Group, Mesh, MeshBasicMaterial as Basico } from 'three';
import { MATE } from '../../carreras/escena/mate';
import { Obra } from '../../carreras/escena/obra';
import type { Ficha } from '../../characters/ficha';
import { unaVez } from '../../scenes/geometria';
import { Luchador } from '../../scenes/Luchador';
import type { Lectura } from '../../scenes/LuchadorBloques';
import type { Pose } from '../../scenes/poses';
import { useMinis } from '../estado';
import { EnLaBoca, EnLaMano } from '../../scenes/EnLaMano';
import { Biblia } from '../../scenes/guion/Biblia';
import { tomaEn } from '../guion';
import { distanciaPara, posiciones, sacudir, temblor, tomaDeCamara } from './ayudas';
import { festejar, gestoDe, relojDeMano } from './festejos';
import type { Encuadre } from './ayudas';
import type { IdEmote } from '../emotes';
import type { Partida, Suceso } from '../motor/tipos';

// ---------- El decorado ----------

/** Un decorado de piezas lisas: se arma una vez y se dibuja como una sola malla. */
export function Decorado({ armar }: { armar: (o: Obra) => void }) {
  const geometria = useMemo(() => {
    const o = new Obra();
    armar(o);
    return o.una();
  }, [armar]);
  useEffect(() => () => geometria.dispose(), [geometria]);
  return <mesh geometry={geometria} material={MATE} receiveShadow castShadow />;
}

/** Una sola para todos los mini juegos: si cambiaran las luces, habría que recompilar los materiales. */
export function Luces() {
  return (
    <>
      <hemisphereLight name="ambiente" args={['#cdd8f2', '#6b5546', 1.5]} />
      <directionalLight
        position={[4, 13, 7]}
        color="#ffe9cc"
        intensity={2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={1}
        shadow-camera-far={32}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[-7, 5, -6]} color="#7fb0ff" intensity={0.9} />
    </>
  );
}

// ---------- La cámara ----------

const hacia = new Vector3();

export function Camara({ centro, medioX, medioZ, grados }: Encuadre) {
  const lista = useRef(false);
  /** La toma de la cinemática que se está viendo; `-1`, ninguna. */
  const toma = useRef(-1);
  const mirando = useRef(new Vector3());
  const [cx, cy, cz] = centro;
  useFrame((estado, dt) => {
    const { camera } = estado;
    if (!(camera instanceof PerspectiveCamera)) return;
    const d = distanciaPara(
      { centro: [cx, cy, cz], medioX, medioZ, grados },
      camera.fov,
      camera.aspect,
    );
    const a = (grados * Math.PI) / 180;
    // Lo de arriba de la pantalla es de las placas: el centro queda un poco más abajo.
    const [y, z] = [cy + Math.sin(a) * d, cz + Math.cos(a) * d - 0.35];
    const { fase, guion, va } = useMinis.getState();
    const cual = fase === 'previa' && guion.length ? tomaEn(guion, va) : -1;
    const cine =
      cual < 0
        ? null
        : tomaDeCamara(
            guion[cual]!,
            Math.min(1, (va - guion[cual]!.desde) / (guion[cual]!.hasta - guion[cual]!.desde)),
            { centro: [cx, cy, cz], medioX, medioZ, grados },
            d,
          );
    if (cine) {
      const corta = cine.corte && toma.current !== cual;
      const k = !lista.current || corta ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 9);
      toma.current = cual;
      lista.current = true;
      camera.position.lerp(hacia.set(...cine.desde), k);
      mirando.current.lerp(hacia.set(...cine.mira), k);
      camera.lookAt(mirando.current);
      return;
    }
    toma.current = -1;
    const k = lista.current ? 1 - Math.exp(-Math.min(dt, 0.1) * 5) : 1;
    if (!lista.current) mirando.current.set(cx, cy, cz - 0.35);
    lista.current = true;
    temblor.ahora *= Math.exp(-dt * 7);
    const t = estado.clock.elapsedTime * 55;
    camera.position.x += (cx - camera.position.x) * k;
    camera.position.y += (y - camera.position.y) * k;
    camera.position.z += (z - camera.position.z) * k;
    camera.lookAt(mirando.current.lerp(hacia.set(cx, cy, cz - 0.35), k));
    camera.position.x += Math.sin(t) * temblor.ahora * 0.09;
    camera.position.y += Math.cos(t * 1.3) * temblor.ahora * 0.09;
  });
  return null;
}

// ---------- La gente ----------

/** Lo que hace cada uno en pantalla; `null`, no se lo ve. */
export type Leer<P> = (p: P, i: number, t: number) => Persona | null;
export interface Persona extends Partial<Lectura> {
  x: number;
  y?: number;
  z: number;
  rumbo: number;
  pose: Pose;
  /** Color del aro del piso, si no es el suyo; `null`, sin aro. */
  aro?: string | null;
  /** Festeja a su manera, con lo suyo en la mano: reemplaza a la pose. */
  festeja?: boolean;
  /** Un emote y cuánto lleva (s): también reemplaza a la pose. */
  emote?: { id: IdEmote; lleva: number };
}

/** Todos los que juegan, con el aro de su color en el piso y su nombre arriba. */
export function Gente<P extends Partida>({ leer, piso = 0 }: { leer: Leer<P>; piso?: number }) {
  const participantes = useMinis((s) => s.participantes);
  const fichas = useMinis((s) => s.fichas);
  const numero = useMinis((s) => s.numero);
  return participantes.map((p, i) =>
    fichas[i] ? (
      <Uno
        key={`${numero}-${p.id}`}
        i={i}
        ficha={fichas[i]}
        nombre={p.nombre}
        color={p.color}
        piso={piso}
        leer={(t) => {
          const { partida } = useMinis.getState();
          return partida ? leer(partida as P, i, t) : null;
        }}
      />
    ) : null,
  );
}

const LEJOS: Lectura = { x: 0, y: -50, facing: 0, pose: {}, visible: false };

export function Uno({
  i,
  ficha,
  nombre,
  color,
  piso,
  leer,
}: {
  i: number;
  ficha: Ficha;
  nombre: string;
  color: string;
  piso: number;
  leer: (t: number) => Persona | null;
}) {
  const aro = useRef<Mesh>(null);
  const cartel = useRef<Group>(null);
  const suyo = useRef<Group>(null);
  /** Desde cuándo festeja (s). */
  const festeja = useRef<number | null>(null);
  /** El reloj de lo que tiene en la mano. */
  const mano = useRef(0);
  /** Lo que se dibuja sigue al motor de cerca: en una pantalla de 144 Hz no se ve a los saltos. */
  const visto = useRef<{ x: number; y: number; z: number; t: number } | null>(null);
  const lectura = (t: number): Lectura => {
    const l = leer(t);
    if (aro.current) aro.current.visible = !!l && l.aro !== null && l.visible !== false;
    if (cartel.current) cartel.current.visible = !!l && l.visible !== false;
    if (l?.festeja) festeja.current ??= t;
    else festeja.current = null;
    const lleva = festeja.current === null ? 0 : t - festeja.current;
    const gesto = l?.emote ? gestoDe(ficha.id, l.emote.id, l.emote.lleva) : null;
    mano.current = gesto ? (gesto.mano ?? 0) : relojDeMano(lleva);
    if (suyo.current)
      suyo.current.visible = gesto ? gesto.mano !== undefined : festeja.current !== null;
    if (!l) return LEJOS;
    const y = l.y ?? 0;
    const v = visto.current;
    // Si apareció en otro lado, va directo.
    if (!v || Math.hypot(v.x - l.x, v.z - l.z) > 1.4) visto.current = { x: l.x, y, z: l.z, t };
    else {
      const k = 1 - Math.exp(-Math.min(0.1, Math.max(0, t - v.t)) * 38);
      v.x += (l.x - v.x) * k;
      v.y += (y - v.y) * k;
      v.z += (l.z - v.z) * k;
      v.t = t;
    }
    const d = visto.current!;
    if (aro.current) {
      aro.current.position.set(d.x, piso + 0.025, d.z);
      (aro.current.material as Basico).color.set(l.aro ?? color);
      // En el aire o cayéndose, el aro no se queda flotando.
      if (d.y < piso - 0.3) aro.current.visible = false;
    }
    cartel.current?.position.set(d.x, d.y + (l.pose.lie ? 0.9 : 2.3 + (l.pose.hy ?? 0)), d.z);
    posiciones[i] = { x: d.x, y: d.y, z: d.z, rumbo: l.rumbo };
    const base = { facing: 0, ...l, agarra: false, x: d.x, y: d.y, z: d.z };
    if (gesto) {
      const { pose, giro = 0, vuelco = 0, y: sube = 0, caida } = gesto;
      const lento = { rapidez: 16, ...(caida ? { caida } : {}) };
      return { ...base, ...lento, pose, giro, vuelco, y: d.y + sube };
    }
    return { ...base, pose: l.festeja ? festejar(ficha.id, lleva) : l.pose };
  };
  return (
    <>
      <Luchador
        ficha={ficha}
        clave={`mini-${i}`}
        leer={lectura}
        {...(ficha.id === 'mateo'
          ? { entreManos: <SuBiblia grupo={suyo} mano={mano} /> }
          : {
              colgando: (
                <group ref={suyo} visible={false}>
                  <EnLaMano id={ficha.id} tiempo={() => mano.current} />
                </group>
              ),
              enBoca: <EnLaBoca id={ficha.id} />,
            })}
      />
      <mesh ref={aro} rotation-x={-Math.PI / 2} renderOrder={1} visible={false}>
        <ringGeometry args={[0.42, 0.58, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} depthWrite={false} />
      </mesh>
      <group ref={cartel} visible={false}>
        <Nombre texto={nombre} color={color} />
      </group>
    </>
  );
}

/** La lee cuando le toca lo suyo; para bailar, la deja. */
function SuBiblia({ grupo, mano }: { grupo: RefObject<Group | null>; mano: RefObject<number> }) {
  const libro = useRef<Group>(null);
  useFrame(() => {
    if (libro.current) libro.current.visible = mano.current > 0;
  });
  return (
    <group ref={grupo} visible={false}>
      <group ref={libro} position={[0, 0.06, 0.05]} rotation-x={-0.35} scale={0.85}>
        <Biblia roto={false} />
      </group>
    </group>
  );
}

/** El nombre sobre la cabeza, siempre de frente y sin que nada lo tape. */
export function Nombre({ texto, color }: { texto: string; color: string }) {
  const mapa = useMemo(() => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [256, 64];
    const g = c.getContext('2d')!;
    g.font = '400 40px Anton, Impact, "Arial Narrow", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const ancho = Math.min(248, g.measureText(texto).width + 28);
    g.fillStyle = '#0b0d14cc';
    g.beginPath();
    g.roundRect(128 - ancho / 2, 6, ancho, 52, 12);
    g.fill();
    g.fillStyle = color;
    g.fillText(texto, 128, 34, 224);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [texto, color]);
  useEffect(() => () => mapa.dispose(), [mapa]);
  return (
    <sprite scale={[1.5, 0.375, 1]} renderOrder={5}>
      <spriteMaterial
        map={mapa}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  );
}

// ---------- Efectos ----------

const PEDACITOS = 160;
interface Pedacito {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  vida: number;
  largo: number;
  tam: number;
}
interface Estallido {
  cuantos: number;
  colores: readonly string[];
  rapidez: number;
  tam: number;
  tiembla?: number;
}
const ESTALLIDOS: Partial<Record<Suceso['que'], Estallido>> = {
  golpe: { cuantos: 9, colores: ['#fff3c4', '#ffc83a'], rapidez: 3.4, tam: 0.09, tiembla: 0.7 },
  choque: { cuantos: 12, colores: ['#cfc9bd', '#8f8a80'], rapidez: 3, tam: 0.12, tiembla: 0.8 },
  cae: { cuantos: 10, colores: ['#ffffff', '#c9d3ea'], rapidez: 2.6, tam: 0.1 },
  explota: {
    cuantos: 46,
    colores: ['#ff5a2a', '#ffc83a', '#3a3a3a', '#7ee04a'],
    rapidez: 6.5,
    tam: 0.17,
    tiembla: 2.4,
  },
  rompe: { cuantos: 5, colores: ['#b9b2a4'], rapidez: 1.6, tam: 0.1 },
  gol: {
    cuantos: 60,
    colores: ['#ff4d4d', '#4c9bff', '#ffc83a', '#46d369'],
    rapidez: 7,
    tam: 0.12,
    tiembla: 1,
  },
  llega: { cuantos: 26, colores: ['#ffc83a', '#46d369', '#ff7ac8'], rapidez: 4.5, tam: 0.1 },
  atrapado: { cuantos: 12, colores: ['#ff4d4d'], rapidez: 3, tam: 0.1, tiembla: 0.6 },
  bollo: { cuantos: 5, colores: ['#f4f1e8'], rapidez: 1.8, tam: 0.08 },
  agarra: { cuantos: 14, colores: ['#ffc83a', '#ffffff'], rapidez: 3, tam: 0.08 },
  sopla: { cuantos: 60, colores: ['#ffffff', '#dfeaf2'], rapidez: 7.5, tam: 0.2, tiembla: 1.2 },
  vuelca: { cuantos: 9, colores: ['#4a2c18', '#7a4a28'], rapidez: 2.6, tam: 0.09 },
  pasa: { cuantos: 8, colores: ['#7ee04a'], rapidez: 2.6, tam: 0.08 },
};
const molde = new Object3D();
const tinte = new Color();

/** Pedacitos que saltan donde pasa algo. `donde` dice dónde está cada uno. */
export function Efectos<P>({
  donde,
}: {
  donde: (p: P, i: number) => { x: number; y?: number; z: number };
}) {
  const malla = useRef<InstancedMesh>(null);
  const lista = useRef<Pedacito[]>([]);
  const visto = useRef(0);
  const siguiente = useRef(0);
  useFrame((_, crudo) => {
    const { current: m } = malla;
    if (!m) return;
    const { sucesos, partida, patio, fase, pausado } = useMinis.getState();
    const p = (fase === 'festejo' || fase === 'sala' ? patio : partida) as P | null;
    for (const { id, s } of sucesos) {
      if (id <= visto.current) continue;
      visto.current = id;
      const e = ESTALLIDOS[s.que];
      if (!e || !p) continue;
      const quien = s.quien === undefined ? null : donde(p, s.quien);
      const [x, y, z] = [s.x ?? quien?.x ?? 0, (quien?.y ?? 0) + 0.9, s.z ?? quien?.z ?? 0];
      if (e.tiembla) sacudir(e.tiembla * (0.4 + (s.fuerza ?? 0.6)));
      for (let n = 0; n < e.cuantos; n++) {
        const [a, sube] = [Math.random() * Math.PI * 2, Math.random()];
        const r = e.rapidez * (0.4 + Math.random() * 0.6);
        const k = siguiente.current++ % PEDACITOS;
        const largo = 0.5 + Math.random() * 0.6;
        lista.current[k] = {
          x,
          y,
          z,
          vx: Math.cos(a) * r,
          vy: sube * r + 1.5,
          vz: Math.sin(a) * r,
          vida: largo,
          largo,
          tam: e.tam * (0.6 + Math.random() * 0.8),
        };
        m.setColorAt(k, tinte.set(e.colores[n % e.colores.length]!));
      }
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    const dt = pausado ? 0 : Math.min(crudo, 0.05);
    lista.current.forEach((p, k) => {
      p.vida -= dt;
      p.vy -= 12 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      molde.position.set(p.x, p.y, p.z);
      molde.rotation.set(p.vida * 9, p.vida * 7, 0);
      molde.scale.setScalar(p.vida > 0 ? p.tam * Math.min(1, (p.vida / p.largo) * 2) : 0);
      molde.updateMatrix();
      m.setMatrixAt(k, molde.matrix);
    });
    m.count = lista.current.length;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={malla}
      args={[unaVez('mini-pedacito', () => new BoxGeometry(1, 1, 1)), BLANCO, PEDACITOS]}
      frustumCulled={false}
    />
  );
}
const BLANCO = new MeshBasicMaterial({ color: '#ffffff' });
