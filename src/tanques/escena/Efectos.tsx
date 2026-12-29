/** Humo, chispas, pedazos, el fogonazo del cañón y el rayo del láser. */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  IcosahedronGeometry,
  MeshBasicMaterial,
  Object3D,
} from 'three';
import type { InstancedMesh, PointLight } from 'three';
import { unaVez } from '../../scenes/geometria';
import { colorDe, crearLector, useTanques } from '../estado';
import { VEL } from '../motor/constantes';
import type { Punto, Suceso } from '../motor/tipos';
import { ALTO_DE_TIRO } from './modeloTanque';

const CUANTAS = 460;
const MATERIAL = new MeshBasicMaterial();
const pieza = new Object3D();
const color = new Color();
const azar = (r: number) => (Math.random() - 0.5) * 2 * r;

interface Mota {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  cae: number;
  vida: number;
  dura: number;
  tam: number;
  /** Cuánto crece (humo) o se achica (chispas) en su vida. */
  crece: number;
}

export function Efectos() {
  const malla = useRef<InstancedMesh>(null);
  const luz = useRef<PointLight>(null);
  const motas = useRef<Mota[]>([]);
  const proxima = useRef(0);
  const resto = useRef(0);
  const leer = useMemo(() => crearLector(), []);

  useFrame((_, delta) => {
    const m = malla.current;
    const { partida: s, pausado } = useTanques.getState();
    if (!m || !s || pausado) return;
    const dt = Math.min(delta, 0.05);

    const tirar = (tono: string, o: Partial<Mota> & Pick<Mota, 'x' | 'y' | 'z'>) => {
      const i = proxima.current;
      proxima.current = (i + 1) % CUANTAS;
      motas.current[i] = {
        ...{ vx: 0, vy: 0, vz: 0, cae: 0, vida: 0, dura: 0.6, tam: 0.2, crece: 1 },
        ...o,
      };
      m.setColorAt(i, color.set(tono));
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    };
    const estallar = (p: { x: number; z: number }, tonos: readonly string[], n: number, f = 6) => {
      for (let i = 0; i < n; i++)
        tirar(tonos[i % tonos.length]!, {
          ...{ x: p.x + azar(0.5), y: 0.6 + azar(0.4), z: p.z + azar(0.5) },
          ...{ vx: azar(f), vy: 2 + Math.random() * f, vz: azar(f), cae: 15 },
          ...{ dura: 0.5 + Math.random() * 0.6, tam: 0.12 + Math.random() * 0.2, crece: -0.8 },
        });
      for (let i = 0; i < n / 3; i++)
        tirar(i % 2 ? '#57534e' : '#8b8680', {
          ...{ x: p.x + azar(0.7), y: 0.8 + azar(0.4), z: p.z + azar(0.7) },
          ...{ vx: azar(1.4), vy: 1.4 + Math.random() * 1.6, vz: azar(1.4) },
          ...{ dura: 0.9 + Math.random() * 0.6, tam: 0.24, crece: 1.5 },
        });
    };
    const alumbrar = (p: { x: number; z: number }, fuerza: number) => {
      if (!luz.current) return;
      luz.current.position.set(p.x, 1.6, p.z);
      luz.current.intensity = fuerza;
    };

    const atender = (x: Suceso) => {
      switch (x.tipo) {
        case 'tiro': {
          const chico = x.que === 'rafaga';
          for (let i = 0; i < (chico ? 2 : 7); i++)
            tirar(i % 2 ? '#ffd166' : '#fff2c4', {
              ...{ x: x.x, y: ALTO_DE_TIRO, z: x.z },
              ...{ vx: azar(2.5), vy: azar(1.5), vz: azar(2.5) },
              ...{ dura: 0.14, tam: chico ? 0.1 : 0.2, crece: 0.6 },
            });
          return;
        }
        case 'rebote':
          for (let i = 0; i < 5; i++)
            tirar('#ffe9a8', {
              ...{ x: x.x, y: ALTO_DE_TIRO, z: x.z },
              ...{ vx: azar(4), vy: azar(3), vz: azar(4), cae: 9 },
              ...{ dura: 0.25, tam: 0.06, crece: -0.8 },
            });
          return;
        case 'estalla':
          alumbrar(x, 60);
          return estallar(x, ['#ffd166', '#ff7b39', '#fff2c4'], 34, 8);
        case 'baja':
          alumbrar(x, 90);
          return estallar(x, [colorDe(x.a), '#ff7b39', '#33373f', '#ffd166'], 54, 8);
        case 'caja':
          return estallar(x, ['#c98d4f', '#e6c58f', '#8a5a2e'], 14, 4);
        case 'aparece':
          for (let i = 0; i < 10; i++)
            tirar('#fff2c4', {
              ...{ x: x.x + azar(0.8), y: 0.4 + Math.random(), z: x.z + azar(0.8) },
              ...{ vy: 1.4, dura: 0.7, tam: 0.09, crece: -0.8 },
            });
      }
    };
    leer(atender);
    if (luz.current) luz.current.intensity *= Math.exp(-dt * 9);

    // Lo que sale todo el tiempo, a un ritmo que no depende de los fps.
    resto.current += dt * 24;
    const veces = Math.floor(resto.current);
    resto.current -= veces;
    for (let k = 0; k < veces; k++) {
      for (const t of s.tanques) {
        if (!t.vive || Math.abs(t.vel) + Math.abs(t.giro) < 0.6 || (k + t.n) % 2) continue;
        const [dx, dz] = [Math.sin(t.rumbo), Math.cos(t.rumbo)];
        const lado = Math.random() < 0.5 ? 0.74 : -0.74;
        const atras = t.vel < 0 ? -1 : 1;
        tirar('#cfc6b4', {
          ...{ x: t.x - dx * atras + dz * lado, y: 0.1, z: t.z - dz * atras - dx * lado },
          ...{ vx: azar(0.6), vy: 0.5 + Math.random() * 0.5, vz: azar(0.6) },
          ...{ dura: 0.5, tam: 0.1 + (Math.abs(t.vel) / VEL) * 0.07, crece: 1.2 },
        });
      }
      for (const b of s.tiros)
        if (b.tipo === 'misil')
          tirar(k % 2 ? '#ffb057' : '#b9b4ac', {
            ...{ x: b.x - b.vx * 0.06, y: ALTO_DE_TIRO, z: b.z - b.vz * 0.06 },
            ...{ vx: azar(0.4), vy: 0.4, vz: azar(0.4), dura: 0.7, tam: 0.13, crece: 1.4 },
          });
    }

    let hay = 0;
    for (let i = 0; i < CUANTAS; i++) {
      const p = motas.current[i];
      if (p && p.vida < p.dura) {
        p.vida += dt;
        p.vy -= p.cae * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.04, p.y + p.vy * dt);
        p.z += p.vz * dt;
        const q = Math.min(1, p.vida / p.dura);
        // El humo crece y se desinfla al final; las chispas se achican.
        const fin = p.crece > 0 ? (1 + p.crece * q) * Math.min(1, (1 - q) * 3) : 1 + p.crece * q;
        pieza.position.set(p.x, p.y, p.z);
        pieza.rotation.set(i + p.vida * 3, i * 2, 0);
        pieza.scale.setScalar(Math.max(0, p.tam * fin));
        hay = i + 1;
      } else pieza.scale.setScalar(0);
      pieza.updateMatrix();
      m.setMatrixAt(i, pieza.matrix);
    }
    m.count = Math.max(hay, 1);
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh
        ref={malla}
        args={[unaVez('kart-mota', () => new IcosahedronGeometry(1, 0)), MATERIAL, CUANTAS]}
        frustumCulled={false}
      />
      <pointLight ref={luz} color="#ffb057" intensity={0} distance={14} decay={1.4} />
      <Rayos />
    </>
  );
}

