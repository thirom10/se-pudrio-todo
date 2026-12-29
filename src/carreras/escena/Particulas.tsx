/**
 * Humo, chispas y pedacitos: bochas facetadas en un solo dibujo. Las salpica lo que hace cada kart
 * (derrapar, ir por la banquina, el turbo) y los sucesos de la carrera.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, IcosahedronGeometry, MeshBasicMaterial, Object3D } from 'three';
import type { InstancedMesh } from 'three';
import { unaVez } from '../../scenes/geometria';
import { useCarreras } from '../estado';
import { TICKS_REBUFO, ZONA_ROJA } from '../motor/constantes';
import type { Kart, Suceso } from '../motor/tipos';

const CUANTAS = 420;
const MATERIAL = new MeshBasicMaterial();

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

const pieza = new Object3D();
const color = new Color();
const azar = (r: number) => (Math.random() - 0.5) * 2 * r;

export function Particulas({ polvo }: { polvo: string }) {
  const malla = useRef<InstancedMesh>(null);
  const motas = useRef<Mota[]>([]);
  const proxima = useRef(0);
  const visto = useRef(0);
  const resto = useRef(0);

  useFrame((_, delta) => {
    const m = malla.current;
    const { carrera, sucesos, pausado } = useCarreras.getState();
    if (!m || !carrera) return;
    if (pausado) return;
    const dt = Math.min(delta, 0.05);

    const tirar = (tono: string, o: Partial<Mota> & Pick<Mota, 'x' | 'y' | 'z'>) => {
      const i = proxima.current;
      proxima.current = (i + 1) % CUANTAS;
      motas.current[i] = {
        vx: 0,
        vy: 0,
        vz: 0,
        cae: 0,
        vida: 0,
        dura: 0.6,
        tam: 0.2,
        crece: 1,
        ...o,
      };
      m.setColorAt(i, color.set(tono));
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    };
    const estallar = (
      k: { x: number; y: number; z: number },
      tonos: readonly string[],
      n: number,
      fuerza = 5,
    ) => {
      for (let i = 0; i < n; i++)
        tirar(tonos[i % tonos.length]!, {
          x: k.x + azar(0.5),
          y: k.y + 0.6 + azar(0.4),
          z: k.z + azar(0.5),
          vx: azar(fuerza),
          vy: 2 + Math.random() * fuerza * 0.8,
          vz: azar(fuerza),
          cae: 13,
          dura: 0.45 + Math.random() * 0.4,
          tam: 0.1 + Math.random() * 0.13,
          crece: -0.9,
        });
    };

    // Lo que sale todo el tiempo, a un ritmo que no depende de los fps.
    resto.current += dt * 45;
    const veces = Math.floor(resto.current);
    resto.current -= veces;
    for (let v = 0; v < veces; v++)
      for (const k of carrera.karts) {
        if (k.fuera !== null) continue;
        const [sx, cx] = [Math.sin(k.rumbo + k.desvio), Math.cos(k.rumbo + k.desvio)];
        const atras = (lado: number, alto: number, lejos: number) => ({
          x: k.x - sx * lejos + cx * lado,
          y: k.y + alto,
          z: k.z - cx * lejos - sx * lado,
        });
        if (k.derrape && k.enPiso) {
          const lado = Math.random() < 0.5 ? 0.65 : -0.65;
          tirar(tonoDeDerrape(k), {
            ...atras(lado, 0.15, 0.8),
            vx: azar(0.8),
            vy: 0.7 + Math.random() * 0.8,
            vz: azar(0.8),
            dura: 0.4,
            tam: 0.12,
            crece: 1.3,
          });
          if (k.carga >= ZONA_ROJA)
            tirar('#ffd166', {
              ...atras(lado, 0.12, 0.85),
              vx: azar(3) - sx * 2,
              vy: 1.5 + Math.random() * 2.5,
              vz: azar(3) - cx * 2,
              cae: 12,
              dura: 0.35,
              tam: 0.075,
              crece: -0.8,
            });
        }
        // Cortando el viento: rayitas que le pasan por los costados.
        if (k.rebufo > 12 && v % 2 === 0)
          tirar('#dff4ff', {
            ...atras((v % 4 ? 1 : -1) * (0.8 + Math.random() * 0.3), 0.4 + Math.random(), -1.6),
            vx: -sx * 9,
            vz: -cx * 9,
            dura: 0.28,
            tam: 0.05 + 0.06 * Math.min(1, k.rebufo / TICKS_REBUFO),
            crece: -0.6,
          });
        if (k.afuera && k.enPiso && k.vel > 6 && v % 2 === 0)
          tirar(polvo, {
            ...atras(azar(0.7), 0.1, 0.9),
            vx: azar(1),
            vy: 1 + Math.random() * 1.6,
            vz: azar(1),
            cae: 3,
            dura: 0.55,
            tam: 0.16,
            crece: 1,
          });
        if (k.lag > 0 && v % 3 === 0)
          tirar(Math.random() < 0.5 ? '#6cc7f5' : '#f4f1e8', {
            ...atras(azar(0.8), 0.6 + Math.random(), azar(0.8)),
            vy: 1.2,
            dura: 0.4,
            tam: 0.1,
            crece: -0.5,
          });
        if (k.calado > 0)
          tirar('#2b2b2e', { ...atras(0, 0.5, 1.1), vy: 1.5, dura: 0.8, tam: 0.2, crece: 2 });
      }

    for (const { id, s } of sucesos) {
      if (id <= visto.current) continue;
      visto.current = id;
      if (s.tipo === 'frenado') estallar(s, ['#ffd166', '#e0a92e', '#c5231d'], 20, 6);
      const k = 'kart' in s ? carrera.karts[s.kart] : undefined;
      if (k) suceso(s, k, estallar, tirar);
    }

    let hay = 0;
    for (let i = 0; i < CUANTAS; i++) {
      const p = motas.current[i];
      if (p && p.vida < p.dura) {
        p.vida += dt;
        p.vy -= p.cae * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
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
    <instancedMesh
      ref={malla}
      args={[unaVez('kart-mota', () => new IcosahedronGeometry(1, 0)), MATERIAL, CUANTAS]}
      frustumCulled={false}
    />
  );
}

/** El humo va cambiando con la barra: blanco, naranja y rojo; negro si se ahogó. */
function tonoDeDerrape(k: Kart): string {
  if (k.ahogado) return '#2b2b2e';
  if (k.carga < ZONA_ROJA * 0.6) return '#e9e6df';
  return k.carga < ZONA_ROJA ? '#ffb057' : '#ff4d3a';
}

