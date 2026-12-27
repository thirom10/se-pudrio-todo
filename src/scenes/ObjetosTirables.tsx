/**
 * Objetos tirables (`MatchState.props`) como bloques: en el piso, en la mano del que lo agarró
 * o volando. Si el motor no manda `props`, no dibuja nada. También las manchas de cerveza
 * (`MatchState.hazards`) y el vidrio roto de la botella.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CylinderGeometry,
  Euler,
  IcosahedronGeometry,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { Group, Mesh, MeshLambertMaterial } from 'three';
import { useGameStore } from '../ui/store';
import { bloque, unir } from './geometria';
import { efectoDeBotella, formaDe, formaDeObjeto, opacidadMancha, ubicarObjeto } from './objetos';
import type { Forma } from './objetos';
import { Casco, LlaveFija } from './guion/Taller';
import { marcoDe, pisoEn } from './marco';
import type { FichaEscenario } from '../stages/fichaEscenario';

/** Botella de cerveza de bloques: cuerpo verde, cuello, tapita y etiqueta (S5). */
function Botella({ forma }: { forma: Forma }) {
  const cuerpo = forma.h * 0.62;
  return (
    <group>
      <mesh position-y={-forma.h / 2 + cuerpo / 2} castShadow>
        <boxGeometry args={[forma.w, cuerpo, forma.d]} />
        <meshLambertMaterial color={forma.color} />
      </mesh>
      <mesh position-y={-forma.h / 2 + cuerpo * 0.45}>
        <boxGeometry args={[forma.w * 1.04, cuerpo * 0.4, forma.d * 1.04]} />
        <meshLambertMaterial color="#c9a227" />
      </mesh>
      <mesh position-y={-forma.h / 2 + cuerpo + forma.h * 0.15}>
        <boxGeometry args={[forma.w * 0.4, forma.h * 0.3, forma.d * 0.4]} />
        <meshLambertMaterial color="#4a3317" />
      </mesh>
      <mesh position-y={forma.h / 2 - 0.012}>
        <boxGeometry args={[forma.w * 0.5, 0.025, forma.d * 0.5]} />
        <meshLambertMaterial color="#d8d8d8" />
      </mesh>
    </group>
  );
}

/** Monitor con la pantalla rota por el error, sobre su pie. */
function Monitor({ forma: f }: { forma: Forma }) {
  return (
    <group>
      <mesh geometry={bloque(f.w, f.h * 0.82, 0.05, 0.015)} position-y={f.h * 0.09} castShadow>
        <meshLambertMaterial color="#2a2f3b" />
      </mesh>
      <mesh position={[0, f.h * 0.09, 0.027]}>
        <planeGeometry args={[f.w * 0.92, f.h * 0.7]} />
        <meshBasicMaterial color="#a3141b" />
      </mesh>
      {[-0.05, 0.02].map((y, i) => (
        <mesh key={y} position={[0, f.h * 0.09 - y, 0.029]}>
          <planeGeometry args={[f.w * (i ? 0.62 : 0.4), i ? 0.05 : 0.02]} />
          <meshBasicMaterial color="#ffe3e0" />
        </mesh>
      ))}
      <mesh position-y={-f.h * 0.38} geometry={bloque(0.05, f.h * 0.2, 0.04, 0.01)}>
        <meshLambertMaterial color="#3a4050" />
      </mesh>
      <mesh position-y={-f.h / 2 + 0.01} geometry={bloque(0.24, 0.02, 0.17, 0.008)} castShadow>
        <meshLambertMaterial color="#3a4050" />
      </mesh>
    </group>
  );
}

