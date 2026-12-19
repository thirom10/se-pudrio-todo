/**
 * Luchador de bloques provisorio (el del prototipo), armado con los `colores` de la ficha.
 * Cada frame lee de `leer()` dónde está, para dónde mira y qué pose poner, y acerca las
 * articulaciones a esa pose. En modo rayos X se vuelve transparente y muestra los huesos.
 */
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import type { Group, Mesh } from 'three';
import type { Ficha, HuesoGuion } from '../characters/ficha';
import { cuerpoDe } from './cuerpo';
import { apoyo, CADERA_Y, INCLINACION_ACOSTADO } from './pies';
import type { Esqueleto } from './pies';
import { ARTICULACIONES } from './poses';
import type { Articulacion, Pose } from './poses';

export interface Lectura {
  x: number;
  y: number;
  z?: number;
  /** 1 mira a +X, -1 a -X, 0 mira a cámara. */
  facing: number;
  pose: Pose;
  /** Velocidad de interpolación de la pose (más alta en ataques). */
  rapidez?: number;
  rayos?: boolean;
  /** En rayos X, el hueso golpeado que se pone rojo. */
  hueso?: HuesoGuion | null;
  visible?: boolean;
}

interface Props {
  ficha: Ficha;
  /** Distingue dos luchadores con la misma ficha (p1, p2, final...). */
  clave?: string;
  leer: (t: number) => Lectura;
  /** Lo que tiene en la mano derecha (utilería de los guiones). */
  enMano?: ReactNode;
}

const RAYOS = new Color('#7fe3ff');
const HUESO = new MeshBasicMaterial({ color: '#f2f6ff' });
const HUESO_ROJO = new MeshBasicMaterial({ color: '#ff2a2a' });

function crearMateriales(ficha: Ficha) {
  const m = (color: string) => new MeshStandardMaterial({ color, roughness: 0.78 });
  return {
    piel: m(ficha.colores.piel),
    ropa: m(ficha.colores.primario),
    pantalon: m(ficha.colores.secundario),
    pelo: m(ficha.colores.pelo ?? '#1a120e'),
    zapato: m('#161616'),
    oscuro: m('#120c0c'),
    blanco: m('#f2efe8'),
    boca: m('#5a2222'),
    oro: new MeshStandardMaterial({ color: '#d4a017', metalness: 0.8, roughness: 0.3 }),
  };
}
type Lista = ReturnType<typeof crearMateriales>;

interface Materiales {
  lista: Lista;
  originales: (readonly [MeshStandardMaterial, Color])[];
}

/**
 * Materiales por luchador en pantalla (`clave` separa a p1 de p2 en un espejo). Viven fuera de
 * React porque el modo rayos X los modifica en cada frame.
 */
const cache = new Map<string, Materiales>();
function materialesDe(ficha: Ficha, clave: string): Materiales {
  const id = `${clave}:${ficha.id}`;
  const previo = cache.get(id);
  if (previo) return previo;
  const lista = crearMateriales(ficha);
  const nuevo = {
    lista,
    originales: Object.values(lista).map((mat) => [mat, mat.color.clone()] as const),
  };
  cache.set(id, nuevo);
  return nuevo;
}

/** Pasa los materiales a modo rayos X (celeste transparente) o los devuelve a su color. */
function aplicarRayos(materiales: Materiales, rayos: boolean): void {
  for (const [mat, color] of materiales.originales) {
    mat.color.copy(rayos ? RAYOS : color);
    mat.transparent = rayos;
    mat.opacity = rayos ? 0.22 : 1;
    mat.depthWrite = !rayos;
  }
}