function suceso(
  s: Suceso,
  k: Kart,
  estallar: (
    k: { x: number; y: number; z: number },
    tonos: readonly string[],
    n: number,
    f?: number,
  ) => void,
  tirar: (tono: string, o: { x: number; y: number; z: number } & Partial<Mota>) => void,
): void {
  switch (s.tipo) {
    case 'caja':
      estallar(s, ['#c98d4f', '#e6c58f', '#c5231d'], 14, 4.5);
      break;
    case 'golpe':
      estallar(
        k,
        s.con === 'charco' ? ['#e0a92e', '#fff3cf'] : ['#ffd166', '#ff7b39', '#c5231d'],
        22,
        6,
      );
      break;
    case 'eliminado':
      estallar(k, ['#ffd166', '#ff7b39', '#2b2b2e', '#e9e6df'], 40, 8);
      break;
    case 'turbo':
      if (s.de === 'truco') estallar(k, ['#d06bff', '#5cc8ff', '#fff2a8'], 14, 5);
      break;
    case 'escudo':
      estallar(k, ['#ff8a3c', '#ffd166'], 18, 6);
      break;
    case 'pared':
    case 'choque':
      estallar(k, ['#ffd166', '#f4f1e8'], 5, 3.5);
      break;
    case 'aterriza':
      if (s.aire > 24)
        for (let i = 0; i < 8; i++)
          tirar('#d9d6d0', {
            x: k.x + azar(0.8),
            y: k.y + 0.1,
            z: k.z + azar(0.8),
            vx: azar(2.5),
            vy: 0.6,
            vz: azar(2.5),
            dura: 0.45,
            tam: 0.17,
            crece: 1.3,
          });
      break;
    case 'ahogado':
      for (let i = 0; i < 6; i++)
        tirar('#2b2b2e', {
          x: k.x + azar(0.4),
          y: k.y + 0.6,
          z: k.z + azar(0.4),
          vy: 1.6,
          dura: 0.8,
          tam: 0.22,
          crece: 1.8,
        });
      break;
    default:
      break;
  }
}