/** Silla de oficina: asiento, respaldo, columna y estrella con ruedas. */
function SillaTirable({ forma: f }: { forma: Forma }) {
  const tela = <meshLambertMaterial color="#39435c" />;
  const metal = <meshLambertMaterial color="#6b7280" />;
  return (
    <group position-y={-f.h / 2}>
      <mesh position-y={0.3} geometry={bloque(f.w, 0.07, f.d, 0.03)} castShadow>
        {tela}
      </mesh>
      <mesh
        position={[f.w * 0.46, 0.55, 0]}
        geometry={bloque(0.06, 0.42, f.d * 0.94, 0.03)}
        castShadow
      >
        {tela}
      </mesh>
      <mesh position-y={0.17}>
        <cylinderGeometry args={[0.025, 0.025, 0.24, 10]} />
        {metal}
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i} rotation-y={(i * Math.PI * 2) / 5}>
          <mesh position={[0, 0.06, 0.11]}>
            <boxGeometry args={[0.035, 0.03, 0.22]} />
            {metal}
          </mesh>
          <mesh position={[0, 0.03, 0.21]}>
            <sphereGeometry args={[0.03, 10, 8]} />
            <meshLambertMaterial color="#15171c" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Taza({ forma: f }: { forma: Forma }) {
  return (
    <group>
      <mesh castShadow>
        <cylinderGeometry args={[f.w * 0.5, f.w * 0.44, f.h, 20]} />
        <meshLambertMaterial color="#e5383b" />
      </mesh>
      <mesh position-y={f.h / 2 + 0.001}>
        <cylinderGeometry args={[f.w * 0.43, f.w * 0.43, 0.002, 20]} />
        <meshLambertMaterial color="#2b1508" />
      </mesh>
      <mesh position-x={f.w * 0.55}>
        <torusGeometry args={[f.h * 0.27, 0.009, 8, 18]} />
        <meshLambertMaterial color="#e5383b" />
      </mesh>
    </group>
  );
}

/** Mochila de escuela: bolsillo, tiras y el buzo que asoma por el cierre. */
function Mochila({ forma: f }: { forma: Forma }) {
  return (
    <group>
      <mesh geometry={bloque(f.w, f.h, f.d * 0.7, 0.07)} castShadow>
        <meshLambertMaterial color={f.color} />
      </mesh>
      <mesh
        geometry={bloque(f.w * 0.76, f.h * 0.42, f.d * 0.36, 0.035)}
        position={[0, -f.h * 0.2, f.d * 0.4]}
        castShadow
      >
        <meshLambertMaterial color="#e0a526" />
      </mesh>
      <mesh geometry={bloque(f.w * 0.6, 0.05, f.d * 0.4, 0.02)} position-y={f.h / 2}>
        <meshLambertMaterial color="#b3262e" />
      </mesh>
      {[-0.09, 0.09].map((x) => (
        <mesh key={x} geometry={bloque(0.05, f.h * 0.8, 0.03, 0.012)} position={[x, 0, -f.d * 0.4]}>
          <meshLambertMaterial color="#1b3158" />
        </mesh>
      ))}
    </group>
  );
}

/** Pelota de fútbol gastada: blanca con gajos oscuros. */
function Pelota({ forma: f }: { forma: Forma }) {
  const gajos = useMemo(
    () =>
      unir('pelota-gajos', () => {
        const base = new IcosahedronGeometry(f.w / 2, 0).attributes.position!;
        const vistos = new Map<string, Vector3>();
        for (let i = 0; i < base.count; i++) {
          const v = new Vector3().fromBufferAttribute(base, i);
          vistos.set(
            v
              .toArray()
              .map((n) => n.toFixed(2))
              .join(),
            v,
          );
        }
        return [...vistos.values()].map((v) => {
          const giro = new Euler().setFromQuaternion(
            new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), v.clone().normalize()),
          );
          return {
            g: new CylinderGeometry(0.036, 0.04, 0.008, 5),
            pos: v.multiplyScalar(0.985).toArray(),
            rot: [giro.x, giro.y, giro.z] as const,
          };
        });
      }),
    [f.w],
  );
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[f.w / 2, 20, 14]} />
        <meshLambertMaterial color={f.color} />
      </mesh>
      <mesh geometry={gajos}>
        <meshLambertMaterial color="#24262a" />
      </mesh>
    </group>
  );
}

