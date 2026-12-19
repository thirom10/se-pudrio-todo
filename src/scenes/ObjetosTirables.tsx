/**
 * Objetos tirables (`MatchState.props`) como bloques: en el piso, en la mano del que lo agarró
 * o volando. Si el motor no manda `props`, no dibuja nada. También las manchas de cerveza
 * (`MatchState.hazards`) y el vidrio roto de la botella.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshBasicMaterial } from 'three';
import type { Group, Mesh, MeshStandardMaterial } from 'three';
import { useGameStore } from '../ui/store';
import { efectoDeBotella, formaDeObjeto, opacidadMancha, ubicarObjeto } from './objetos';
import type { Forma } from './objetos';

/** Botella de cerveza de bloques: cuerpo verde, cuello, tapita y etiqueta (S5). */
function Botella({ forma }: { forma: Forma }) {
  const cuerpo = forma.h * 0.62;
  return (
    <group>
      <mesh position-y={-forma.h / 2 + cuerpo / 2} castShadow>
        <boxGeometry args={[forma.w, cuerpo, forma.d]} />
        <meshStandardMaterial color={forma.color} roughness={0.25} metalness={0.1} />
      </mesh>
      <mesh position-y={-forma.h / 2 + cuerpo * 0.45}>
        <boxGeometry args={[forma.w * 1.04, cuerpo * 0.4, forma.d * 1.04]} />
        <meshStandardMaterial color="#c9a227" roughness={0.6} />
      </mesh>
      <mesh position-y={-forma.h / 2 + cuerpo + forma.h * 0.15}>
        <boxGeometry args={[forma.w * 0.4, forma.h * 0.3, forma.d * 0.4]} />
        <meshStandardMaterial color="#4a3317" roughness={0.3} />
      </mesh>
      <mesh position-y={forma.h / 2 - 0.012}>
        <boxGeometry args={[forma.w * 0.5, 0.025, forma.d * 0.5]} />
        <meshStandardMaterial color="#d8d8d8" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

function Objeto({ id }: { id: string }) {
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
    g.position.set(u.x, u.y, 0);
    g.rotation.set(0, 0, u.giro);
  });
  return (
    <group ref={grupo} visible={false}>
      {forma.tipo === 'botella' ? (
        <Botella forma={forma} />
      ) : (
        <mesh castShadow>
          <boxGeometry args={[forma.w, forma.h, forma.d]} />
          <meshStandardMaterial color={forma.color} roughness={0.7} />
        </mesh>
      )}
    </group>
  );
}

/** Mancha de cerveza en el piso (S6): ámbar translúcida, se desvanece al final. */
function Mancha({ id }: { id: string }) {
  const malla = useRef<Mesh>(null);
  useFrame(() => {
    const h = useGameStore.getState().partida?.match.hazards?.find((z) => z.id === id);
    const g = malla.current;
    if (!g) return;
    g.visible = !!h;
    if (!h) return;
    g.position.set(h.x, 0.006, 0);
    g.scale.set(h.halfWidth, h.halfWidth * 0.55, 1);
    (g.material as MeshStandardMaterial).opacity = opacidadMancha(h);
  });
  return (
    <mesh ref={malla} rotation-x={-Math.PI / 2} visible={false} renderOrder={1}>
      <circleGeometry args={[1, 24]} />
      <meshStandardMaterial
        color="#e0a526"
        transparent
        opacity={0.6}
        depthWrite={false}
        roughness={0.15}
        metalness={0.1}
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
  vx: number;
  vy: number;
  vida: number;
}

/** Vidrio roto (verde) y salpicadura (ámbar) de la botella. */
function Vidrios() {
  const vidrio = useMemo(() => new MeshBasicMaterial({ color: '#5fae55' }), []);
  const cerveza = useMemo(() => new MeshBasicMaterial({ color: '#f2c14e' }), []);
  const mallas = useRef<(Mesh | null)[]>([]);
  const pedazos = useRef<Pedazo[]>(
    Array.from({ length: CANTIDAD }, () => ({ x: 0, y: 0, vx: 0, vy: 0, vida: 0 })),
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
        p.vx = (Math.random() - 0.5) * 3;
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
      p.y = Math.max(0.02, p.y + p.vy * dt);
      m.visible = true;
      m.position.set(p.x, p.y, 0.15);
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

export function Objetos() {
  // Strings estables: solo se vuelve a renderizar si cambia la lista de objetos o de manchas.
  const ids = useGameStore((s) => s.partida?.match.props?.map((p) => p.id).join('|') ?? '');
  const manchas = useGameStore((s) => s.partida?.match.hazards?.map((h) => h.id).join('|') ?? '');
  return (
    <group>
      {ids
        .split('|')
        .filter(Boolean)
        .map((id) => (
          <Objeto key={id} id={id} />
        ))}
      {manchas
        .split('|')
        .filter(Boolean)
        .map((id) => (
          <Mancha key={id} id={id} />
        ))}
      <Vidrios />
    </group>
  );
}