/** Tramos de rayo que se ven a la vez, y cuánto duran (s). */
const TRAMOS = 40;
const DURA = 0.5;

/** El láser: un cilindro por tramo, que se afina hasta desaparecer. */
function Rayos() {
  const malla = useRef<InstancedMesh>(null);
  const leer = useMemo(() => crearLector(), []);
  const rayos = useRef<{ puntos: readonly Punto[]; tono: string; queda: number }[]>([]);
  useFrame((_, delta) => {
    const m = malla.current;
    if (!m) return;
    leer((x) => {
      if (x.tipo === 'laser')
        rayos.current.push({ puntos: x.puntos, tono: colorDe(x.de), queda: DURA });
    });
    let n = 0;
    for (const r of rayos.current) {
      r.queda -= Math.min(delta, 0.1);
      const gordo = 0.13 * Math.max(0, r.queda / DURA);
      for (let i = 1; i < r.puntos.length && n < TRAMOS; i++) {
        const [[ax, az], [bx, bz]] = [r.puntos[i - 1]!, r.puntos[i]!];
        const largo = Math.hypot(bx - ax, bz - az);
        pieza.position.set((ax + bx) / 2, ALTO_DE_TIRO, (az + bz) / 2);
        pieza.rotation.set(0, Math.atan2(bx - ax, bz - az), 0);
        pieza.scale.set(gordo, gordo, largo);
        pieza.updateMatrix();
        m.setMatrixAt(n, pieza.matrix);
        m.setColorAt(n++, color.set(r.tono).lerp(BLANCO, 0.45));
      }
    }
    rayos.current = rayos.current.filter((r) => r.queda > 0);
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={malla}
      args={[tubo(), RAYO, TRAMOS]}
      frustumCulled={false}
      renderOrder={3}
    />
  );
}
const BLANCO = new Color('#ffffff');
const RAYO = new MeshBasicMaterial({
  ...{ transparent: true, opacity: 0.9, depthWrite: false },
  blending: AdditiveBlending,
});
/** De largo 1 sobre z. */
const tubo = () =>
  unaVez('tanques-tubo', () => new CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2));
