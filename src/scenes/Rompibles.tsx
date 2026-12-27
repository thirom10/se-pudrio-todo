/**
 * Pelea 3D: lo que se rompe del decorado. Cada cosa va adentro de un `<Rompible id>` con el mismo id
 * que su obstáculo en la ficha; esto mira el estado de la pelea y la muestra entera, ladeada por los
 * golpes o hecha pedazos. Como sale del estado y no de los eventos, si el online corrige un tick y
 * resulta que no se había roto, vuelve sola a su lugar.
 *
 * Los pedazos salen de las mismas piezas del dibujo (tamaño y color) y van todos en una malla.
 */
import { useContext, useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Matrix4, Mesh, MeshLambertMaterial, Object3D, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Group, InstancedMesh } from 'three';
import type { DepthArena, FloorVector } from '../engine/types';
import type { FichaEscenario, Obstaculo3d } from '../stages/fichaEscenario';
import { useGameStore } from '../ui/store';
import { azar, vuelo } from './guion/pedazos';
import { pisoEn } from './marco';
import { Registrados } from './seRompe';
import type { Registro } from './seRompe';

/** Marca a qué obstáculo corresponde lo que tiene adentro. Fuera de la pelea 3D no hace nada. */
export function Rompible({ id, children }: { id: string; children: ReactNode }) {
  const registro = useContext(Registrados);
  const g = useRef<Group>(null);
  useLayoutEffect(() => {
    const grupo = g.current;
    if (!grupo || !registro) return;
    const todos = registro.get(id) ?? new Set();
    registro.set(id, todos.add(grupo));
    return () => {
      todos.delete(grupo);
    };
  }, [registro, id]);
  return (
    <group ref={g} userData={{ rompible: id }}>
      {children}
    </group>
  );
}

/** Pedazos como mucho por cosa: con más, no se distinguen. */
const PEDAZOS = 26;
/** Las piezas más largas que esto se parten. */
const LARGO_PEDAZO = 0.42;
/** Ticks que se siguen moviendo los pedazos. */
const DURA = 200;
/** Cuánto se ladea algo justo antes de romperse, y cuánto lo sacude cada golpe. */
const LADEADO = 0.14;
const SACUDON = 0.05;
const TICKS_SACUDON = 16;

interface Pedazo {
  desde: Vector3;
  giro: Quaternion;
  echado: Quaternion;
  eje: Vector3;
  vueltas: number;
  tam: Vector3;
  color: Color;
  vx: number;
  vy: number;
  vz: number;
  piso: number;
}

/** Las piezas lisas con las que está dibujado, en el mundo y partidas en pedazos. */
function piezasDe(grupos: Iterable<Group>): Pick<Pedazo, 'desde' | 'giro' | 'tam' | 'color'>[] {
  const piezas: Pick<Pedazo, 'desde' | 'giro' | 'tam' | 'color'>[] = [];
  const escala = new Vector3();
  for (const grupo of grupos)
    grupo.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const material: unknown = o.material;
      if (!(material instanceof MeshLambertMaterial) || material.map || material.vertexColors)
        return;
      const g = o.geometry as BufferGeometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const caja = g.boundingBox!;
      o.updateWorldMatrix(true, false);
      const giro = new Quaternion();
      o.matrixWorld.decompose(new Vector3(), giro, escala);
      const lados = caja.getSize(new Vector3());
      const partes = lados
        .clone()
        .multiply(escala)
        .toArray()
        .map((l) => Math.max(1, Math.min(4, Math.round(Math.abs(l) / LARGO_PEDAZO))));
      const [nx, ny, nz] = partes as [number, number, number];
      for (let i = 0; i < nx * ny * nz; i++) {
        const k = [i % nx, Math.floor(i / nx) % ny, Math.floor(i / (nx * ny))];
        const desde = new Vector3(
          caja.min.x + (lados.x * (k[0]! + 0.5)) / nx,
          caja.min.y + (lados.y * (k[1]! + 0.5)) / ny,
          caja.min.z + (lados.z * (k[2]! + 0.5)) / nz,
        ).applyMatrix4(o.matrixWorld);
        const tam = new Vector3(lados.x / nx, lados.y / ny, lados.z / nz)
          .multiply(escala)
          .multiplyScalar(0.86);
        // Bien finito no se ve, y macizo parece una caja: queda como una tabla o una chapa.
        const [a, b, c] = tam.toArray();
        const chico = Math.min(a, b, c);
        const cortar = (l: number) => Math.min(l === chico ? 0.11 : 0.4, Math.max(0.025, l));
        tam.set(cortar(a), cortar(b), cortar(c));
        piezas.push({ desde, giro: giro.clone(), tam, color: material.color.clone() });
      }
    });
  const volumen = (t: Vector3) => t.x * t.y * t.z;
  return piezas.sort((a, b) => volumen(b.tam) - volumen(a.tam)).slice(0, PEDAZOS);
}

