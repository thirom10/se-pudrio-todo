/**
 * Modelos de bloques de la utilería de los guiones, por `tipo` (`UtileriaGuion.tipo`).
 * Tipos: `cerveza`, `caja`, `barril` (se rompe en tablas + espuma), `bolsa_papas` (papas volando
 * y bolsa aplastada) y `gotas_cerveza`. Para agregar un tipo sumá una entrada a
 * `MODELOS`; un tipo desconocido se dibuja como una caja. Las medidas están en metros y el
 * origen del objeto es su centro (en la mano, el centro queda en el puño).
 */
import { useMemo, useRef } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';

export interface PropsModelo {
  /** Se rompió (`accion: 'romper'`). */
  roto: boolean;
  /** Ticks desde que se rompió, para animar los pedazos. */
  rotoTicks: number;
  /**
   * Ticks "visuales" desde que se rompió, leídos cada frame (avanzan más lento en cámara
   * lenta). Si falta, se usa `rotoTicks`.
   */
  reloj?: () => number;
}

const G = 9.8 / 3600; // gravedad en m/tick²

interface Pedazo {
  vx: number;
  vy: number;
  vz: number;
  giro: number;
}

/** Pedazos que salen volando desde el centro y caen hasta el piso (`piso` = y local del piso). */
function usePedazos(n: number, fuerza: number, seed: number): Pedazo[] {
  return useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + seed;
        const r = 0.6 + ((i * 7919 + seed * 13) % 10) / 20;
        return {
          vx: (Math.cos(a) * fuerza * r) / 60,
          vy: ((2 + ((i * 31) % 5) * 0.5) * fuerza) / 60,
          vz: (Math.sin(a) * fuerza * r * 0.7) / 60,
          giro: ((i % 2 ? 1 : -1) * (4 + (i % 5))) / 60,
        };
      }),
    [n, fuerza, seed],
  );
}

function moverPedazos(
  grupo: Group | null,
  pedazos: readonly Pedazo[],
  t: number,
  piso: number,
  gravedad = G,
): void {
  if (!grupo) return;
  grupo.children.forEach((hijo, i) => {
    const p = pedazos[i];
    if (!p) return;
    const y = Math.max(piso, p.vy * t - 0.5 * gravedad * t * t);
    hijo.position.set(p.vx * t, y, p.vz * t);
    hijo.rotation.set(p.giro * t, p.giro * t * 0.7, 0);
  });
}