/** Termo con su tapa, para el mate del recreo. */
function Termo({ forma: f }: { forma: Forma }) {
  return (
    <group>
      <mesh position-y={-f.h * 0.12} castShadow>
        <cylinderGeometry args={[f.w / 2, f.w / 2, f.h * 0.76, 18]} />
        <meshLambertMaterial color={f.color} />
      </mesh>
      <mesh position-y={f.h * 0.38}>
        <cylinderGeometry args={[f.w * 0.34, f.w * 0.46, f.h * 0.24, 18]} />
        <meshLambertMaterial color="#c9ccce" />
      </mesh>
      <mesh position={[f.w * 0.62, 0, 0]}>
        <boxGeometry args={[0.022, f.h * 0.44, 0.03]} />
        <meshLambertMaterial color="#c9ccce" />
      </mesh>
    </group>
  );
}

/** Un objeto con su forma, centrado en el origen. */
export function Dibujo({ forma }: { forma: Forma }) {
  switch (forma.tipo) {
    case 'botella':
      return <Botella forma={forma} />;
    case 'monitor':
      return <Monitor forma={forma} />;
    case 'silla':
      return <SillaTirable forma={forma} />;
    case 'taza':
      return <Taza forma={forma} />;
    case 'mochila':
      return <Mochila forma={forma} />;
    case 'pelota':
      return <Pelota forma={forma} />;
    case 'termo':
      return <Termo forma={forma} />;
    case 'llave':
      return <LlaveFija />;
    case 'casco':
      return <Casco />;
    default:
      return (
        <mesh castShadow>
          <boxGeometry args={[forma.w, forma.h, forma.d]} />
          <meshLambertMaterial color={forma.color} />
        </mesh>
      );
  }
}

function Objeto({ id, escenario }: { id: string; escenario: FichaEscenario }) {
  const grupo = useRef<Group>(null);
  const forma = useMemo(() => {
    const p = useGameStore.getState().partida?.match.props?.find((o) => o.id === id);
    return formaDeObjeto(p ?? { id });
  }, [id]);
  useFrame((estado) => {
    const m = useGameStore.getState().partida?.match;
    const p = m?.props?.find((o) => o.id === id);
    const g = grupo.current;
    if (!g) return;
    if (!m || !p) {
      g.visible = false;
      return;
    }
    const u = ubicarObjeto(p, m, estado.clock.elapsedTime);
    g.visible = u.visible;
    g.position.set(u.x, u.y + pisoEn(escenario, u.x, u.z), u.z ?? 0);
    g.rotation.set(u.acostado ? -Math.PI / 2 : 0, u.rumbo ?? 0, u.giro);
  });
  return (
    <group ref={grupo} visible={false}>
      <Dibujo forma={forma} />
    </group>
  );
}

/**
 * Lo que está por tirar un especial, en la mano derecha mientras lleva el brazo para atrás. `cual`
 * dice en cada cuadro qué tiene (`null` si nada).
 */
export function PorTirar({ tipos, cual }: { tipos: readonly string[]; cual: () => string | null }) {
  const grupos = useRef<(Group | null)[]>([]);
  useFrame(() => {
    const ahora = cual();
    tipos.forEach((tipo, i) => {
      const g = grupos.current[i];
      if (g) g.visible = tipo === ahora;
    });
  });
  return tipos.map((tipo, i) => {
    const forma = formaDe(tipo);
    // Agarrado de una punta: el resto sale para el lado del pulgar.
    return (
      <group
        key={tipo}
        ref={(g) => {
          grupos.current[i] = g;
        }}
        visible={false}
        rotation-x={Math.PI / 2}
      >
        <group position-y={forma.h * (forma.tipo === 'casco' ? 0.55 : 0.32)}>
          <Dibujo forma={forma} />
        </group>
      </group>
    );
  });
}

