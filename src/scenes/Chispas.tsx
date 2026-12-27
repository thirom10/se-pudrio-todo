/**
 * Efectos del golpe en el punto de contacto: destello, onda en los fuertes, chispas que salen
 * para el lado del empuje, escudo celeste al bloquear y polvo al caer.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, Object3D } from 'three';
import type { InstancedMesh, Mesh, MeshBasicMaterial } from 'three';
import { ALTURA_ZONA, leerImpacto } from '../ui/impacto';
import { useGameStore } from '../ui/store';
import { flatten } from '../engine/depth';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { dibujoDeGolpe } from './dibujos';
import { alMundo, marcoDe, pisoEn, rumboAlMundo } from './marco';

const CHISPAS = 90;
const POLVO = 40;
const GOLPE = ['#ffffff', '#ffe08a', '#ff9a3c', '#ff5a2a'].map((c) => new Color(c));
const BLOQUEO = ['#ffffff', '#9fe0ff', '#4cc9f0'].map((c) => new Color(c));

interface Chispa {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  vida: number;
  total: number;
  /** Alto del piso donde cayó. */
  piso: number;
}
const apagada = (): Chispa => ({
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  vida: 0,
  total: 1,
  piso: 0,
});

export function Chispas({ escenario }: { escenario: FichaEscenario }) {
  const texturas = useMemo(() => dibujoDeGolpe(), []);
  const mallaChispas = useRef<InstancedMesh>(null);
  const mallaPolvo = useRef<InstancedMesh>(null);
  const destello = useRef<Mesh>(null);
  const aro = useRef<Mesh>(null);
  const datos = useRef({
    chispas: Array.from({ length: CHISPAS }, apagada),
    polvo: Array.from({ length: POLVO }, apagada),
    i: 0,
    j: 0,
    visto: 0,
    dash: [false, false],
    flash: { t: 9, dura: 0.12, tam: 1 },
    onda: { t: 9, tam: 1 },
  });
  const guia = useMemo(() => new Object3D(), []);

  useFrame((_, dtReal) => {
    const d = datos.current;
    const dt = Math.min(dtReal, 0.05);
    const { eventos, partida } = useGameStore.getState();
    const marco = marcoDe(partida?.match);
    // Las cuentas son de costado; esto pone cada partícula en su lugar del mundo.
    const poner = (p: Chispa, c: Omit<Chispa, 'vida' | 'piso'>): void => {
      const lugar = alMundo(marco, c.x, c.z);
      const v = rumboAlMundo(marco, c.vx, c.vz);
      const piso = partida?.match.depth ? pisoEn(escenario, lugar.x, lugar.z) : 0;
      Object.assign(p, c, lugar, { vx: v.x, vz: v.z, y: c.y + piso, piso, vida: c.total });
    };
    const plantar = (m: Mesh | null, x: number, y: number, z: number): void => {
      if (!m) return;
      const lugar = alMundo(marco, x, z);
      const piso = partida?.match.depth ? pisoEn(escenario, lugar.x, lugar.z) : 0;
      m.position.set(lugar.x, y + piso, lugar.z);
      m.rotation.y = marco.giro;
    };
    for (const { id, ev } of eventos) {
      if (id <= d.visto) continue;
      d.visto = id;
      if (!partida) continue;
      const m = flatten(partida.match);
      const { impacto } = leerImpacto([ev]);
      if (impacto) {
        const b = impacto.blanco === 1 ? m.p1 : m.p2;
        const otro = impacto.blanco === 1 ? m.p2 : m.p1;
        const lado = b.x >= otro.x ? 1 : -1;
        const x = b.x - lado * 0.2;
        const y = b.y + ALTURA_ZONA[impacto.zona];
        const ko = b.health <= 0 && !impacto.bloqueado;
        const fuerza = ko ? 1 : impacto.fuerza;
        const n = Math.round(impacto.bloqueado ? 8 : 10 + fuerza * 34);
        for (let k = 0; k < n; k++) {
          const p = d.chispas[d.i % CHISPAS]!;
          const a = (Math.random() - 0.5) * 2.3;
          const v = (impacto.bloqueado ? 2.4 : 3) + Math.random() * (3 + fuerza * 7);
          poner(p, {
            x,
            y,
            z: 0.12,
            vx: (impacto.bloqueado ? -lado : lado) * Math.cos(a) * v,
            vy: Math.sin(a) * v + 1.4,
            vz: (Math.random() - 0.3) * v * 0.5,
            total: 0.22 + Math.random() * 0.3,
          });
          const colores = impacto.bloqueado ? BLOQUEO : GOLPE;
          const color = colores[Math.floor(Math.random() * colores.length)]!;
          mallaChispas.current?.setColorAt(d.i % CHISPAS, color);
          d.i++;
        }
        if (mallaChispas.current?.instanceColor)
          mallaChispas.current.instanceColor.needsUpdate = true;
        d.flash = { t: 0, dura: 0.09 + fuerza * 0.12, tam: 0.55 + fuerza * 1.25 };
        plantar(destello.current, x, y, 0.3);
        if (destello.current) destello.current.rotation.z = Math.random() * Math.PI;
        tenir(destello.current, impacto.bloqueado ? '#6fd3ff' : '#ffc46b', 1.6);
        if (impacto.bloqueado || fuerza > 0.4) {
          d.onda = { t: 0, tam: impacto.bloqueado ? 0.7 : 0.9 + fuerza * 1.6 };
          plantar(aro.current, x, y, 0.25);
          tenir(aro.current, impacto.bloqueado ? '#4cc9f0' : '#ffb35c', 1.3);
        }
      }
      if (ev.type === 'object_hit' || ev.type === 'object_break') {
        const o = escenario.pelea3d?.obstaculos.find((q) => q.id === ev.prop);
        for (let k = ev.type === 'object_break' ? 22 : 6; o && k > 0; k--) {
          const a = Math.random() * Math.PI * 2;
          const lejos = Math.random() * (o.radio ?? Math.min(o.ancho ?? 0, o.fondo ?? 0) / 2);
          const piso = pisoEn(escenario, o.x, o.z);
          const total = 0.5 + Math.random() * 0.6;
          Object.assign(d.polvo[d.j++ % POLVO]!, {
            x: o.x + Math.cos(a) * lejos,
            y: piso + 0.1 + Math.random() * Math.min(1.2, o.alto),
            z: o.z + Math.sin(a) * lejos,
            vx: Math.cos(a) * (0.5 + Math.random()),
            vy: 0.1 + Math.random() * 0.5,
            vz: Math.sin(a) * (0.5 + Math.random()),
            piso,
            total,
            vida: total,
          });
        }
      }
      if (ev.type === 'ko' || ev.type === 'slip' || ev.type === 'xray_end' || ev.type === 'crash') {
        const quien = ev.type === 'xray_end' || ev.type === 'crash' ? ev.target : ev.player;
        const f = quien === 1 ? m.p1 : m.p2;
        for (let k = 0; k < 14; k++) {
          const p = d.polvo[d.j++ % POLVO]!;
          const a = Math.random() * Math.PI * 2;
          poner(p, {
            x: f.x,
            y: 0.08,
            z: 0,
            vx: Math.cos(a) * (0.8 + Math.random()),
            vy: 0.25 + Math.random() * 0.4,
            vz: Math.sin(a) * 0.7,
            total: 0.6 + Math.random() * 0.4,
          });
        }
      }
    }

    // Polvito que levanta al arrancar a correr o al esquivar para atrás.
    if (partida) {
      const m = flatten(partida.match);
      [m.p1, m.p2].forEach((f, i) => {
        const arranca = !!f.dash && f.dash !== 'side' && !d.dash[i];
        d.dash[i] = !!f.dash;
        if (!arranca) return;
        const lado = f.dash === 'run' ? -f.facing : f.facing;
        for (let k = 0; k < 8; k++) {
          const p = d.polvo[d.j++ % POLVO]!;
          poner(p, {
            x: f.x + lado * (0.05 + k * 0.07),
            y: 0.03 + Math.random() * 0.05,
            z: (Math.random() - 0.5) * 0.5,
            vx: lado * (0.4 + Math.random() * 1.8),
            vy: 0.2 + Math.random() * 0.5,
            vz: (Math.random() - 0.5) * 0.9,
            total: 0.22 + Math.random() * 0.2,
          });
        }
      });
    }

    // Chispas: rayitas orientadas según su velocidad.
    d.chispas.forEach((p, i) => {
      p.vida -= dt;
      const k = Math.max(0, p.vida / p.total);
      if (k > 0) {
        p.vy -= 11 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.02 + p.piso, p.y + p.vy * dt);
        p.z += p.vz * dt;
      }
      guia.position.set(p.x, p.y, p.z);
      const vx = p.vx * marco.eje.x + p.vz * marco.eje.z;
      guia.rotation.set(0, marco.giro, Math.atan2(p.vy, vx));
      const v = Math.hypot(vx, p.vy);
      guia.scale.set(k ? (0.05 + v * 0.028) * k : 0, k ? 0.024 * k : 0, k ? 0.024 * k : 0);
      guia.updateMatrix();
      mallaChispas.current?.setMatrixAt(i, guia.matrix);
    });
    if (mallaChispas.current) mallaChispas.current.instanceMatrix.needsUpdate = true;
    d.polvo.forEach((p, i) => {
      p.vida -= dt;
      const k = Math.max(0, p.vida / p.total);
      p.x += p.vx * dt * k;
      p.y += p.vy * dt;
      p.z += p.vz * dt * k;
      guia.position.set(p.x, p.y, p.z);
      guia.rotation.set(0, 0, 0);
      guia.scale.setScalar(k ? 0.05 + (1 - k) * 0.16 * Math.sqrt(k) : 0);
      guia.updateMatrix();
      mallaPolvo.current?.setMatrixAt(i, guia.matrix);
    });
    if (mallaPolvo.current) mallaPolvo.current.instanceMatrix.needsUpdate = true;

    d.flash.t += dt;
    d.onda.t += dt;
    animar(destello.current, d.flash.t / d.flash.dura, d.flash.tam, 0.55, 1);
    animar(aro.current, d.onda.t / 0.28, d.onda.tam, 0.25, 0.8);
  });

  return (
    <group>
      <instancedMesh
        ref={mallaChispas}
        args={[undefined, undefined, CHISPAS]}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshBasicMaterial color={[2.2, 2, 1.8]} />
      </instancedMesh>
      <instancedMesh ref={mallaPolvo} args={[undefined, undefined, POLVO]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshLambertMaterial color="#b9a78f" transparent opacity={0.28} depthWrite={false} />
      </instancedMesh>
      {(
        [
          [destello, texturas.estrella],
          [aro, texturas.aro],
        ] as const
      ).map(([ref, map], i) => (
        <mesh key={i} ref={ref} visible={false} renderOrder={5}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={map}
            transparent
            depthWrite={false}
            depthTest={false}
            blending={AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
}

function tenir(m: Mesh | null, color: string, brillo: number): void {
  (m?.material as MeshBasicMaterial | undefined)?.color.set(color).multiplyScalar(brillo);
}

/** Crece de `desde` a 1 veces `tam` mientras se apaga; `p` es el progreso (oculto al pasar 1). */
function animar(m: Mesh | null, p: number, tam: number, desde: number, alfa: number): void {
  if (!m) return;
  m.visible = p < 1;
  if (p >= 1) return;
  m.scale.setScalar(tam * (desde + (1 - desde) * Math.sqrt(p)));
  (m.material as MeshBasicMaterial).opacity = alfa * (1 - p * p);
}