function Barril({ roto, rotoTicks, reloj }: PropsModelo) {
  const tablas = usePedazos(10, 2.2, 1);
  const espuma = usePedazos(24, 1.6, 2);
  const gT = useRef<Group>(null);
  const gE = useRef<Group>(null);
  useFrame(() => {
    if (!roto) return;
    const t = reloj ? reloj() : rotoTicks;
    // El barril se rompe en la cabeza (~0,35 m del piso): los pedazos caen hasta el piso.
    moverPedazos(gT.current, tablas, t, -0.3);
    moverPedazos(gE.current, espuma, t, -0.3);
    if (gE.current) gE.current.visible = t < 50;
  });
  if (roto) {
    return (
      <group>
        <group ref={gT}>
          {tablas.map((_, i) => (
            <mesh key={i}>
              <boxGeometry args={[0.07, 0.36, 0.025]} />
              <meshStandardMaterial color="#8a5a2b" roughness={0.85} />
            </mesh>
          ))}
        </group>
        <group ref={gE}>
          {espuma.map((_, i) => (
            <mesh key={i}>
              <sphereGeometry args={[0.035, 6, 5]} />
              <meshStandardMaterial color={i % 3 ? '#fff8e6' : '#e8b33a'} roughness={0.6} />
            </mesh>
          ))}
        </group>
      </group>
    );
  }
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[0.2, 0.2, 0.42, 16]} />
        <meshStandardMaterial color="#8a5a2b" roughness={0.8} />
      </mesh>
      {[-0.13, 0.13].map((y) => (
        <mesh key={y} position-y={y}>
          <cylinderGeometry args={[0.215, 0.215, 0.035, 16]} />
          <meshStandardMaterial color="#555" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function BolsaPapas({ roto, rotoTicks, reloj }: PropsModelo) {
  const papas = usePedazos(30, 1.8, 3);
  const g = useRef<Group>(null);
  const b = useRef<Group>(null);
  useFrame(() => {
    if (!roto) return;
    const t = reloj ? reloj() : rotoTicks;
    // Se rompe en la cabeza (~1,9 m): las papas vuelan y la bolsa aplastada cae al piso.
    moverPedazos(g.current, papas, t, -1.85, G * 0.6);
    if (b.current) b.current.position.y = Math.max(-1.85, -0.5 * G * t * t);
  });
  return (
    <group>
      <group ref={b}>
        <mesh scale={roto ? [1.15, 0.35, 1] : 1}>
          <boxGeometry args={[0.26, 0.34, 0.1]} />
          <meshStandardMaterial color="#e0262b" roughness={0.5} />
        </mesh>
        <mesh position-z={0.051} scale={roto ? [1.15, 0.35, 1] : 1}>
          <boxGeometry args={[0.16, 0.12, 0.002]} />
          <meshStandardMaterial color="#ffd23f" roughness={0.5} />
        </mesh>
      </group>
      {roto && (
        <group ref={g}>
          {papas.map((_, i) => (
            <mesh key={i}>
              <boxGeometry args={[0.05, 0.008, 0.04]} />
              <meshStandardMaterial color="#f2c14e" roughness={0.6} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

/** Gotas de cerveza que caen en loop mientras se ve (se toma el barril). */
function GotasCerveza() {
  const g = useRef<Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame((estado) => {
    if (!g.current) return;
    if (t0.current === null) t0.current = estado.clock.elapsedTime;
    const t = estado.clock.elapsedTime - t0.current;
    g.current.children.forEach((hijo, i) => {
      const fase = (t * 1.6 + i / 8) % 1;
      (hijo as Mesh).position.set(((i % 3) - 1) * 0.06, -fase * 1.3, ((i % 2) - 0.5) * 0.08);
    });
  });
  return (
    <group ref={g}>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.018, 6, 5]} />
          <meshStandardMaterial color="#e8b33a" transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function Cerveza({ roto }: PropsModelo) {
  if (roto) {
    // Lata aplastada.
    return (
      <mesh scale={[1.3, 0.3, 1.3]}>
        <cylinderGeometry args={[0.033, 0.033, 0.12, 14]} />
        <meshStandardMaterial color="#c9ccd1" metalness={0.7} roughness={0.35} />
      </mesh>
    );
  }
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[0.033, 0.033, 0.12, 14]} />
        <meshStandardMaterial color="#c9ccd1" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.0335, 0.0335, 0.06, 14]} />
        <meshStandardMaterial color="#d4a017" roughness={0.5} />
      </mesh>
    </group>
  );
}

function Caja({ roto }: PropsModelo) {
  return (
    <mesh scale={roto ? [1.2, 0.3, 1.2] : 1}>
      <boxGeometry args={[0.15, 0.15, 0.15]} />
      <meshStandardMaterial color="#8a6a43" roughness={0.8} />
    </mesh>
  );
}

/** Registro de tipos de utilería. */
const MODELOS: Record<string, (p: PropsModelo) => JSX.Element> = {
  cerveza: Cerveza,
  caja: Caja,
  barril: Barril,
  bolsa_papas: BolsaPapas,
  gotas_cerveza: GotasCerveza,
};

export function ModeloUtileria({ tipo, ...p }: PropsModelo & { tipo: string }) {
  const Modelo = MODELOS[tipo] ?? Caja;
  return <Modelo {...p} />;
}