/** Mancha de cerveza en el piso (S6): ámbar translúcida, se desvanece al final. */
function Mancha({ id, escenario }: { id: string; escenario: FichaEscenario }) {
  const malla = useRef<Mesh>(null);
  useFrame(() => {
    const h = useGameStore.getState().partida?.match.hazards?.find((z) => z.id === id);
    const g = malla.current;
    if (!g) return;
    g.visible = !!h;
    if (!h) return;
    g.position.set(h.x, 0.006 + pisoEn(escenario, h.x, h.z), h.z ?? 0);
    // En la 3D se pisa desde cualquier lado: es redonda.
    g.scale.set(h.halfWidth, h.halfWidth * (h.z === undefined ? 0.55 : 1), 1);
    (g.material as MeshLambertMaterial).opacity = opacidadMancha(h);
  });
  return (
    <mesh ref={malla} rotation-x={-Math.PI / 2} visible={false} renderOrder={1}>
      <circleGeometry args={[1, 24]} />
      <meshLambertMaterial
        color="#e0a526"
        transparent
        opacity={0.6}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </mesh>
  );
}

const CANTIDAD = 36;
interface Pedazo {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  vida: number;
}

/** Vidrio roto (verde) y salpicadura (ámbar) de la botella. */
function Vidrios() {
  const vidrio = useMemo(() => new MeshBasicMaterial({ color: '#5fae55' }), []);
  const cerveza = useMemo(() => new MeshBasicMaterial({ color: '#f2c14e' }), []);
  const mallas = useRef<(Mesh | null)[]>([]);
  const pedazos = useRef<Pedazo[]>(
    Array.from({ length: CANTIDAD }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, vida: 0 })),
  );
  const visto = useRef(0);
  const siguiente = useRef(0);
  useFrame((_, dt) => {
    const { eventos, partida } = useGameStore.getState();
    for (const { id, ev } of eventos) {
      if (id <= visto.current) continue;
      visto.current = id;
      const e = partida && efectoDeBotella(ev, partida.match);
      if (!e) continue;
      const n = e.salpica ? 16 : 10;
      for (let i = 0; i < n; i++) {
        const idx = siguiente.current++ % CANTIDAD;
        const p = pedazos.current[idx]!;
        p.x = e.x;
        p.y = e.y;
        // Se abre a lo ancho de la pantalla, un poco por delante de todo.
        const v = (Math.random() - 0.5) * 3;
        const { eje } = marcoDe(partida.match);
        p.x -= eje.z * 0.15;
        p.z = (e.z ?? 0) + eje.x * 0.15;
        p.vx = v * eje.x;
        p.vz = v * eje.z;
        p.vy = 1 + Math.random() * 2.2;
        p.vida = 0.45;
        const m = mallas.current[idx];
        if (m) m.material = e.salpica && i % 2 ? cerveza : vidrio;
      }
    }
    pedazos.current.forEach((p, i) => {
      const m = mallas.current[i];
      if (!m) return;
      if (p.vida <= 0) {
        m.visible = false;
        return;
      }
      p.vida -= dt;
      p.vy -= 9 * dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y = Math.max(0.02, p.y + p.vy * dt);
      m.visible = true;
      m.position.set(p.x, p.y, p.z);
      m.scale.setScalar(Math.max(0.2, p.vida * 2.2));
    });
  });
  return (
    <group>
      {Array.from({ length: CANTIDAD }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            mallas.current[i] = m;
          }}
          visible={false}
          material={vidrio}
        >
          <boxGeometry args={[0.035, 0.035, 0.035]} />
        </mesh>
      ))}
    </group>
  );
}

export function Objetos({ escenario }: { escenario: FichaEscenario }) {
  // Strings estables: solo se vuelve a renderizar si cambia la lista de objetos o de manchas.
  const ids = useGameStore((s) => s.partida?.match.props?.map((p) => p.id).join('|') ?? '');
  const manchas = useGameStore((s) => s.partida?.match.hazards?.map((h) => h.id).join('|') ?? '');
  return (
    <group>
      {ids
        .split('|')
        .filter(Boolean)
        .map((id) => (
          <Objeto key={id} id={id} escenario={escenario} />
        ))}
      {manchas
        .split('|')
        .filter(Boolean)
        .map((id) => (
          <Mancha key={id} id={id} escenario={escenario} />
        ))}
      <Vidrios />
    </group>
  );
}