const ARRIBA = new Vector3(0, 1, 0);

/** Acostado sobre su cara más grande, girado `yaw`. */
function echado(tam: Vector3, yaw: number): Quaternion {
  const { x, y, z } = tam;
  const acostar = new Quaternion();
  if (x <= y && x <= z) acostar.setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
  else if (z < y) acostar.setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
  return new Quaternion().setFromAxisAngle(ARRIBA, yaw).multiply(acostar);
}

/** Para dónde sale cada pedazo: para afuera y del lado contrario al que le pegó. */
function romper(
  ficha: FichaEscenario,
  o: Obstaculo3d,
  grupos: Iterable<Group>,
  semilla: number,
  empuje: { x: number; z: number },
): Pedazo[] {
  const r = azar(semilla * 911 + 7);
  const { xMin, xMax, zMin, zMax } = ficha.pelea3d!.limites;
  return piezasDe(grupos).map((p) => {
    const ang = r() * Math.PI * 2;
    const v = 0.006 + r() * 0.022;
    const vx = Math.cos(ang) * v + empuje.x * (0.008 + r() * 0.026) + (p.desde.x - o.x) * 0.012;
    const vz = Math.sin(ang) * v + empuje.z * (0.008 + r() * 0.026) + (p.desde.z - o.z) * 0.012;
    // Lo que va a parar al otro lado de la pared, rebota.
    const adentro = (a: number, w: number, min: number, max: number) =>
      a + w * 40 < min || a + w * 40 > max ? -w * 0.5 : w;
    const [wx, wz] = [adentro(p.desde.x, vx, xMin, xMax), adentro(p.desde.z, vz, zMin, zMax)];
    const chico = Math.min(p.tam.x, p.tam.y, p.tam.z);
    return {
      ...p,
      echado: echado(p.tam, r() * Math.PI * 2),
      eje: new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
      vueltas: 0.1 + r() * 0.22,
      vx: wx,
      vy: 0.02 + r() * 0.05,
      vz: wz,
      piso: pisoEn(ficha, p.desde.x + wx * 30, p.desde.z + wz * 30) + chico / 2 + r() * 0.012,
    };
  });
}

const guia = new Object3D();
const vuelta = new Quaternion();
const BLANCO = new Color('#ffffff');
const ESCONDIDO = new Matrix4().makeScale(0, 0, 0);

function ponerPedazos(m: InstancedMesh, base: number, pedazos: readonly Pedazo[], t: number): void {
  for (let i = 0; i < PEDAZOS; i++) {
    const p = pedazos[i];
    if (!p) {
      m.setMatrixAt(base + i, ESCONDIDO);
      continue;
    }
    const v = vuelo(
      { y0: Math.max(p.desde.y, p.piso), piso: p.piso, vy: p.vy, rebote: 0.32, rueda: 7 },
      t,
    );
    guia.position.set(p.desde.x + p.vx * v.avance, v.y, p.desde.z + p.vz * v.avance);
    // Da vueltas en el aire y, a medida que cae, termina acostado.
    const cae = p.vy * 370 + Math.sqrt(Math.max(0, p.desde.y - p.piso)) * 27;
    const k = Math.min(1, t / Math.max(8, cae));
    guia.quaternion
      .copy(p.giro)
      .premultiply(vuelta.setFromAxisAngle(p.eje, p.vueltas * t))
      .slerp(p.echado, k * k);
    guia.scale.copy(p.tam);
    guia.updateMatrix();
    m.setMatrixAt(base + i, guia.matrix);
  }
  m.instanceMatrix.needsUpdate = true;
}

/** Lo ladea alrededor de su base, esté dibujado adentro del grupo que esté. */
function ladear(g: Group, o: Obstaculo3d, piso: number, eje: Vector3, angulo: number): void {
  g.matrixAutoUpdate = false;
  if (angulo === 0) g.matrix.identity();
  else {
    const padre = g.parent!;
    const m = new Matrix4()
      .makeTranslation(o.x, piso, o.z)
      .multiply(new Matrix4().makeRotationAxis(eje, angulo))
      .multiply(new Matrix4().makeTranslation(-o.x, -piso, -o.z));
    g.matrix.copy(padre.matrixWorld).invert().multiply(m).multiply(padre.matrixWorld);
  }
  g.matrixWorldNeedsUpdate = true;
}

/** Cómo quedó cada cosa la última vez que se dibujó. */
interface Estado {
  gasto: number;
  roto: boolean;
  /** Ticks desde el último golpe o desde que se rompió. */
  t: number;
  empuje: { x: number; z: number };
  pedazos: Pedazo[];
}

