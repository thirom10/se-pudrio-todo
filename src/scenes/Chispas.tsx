import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshBasicMaterial } from 'three';
import type { Mesh } from 'three';
import { useGameStore } from '../ui/store';

const CANTIDAD = 48;

interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vida: number;
}

/** Chispas en los golpes (amarillo/rojo) y en los bloqueos (celeste), como en el prototipo. */
export function Chispas() {
  const golpe = useMemo(() => new MeshBasicMaterial({ color: '#ffd166' }), []);
  const bloqueo = useMemo(() => new MeshBasicMaterial({ color: '#8fd3ff' }), []);
  const mallas = useRef<(Mesh | null)[]>([]);
  const parts = useRef<Particula[]>(
    Array.from({ length: CANTIDAD }, () => ({ x: 0, y: 0, vx: 0, vy: 0, vida: 0 })),
  );
  const visto = useRef(0);
  const siguiente = useRef(0);

  useFrame((_, dt) => {
    const { eventos, partida } = useGameStore.getState();
    for (const { id, ev } of eventos) {
      if (id <= visto.current) continue;
      visto.current = id;
      if (!partida || (ev.type !== 'hit' && ev.type !== 'block' && ev.type !== 'xray_hit'))
        continue;
      const blanco = ev.target === 1 ? partida.match.p1 : partida.match.p2;
      const n = ev.type === 'block' ? 6 : 12;
      for (let i = 0; i < n; i++) {
        const idx = siguiente.current++ % CANTIDAD;
        const p = parts.current[idx]!;
        p.x = blanco.x - blanco.facing * 0.2;
        p.y = blanco.y + 1.2 + Math.random() * 0.3;
        p.vx = (Math.random() - 0.5) * 4;
        p.vy = Math.random() * 3;
        p.vida = 0.4;
        const m = mallas.current[idx];
        if (m) m.material = ev.type === 'block' ? bloqueo : golpe;
      }
    }
    parts.current.forEach((p, i) => {
      const m = mallas.current[i];
      if (!m) return;
      if (p.vida <= 0) {
        m.visible = false;
        return;
      }
      p.vida -= dt;
      p.vy -= 9 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      m.visible = true;
      m.position.set(p.x, p.y, 0.2);
      m.scale.setScalar(Math.max(0.1, p.vida * 2.5));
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
          material={golpe}
        >
          <boxGeometry args={[0.05, 0.05, 0.05]} />
        </mesh>
      ))}
    </group>
  );
}