export function LuchadorBloques({ ficha, leer, clave = 'x', enMano }: Props) {
  const c = cuerpoDe(ficha);
  const materiales = materialesDe(ficha, clave);
  const mats = materiales.lista;
  const hueso = HUESO;

  const raiz = useRef<Group>(null);
  const cuerpo = useRef<Group>(null);
  const cadera = useRef<Group>(null);
  const boca = useRef<Mesh>(null);
  const huesos = useRef<Group>(null);
  const j = useRef<Partial<Record<Articulacion, Group | undefined>>>({});
  const rayosAntes = useRef(false);
  const huesoAntes = useRef<HuesoGuion | null>(null);
  const primerFrame = useRef(true);
  const esqueleto = useRef<Esqueleto>({ rot: {}, hy: 0, inclinacion: 0 });
  const craneo = useRef<Mesh>(null);
  const costillas = useRef<Group>(null);
  const limbs = useRef<Group[]>([]);
  /** Hueso largo de un brazo o una pierna (sólo se ve en rayos X). */
  const largo = (y: number, alto: number) => (
    <group
      ref={(g) => {
        if (g && !limbs.current.includes(g)) limbs.current.push(g);
      }}
      visible={false}
    >
      <mesh material={hueso} position-y={y}>
        <boxGeometry args={[0.03, alto, 0.03]} />
      </mesh>
    </group>
  );

  // Los materiales se comparten por `clave`: si se desmonta en rayos X, que no quede translúcido.
  useEffect(
    () => () => {
      if (rayosAntes.current) aplicarRayos(materiales, false);
    },
    [materiales],
  );

  useFrame((estado, dt) => {
    const t = estado.clock.elapsedTime;
    const l = leer(t);
    if (!raiz.current || !cuerpo.current || !cadera.current) return;
    if (!j.current.torso) {
      for (const nombre of ARTICULACIONES) {
        j.current[nombre] = raiz.current.getObjectByName(nombre) as Group | undefined;
      }
    }
    raiz.current.visible = l.visible !== false;
    raiz.current.position.set(l.x, l.y, l.z ?? 0);
    // S2: al cambiar de lado gira rápido (pasando de frente a cámara), sin vuelta larga.
    const giro = (l.facing * Math.PI) / 2;
    const kg = primerFrame.current ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 22);
    raiz.current.rotation.y += (giro - raiz.current.rotation.y) * kg;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * (l.rapidez ?? 14));
    for (const nombre of ARTICULACIONES) {
      const g = j.current[nombre];
      if (!g) continue;
      const r = l.pose[nombre] ?? [0];
      g.rotation.x += (r[0] - g.rotation.x) * k;
      g.rotation.y += ((r[1] ?? 0) - g.rotation.y) * k;
      g.rotation.z += ((r[2] ?? 0) - g.rotation.z) * k;
    }
    cadera.current.position.y += (CADERA_Y + (l.pose.hy ?? 0) - cadera.current.position.y) * k;
    const kk = 1 - Math.exp(-Math.min(dt, 0.1) * 6);
    cuerpo.current.rotation.x +=
      ((l.pose.lie ? INCLINACION_ACOSTADO : 0) - cuerpo.current.rotation.x) * kk;
    // S1: apoya el punto más bajo del cuerpo justo en el piso, con la pose real de este frame.
    const e = esqueleto.current;
    for (const nombre of ARTICULACIONES) {
      const g = j.current[nombre];
      if (g) e.rot[nombre] = [g.rotation.x, g.rotation.y, g.rotation.z];
    }
    e.hy = cadera.current.position.y - CADERA_Y;
    e.inclinacion = cuerpo.current.rotation.x;
    const alto = apoyo(e, c, l.pose.suelto);
    cuerpo.current.position.y = l.pose.suelto
      ? cuerpo.current.position.y + (alto - cuerpo.current.position.y) * k
      : alto;
    primerFrame.current = false;
    if (boca.current) boca.current.scale.y = l.pose.open ? 4 : 1;

    const rayos = !!l.rayos;
    if (rayos !== rayosAntes.current) {
      rayosAntes.current = rayos;
      aplicarRayos(materiales, rayos);
      if (huesos.current) huesos.current.visible = rayos;
      if (craneo.current) craneo.current.visible = rayos;
      for (const g of limbs.current) g.visible = rayos;
    }
    const rojo = rayos ? (l.hueso ?? null) : null;
    if (rojo !== huesoAntes.current) {
      huesoAntes.current = rojo;
      if (craneo.current) craneo.current.material = rojo === 'craneo' ? HUESO_ROJO : hueso;
      costillas.current?.children.forEach((m) => {
        (m as Mesh).material = rojo === 'costillas' ? HUESO_ROJO : hueso;
      });
    }
  });

  const hw = 0.25;
  const hh = 0.3;
  const hd = 0.27;
  const ez = hd / 2 + 0.002;
  const lados = [1, -1] as const;

  return (
    <group ref={raiz}>
      <group ref={cuerpo}>
        <group ref={cadera} position-y={CADERA_Y}>
          <mesh material={mats.pantalon} castShadow>
            <boxGeometry args={[c.w * 0.92, 0.2, c.d]} />
          </mesh>
          <group name="torso" position-y={0.08}>
            <mesh material={mats.ropa} position-y={0.28} castShadow>
              <boxGeometry args={[c.w, 0.5, c.d]} />
            </mesh>
            {c.panza && (
              <mesh material={mats.ropa} position={[0, 0.16, c.d * 0.22]} scale={[1.2, 0.95, 0.8]}>
                <sphereGeometry args={[0.21, 14, 10]} />
              </mesh>
            )}
            {c.capucha && (
              <mesh material={mats.ropa} position={[0, 0.5, -c.d * 0.5]}>
                <boxGeometry args={[c.w * 0.8, 0.13, 0.13]} />
              </mesh>
            )}
            <mesh material={mats.piel} position-y={0.56}>
              <cylinderGeometry args={[0.055 * c.cuello, 0.065 * c.cuello, 0.12, 12]} />
            </mesh>
            <group name="head" position-y={0.6}>
              <mesh material={mats.piel} position-y={hh / 2} castShadow>
                <boxGeometry args={[hw, hh, hd]} />
              </mesh>
              {lados.map((s) => (
                <group key={s}>
                  <mesh material={mats.blanco} position={[s * 0.058, 0.165, ez]}>
                    <boxGeometry args={[0.05, 0.026, 0.01]} />
                  </mesh>
                  <mesh material={mats.oscuro} position={[s * 0.055, 0.165, ez + 0.002]}>
                    <boxGeometry args={[0.022, 0.024, 0.012]} />
                  </mesh>
                  <mesh material={mats.pelo} position={[s * 0.058, 0.2, ez + 0.004]}>
                    <boxGeometry args={[0.075, 0.02, 0.016]} />
                  </mesh>
                  {c.aros && (
                    <mesh
                      material={mats.oro}
                      position={[s * (hw / 2 + 0.03), 0.07, 0.01]}
                      rotation-y={Math.PI / 2}
                    >
                      <torusGeometry args={[0.035, 0.006, 6, 18]} />
                    </mesh>
                  )}
                </group>
              ))}
              <mesh material={mats.piel} position={[0, 0.125, ez + 0.016]}>
                <boxGeometry args={[0.045, 0.08, 0.045]} />
              </mesh>
              <mesh ref={boca} material={mats.boca} position={[0, 0.07, ez + 0.006]}>
                <boxGeometry args={[0.075, 0.014, 0.01]} />
              </mesh>
              {c.barba && (
                <mesh material={mats.pelo} position={[0, 0.025, hd / 2 - 0.008]}>
                  <boxGeometry args={[hw + 0.012, 0.075, 0.04]} />
                </mesh>
              )}
              <Pelo c={c.peinado} mat={mats.pelo} hw={hw} hh={hh} hd={hd} />
              <mesh ref={craneo} material={hueso} position-y={hh / 2} visible={false}>
                <boxGeometry args={[hw * 0.7, hh * 0.75, hd * 0.7]} />
              </mesh>
            </group>
            {lados.map((s) => (
              <group
                key={s}
                name={s > 0 ? 'lS' : 'rS'}
                position={[s * (c.w / 2 + c.brazo * 0.9), 0.47, 0]}
              >
                <mesh material={mats.ropa}>
                  <sphereGeometry args={[c.brazo * 1.2, 12, 8]} />
                </mesh>
                <mesh material={mats.ropa} position-y={-0.15} castShadow>
                  <cylinderGeometry args={[c.brazo * 1.1, c.brazo, 0.3, 10]} />
                </mesh>
                {largo(-0.15, 0.28)}
                <group name={s > 0 ? 'lE' : 'rE'} position-y={-0.3}>
                  {largo(-0.13, 0.24)}
                  <mesh material={mats.ropa} position-y={-0.13} castShadow>
                    <cylinderGeometry args={[c.brazo, c.brazo * 0.78, 0.26, 10]} />
                  </mesh>
                  <mesh material={mats.piel} position-y={-0.29}>
                    <sphereGeometry args={[c.brazo * 1.05, 12, 8]} />
                  </mesh>
                  {s < 0 && enMano && <group position-y={-0.33}>{enMano}</group>}
                </group>
              </group>
            ))}
          </group>
          {lados.map((s) => (
            <group key={s} name={s > 0 ? 'lH' : 'rH'} position={[s * c.w * 0.24, -0.04, 0]}>
              {largo(-0.22, 0.42)}
              <mesh material={mats.pantalon} position-y={-0.22} castShadow>
                <cylinderGeometry args={[c.pierna, c.pierna * 0.85, 0.45, 10]} />
              </mesh>
              <group name={s > 0 ? 'lK' : 'rK'} position-y={-0.45}>
                {largo(-0.22, 0.42)}
                <mesh material={mats.pantalon} position-y={-0.22} castShadow>
                  <cylinderGeometry args={[c.pierna * 0.85, c.pierna * 0.7, 0.44, 10]} />
                </mesh>
                <mesh material={mats.zapato} position={[0, -0.455, 0.05]} castShadow>
                  <boxGeometry args={[0.11, 0.075, 0.25]} />
                </mesh>
              </group>
            </group>
          ))}
          <group ref={huesos} visible={false}>
            <mesh material={hueso} position-y={0.35}>
              <boxGeometry args={[0.035, 0.55, 0.035]} />
            </mesh>
            <group ref={costillas}>
              {[0, 1, 2, 3].map((i) => (
                <mesh key={i} material={hueso} position-y={0.32 + i * 0.06}>
                  <boxGeometry args={[c.w * 0.72, 0.02, c.d * 0.66]} />
                </mesh>
              ))}
            </group>
            <mesh material={hueso}>
              <boxGeometry args={[c.w * 0.7, 0.08, c.d * 0.5]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

function Pelo({
  c,
  mat,
  hw,
  hh,
  hd,
}: {
  c: 'rodete' | 'largo' | 'corto';
  mat: MeshStandardMaterial;
  hw: number;
  hh: number;
  hd: number;
}) {
  if (c === 'rodete') {
    return (
      <>
        <mesh material={mat} position-y={hh + 0.01}>
          <boxGeometry args={[hw + 0.024, 0.06, hd + 0.024]} />
        </mesh>
        <mesh material={mat} position={[0, 0.22, -hd / 2 - 0.008]}>
          <boxGeometry args={[hw + 0.024, 0.2, 0.04]} />
        </mesh>
        <mesh material={mat} position={[0, 0.26, -hd / 2 - 0.07]}>
          <sphereGeometry args={[0.07, 12, 8]} />
        </mesh>
      </>
    );
  }
  if (c === 'largo') {
    return (
      <>
        <mesh material={mat} position-y={hh + 0.012}>
          <boxGeometry args={[hw + 0.03, 0.07, hd + 0.03]} />
        </mesh>
        <mesh material={mat} position={[0, 0.1, -hd / 2 - 0.012]}>
          <boxGeometry args={[hw + 0.05, 0.46, 0.05]} />
        </mesh>
        {[1, -1].map((s) => (
          <mesh key={s} material={mat} position={[s * (hw / 2 + 0.012), 0.13, -0.05]}>
            <boxGeometry args={[0.03, 0.36, hd * 0.7]} />
          </mesh>
        ))}
      </>
    );
  }
  return (
    <>
      <mesh material={mat} position-y={hh - 0.004}>
        <boxGeometry args={[hw + 0.012, 0.04, hd + 0.012]} />
      </mesh>
      <mesh material={mat} position={[0, 0.23, -hd / 2 - 0.004]}>
        <boxGeometry args={[hw + 0.012, 0.15, 0.01]} />
      </mesh>
    </>
  );
}