/** Lo que hace falta de una pelea: qué sigue en pie y dónde está cada uno. */
export interface PisoDePelea {
  readonly arena: DepthArena;
  readonly gente: readonly FloorVector[];
}

/** La de siempre. Los otros juegos de pelea pasan la suya. */
const laDeSiempre = (): PisoDePelea | null => {
  const m = useGameStore.getState().partida?.match;
  return m?.depth
    ? {
        arena: m.depth.arena,
        gente: [m.p1, m.p2].map((f) => ({ x: f.x, z: f.depth?.z ?? 0 })),
      }
    : null;
};

/** De qué lado le pegaron: del que tenía más cerca. */
function empujeDe({ gente }: PisoDePelea, o: Obstaculo3d): { x: number; z: number } {
  const cerca = gente
    .map((f) => ({ x: o.x - f.x, z: o.z - f.z }))
    .map((d) => ({ ...d, l: Math.hypot(d.x, d.z) || 1 }))
    .sort((a, b) => a.l - b.l)[0]!;
  return { x: cerca.x / cerca.l, z: cerca.z / cerca.l };
}

/** Va alrededor del decorado de la pelea 3D: maneja lo que se rompe y dibuja los pedazos. */
export function Rompibles({
  ficha,
  leer = laDeSiempre,
  children,
}: {
  ficha: FichaEscenario;
  leer?: () => PisoDePelea | null;
  children: ReactNode;
}) {
  const registro = useMemo((): Registro => new Map(), []);
  const cosas = useMemo(
    () => (ficha.pelea3d?.obstaculos ?? []).filter((o) => o.aguante !== undefined),
    [ficha],
  );
  const estados = useRef(new Map<string, Estado>());
  const malla = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const m = malla.current;
    if (!m) return;
    for (let i = 0; i < m.count; i++) {
      m.setMatrixAt(i, ESCONDIDO);
      // Con los colores puestos desde el principio no hay que recompilar en la primera rotura.
      m.setColorAt(i, BLANCO);
    }
  }, [cosas]);

  useFrame((_, dt) => {
    const m = malla.current;
    const pelea = leer();
    if (!m) return;
    const enPie = pelea && new Map(pelea.arena.obstacles.map((o) => [o.id, o]));
    cosas.forEach((o, i) => {
      const grupos = registro.get(o.id) ?? [];
      const ahora = enPie?.get(o.id);
      const roto = !!enPie && !ahora;
      const gasto = ahora?.wear ?? 0;
      let e = estados.current.get(o.id);
      if (!e) {
        e = { gasto: 0, roto: false, t: DURA, empuje: { x: 0, z: 0 }, pedazos: [] };
        estados.current.set(o.id, e);
      }
      if (roto !== e.roto) {
        for (const g of grupos) g.visible = !roto;
        e.pedazos = roto ? romper(ficha, o, grupos, i + 1, empujeDe(pelea!, o)) : [];
        e.pedazos.forEach((p, k) => m.setColorAt(i * PEDAZOS + k, p.color));
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        ponerPedazos(m, i * PEDAZOS, e.pedazos, 0);
        e.roto = roto;
        e.t = 0;
      } else if (gasto !== e.gasto && !roto) {
        if (gasto > e.gasto) e.empuje = empujeDe(pelea!, o);
        e.t = 0;
      } else if (e.t >= DURA) return;
      e.gasto = gasto;
      e.t = Math.min(DURA, e.t + Math.min(dt, 0.05) * 60);
      if (roto) ponerPedazos(m, i * PEDAZOS, e.pedazos, e.t);
      else {
        const sacude = Math.max(0, 1 - e.t / TICKS_SACUDON);
        const angulo =
          (gasto / (o.aguante ?? 1)) * LADEADO + Math.cos(e.t * 1.1) * sacude * sacude * SACUDON;
        // Un poco de giro sobre sí mismo, para que no parezca una bisagra.
        const eje = new Vector3(e.empuje.z, 0.5, -e.empuje.x).normalize();
        const quieto = gasto === 0 && sacude === 0;
        const piso = pisoEn(ficha, o.x, o.z);
        for (const g of grupos) ladear(g, o, piso, eje, quieto ? 0 : angulo);
      }
    });
  });

  return (
    <Registrados.Provider value={registro}>
      {children}
      {cosas.length > 0 && (
        <instancedMesh
          ref={malla}
          args={[undefined, undefined, cosas.length * PEDAZOS]}
          frustumCulled={false}
          castShadow
          receiveShadow
        >
          <boxGeometry />
          <meshLambertMaterial />
        </instancedMesh>
      )}
    </Registrados.Provider>
  );
}
