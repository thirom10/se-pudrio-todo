/**
 * Bolsa de papas de feria: arpillera plástica plateada, borde tejido rosa y rojo, red amarilla
 * arriba y agujeros por donde asoman las papas. El origen es de donde se la agarra (los hilos
 * juntos en el puño) y la bolsa cuelga hacia abajo. Al romperse saltan las papas y la tela cae.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  DoubleSide,
  IcosahedronGeometry,
  Matrix4,
  Object3D,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from 'three';
import type { Group, InstancedMesh } from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { unaVez, unir } from '../geometria';
import type { PropsModelo } from './modelo';
import { azar, vuelo } from './pedazos';

const ALTO = 0.62;
const ANCHO = 0.25;
const FONDO = 0.185;
/** Del puño al borde de la bolsa. */
export const HILO = 0.17;
const VUELTA = 72;
const PISOS = 30;

/** Punto de la tela: `a` da la vuelta y `v` va de 0 (abajo) a 1 (borde). */
function tela(a: number, v: number, sobra = 0): [number, number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  // Sección de rectángulo redondeado.
  const forma = (x: number) => Math.sign(x) * Math.abs(x) ** 0.72;
  const panza = 0.93 + 0.13 * Math.sin(Math.PI * Math.min(1, Math.max(0, v) * 1.15)) - 0.05 * v * v;
  // Las puntas de abajo quedan estiradas, como en una bolsa cosida.
  const orejas = 1 + 0.2 * (1 - Math.max(0, v)) ** 7 * Math.abs(c) ** 6;
  const arrugas =
    0.012 * Math.sin(a * 7 + v * 5) * (0.4 + v) +
    0.009 * Math.sin(a * 13 - v * 9) +
    0.007 * Math.sin(v * 21 + a * 3);
  const r = panza * orejas + arrugas * 1.6;
  // Abajo de 0 la tela sigue por el fondo hasta juntarse en el medio.
  const fondo = v < 0 ? Math.max(0, 1 + v / 0.12) : 1;
  const base = (v < 0.05 ? 0.9 + (Math.max(0, v) / 0.05) * 0.1 : 1) * fondo;
  const borde = 0.014 * Math.sin(a * 5 + 1) * v ** 6 + 0.008 * Math.sin(a * 11) * v ** 6;
  return [
    forma(c) * (ANCHO * r * base + sobra),
    -HILO - ALTO * (1 - Math.max(v, 0)) - 0.02 * (1 - fondo) + borde,
    forma(s) * (FONDO * r * base + sobra),
  ];
}

function malla(
  desde: number,
  hasta: number,
  pisos: number,
  sobra: number,
  uv: [number, number],
): BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= pisos; j++)
    for (let i = 0; i <= VUELTA; i++) {
      const v = desde + ((hasta - desde) * j) / pisos;
      pos.push(...tela((i / VUELTA) * Math.PI * 2, v, sobra));
      uvs.push((i / VUELTA) * uv[0], (j / pisos) * uv[1]);
    }
  for (let j = 0; j < pisos; j++)
    for (let i = 0; i < VUELTA; i++) {
      const a = j * (VUELTA + 1) + i;
      const b = a + VUELTA + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let pintura: { plata: CanvasTexture; borde: CanvasTexture } | null = null;
function texturas() {
  if (pintura) return pintura;
  const r = azar(41);
  const lienzo = (w: number, h: number, dibujar: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) dibujar(g);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  // Trama de cintas plásticas cruzadas, con hilos más claros en diagonal.
  const plata = lienzo(256, 256, (g) => {
    g.fillStyle = '#a9adb6';
    g.fillRect(0, 0, 256, 256);
    const n = 32;
    const l = 256 / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const arriba = (x + y) % 4 < 2;
        const v = 158 + r() * 34 + (arriba ? 24 : -16);
        g.fillStyle = `rgb(${v},${v + 3},${v + 10})`;
        if (arriba) g.fillRect(x * l, y * l + 1, l, l - 2);
        else g.fillRect(x * l + 1, y * l, l - 2, l);
      }
  });
  // Borde: cuadritos rojos, rosas y blancos.
  const borde = lienzo(256, 32, (g) => {
    const tonos = ['#d8334f', '#f4eef0', '#e77f97', '#f4eef0', '#c92742', '#f2b7c3'];
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 32; x++) {
        g.fillStyle = tonos[Math.floor(r() * tonos.length)]!;
        g.fillRect(x * 8, y * 8, 8, 8);
      }
  });
  pintura = { plata, borde };
  return pintura;
}

/** Papa: despareja, con tierra y manchas (el color va en los vértices). */
function papa(semilla: number): BufferGeometry {
  return unaVez(`papa${semilla}`, () => {
    const suelta = new IcosahedronGeometry(1, 5);
    suelta.deleteAttribute('uv');
    suelta.deleteAttribute('normal');
    const g = mergeVertices(suelta);
    const r = azar(semilla + 3);
    const ondas = Array.from({ length: 7 }, () => ({
      n: new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
      f: 2 + r() * 5,
      fase: r() * 6,
    }));
    const pos = g.attributes.position!;
    const color = new Float32Array(pos.count * 3);
    const v = new Vector3();
    const c = new Color();
    const claro = new Color('#bf9c72');
    const oscuro = new Color('#775638');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      let bulto = 0;
      let tierra = 0;
      ondas.forEach((o, k) => {
        const s = Math.sin(v.dot(o.n) * o.f + o.fase);
        if (k < 4) bulto += s * 0.035;
        else tierra += s;
      });
      const mancha = Math.min(1, Math.max(0, tierra * 0.55 + 0.35 + (r() - 0.5) * 0.5));
      c.copy(claro)
        .lerp(oscuro, mancha)
        .toArray(color, i * 3);
      v.multiplyScalar(1 + bulto);
      pos.setXYZ(i, v.x * 0.084, v.y * 0.06, v.z * 0.064);
    }
    g.setAttribute('color', new BufferAttribute(color, 3));
    g.computeVertexNormals();
    return g;
  });
}

const VARIEDADES = 4;

/** Montoncito de papas que asoma por la boca de la bolsa. */
function asoman(): BufferGeometry {
  return unir('papas-asoman', () => {
    const r = azar(7);
    const lugares: [number, number][] = [
      [-0.15, 0.05],
      [-0.03, 0.09],
      [0.1, 0.07],
      [0.17, -0.02],
      [0.05, -0.02],
      [-0.08, -0.03],
      [-0.17, -0.06],
      [-0.02, -0.1],
      [0.12, -0.1],
    ];
    return lugares.map(([x, z], i) => ({
      g: papa(i % VARIEDADES),
      pos: [x, -HILO - 0.03 + (Math.abs(x) + Math.abs(z) < 0.14 ? 0.03 : 0), z] as const,
      rot: [r() * 6, r() * 6, r() * 6] as const,
    }));
  });
}

const hilo = (puntos: [number, number, number][], grosor = 0.0032, tramos = 14) => ({
  g: new TubeGeometry(
    new CatmullRomCurve3(puntos.map((p) => new Vector3(...p))),
    tramos,
    grosor,
    5,
  ) as BufferGeometry,
  pos: [0, 0, 0] as const,
});

/** Red amarilla cruzada sobre las papas, los hilos hasta el puño y una punta suelta. */
function red(): BufferGeometry {
  return unir('red-amarilla', () => {
    const enBorde = (a: number) => tela(a, 0.985, 0.004);
    const cruces = [0.35, 0.95, 1.6, 2.3, 2.9].flatMap((a) => {
      const p = enBorde(a);
      const q = enBorde(-a + 0.4);
      const medio: [number, number, number] = [(p[0] + q[0]) / 2, -HILO + 0.045, (p[2] + q[2]) / 2];
      const p2 = enBorde(a + 1.9);
      const q2 = enBorde(a - 1.9);
      const medio2: [number, number, number] = [
        (p2[0] + q2[0]) / 2,
        -HILO + 0.04,
        (p2[2] + q2[2]) / 2,
      ];
      return [hilo([p, medio, q]), hilo([p2, medio2, q2])];
    });
    const alPuno = [0.2, 1.1, 2.1, 3.0, 4.0, 5.2].map((a) => {
      const p = enBorde(a);
      return hilo([p, [p[0] * 0.45, -HILO * 0.42, p[2] * 0.45], [0, 0.01, 0]], 0.004);
    });
    const punta = enBorde(-0.35);
    const suelta = hilo(
      [
        punta,
        [punta[0] + 0.05, -HILO - 0.04, punta[2] + 0.02],
        [punta[0] + 0.075, -HILO - 0.15, punta[2] + 0.01],
        [punta[0] + 0.055, -HILO - 0.23, punta[2] + 0.03],
      ],
      0.0035,
    );
    return [...cruces, ...alPuno, suelta];
  });
}

/** Agujeros de la tela: aro oscuro y la papa que se ve adentro. */
const AGUJEROS: readonly (readonly [number, number])[] = [
  [1.05, 0.72],
  [2.05, 0.7],
  [1.0, 0.3],
  [2.1, 0.33],
  [0.05, 0.6],
  [3.2, 0.52],
  [4.2, 0.7],
  [5.3, 0.66],
  [4.3, 0.3],
  [5.2, 0.34],
];
function agujeros(radio: number, sobra: number): BufferGeometry {
  return unaVez(`agujeros${radio}`, () => {
    const piezas = AGUJEROS.map(([a, v]) => {
      const p = new Vector3(...tela(a, v, sobra));
      const alLado = new Vector3(...tela(a + 0.03, v, sobra)).sub(p);
      const arriba = new Vector3(...tela(a, v + 0.03, sobra)).sub(p);
      const normal = new Vector3().crossVectors(arriba, alLado).normalize();
      const giro = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), normal);
      return new CircleGeometry(radio, 14).applyMatrix4(
        new Matrix4().compose(p, giro, new Vector3(1, 1, 1)),
      );
    });
    return mergeGeometries(piezas) ?? new BufferGeometry();
  });
}

const PAPAS = 24;
const TIERRA = 40;

export function BolsaPapas({ roto, reloj, altura }: PropsModelo) {
  const { plata, borde } = texturas();
  const cuerpo = unaVez('bolsa-cuerpo', () => malla(-0.12, 1, PISOS, 0, [5, 3.4]));
  const ribete = unaVez('bolsa-ribete', () => malla(0.94, 1.005, 2, 0.006, [7, 1]));
  const bolsa = useRef<Group>(null);
  useFrame(() => {
    const b = bolsa.current;
    if (!b) return;
    if (!roto) {
      b.position.set(0, 0, 0);
      b.rotation.set(0, 0, 0);
      b.scale.set(1, 1, 1);
      return;
    }
    // Vacía, se desinfla y cae despacio a un costado.
    const t = reloj?.() ?? 0;
    const piso = -(altura?.() ?? 1.6);
    const k = Math.min(1, t / 26);
    const cae = Math.min(1, (t / 44) ** 2);
    b.scale.set(1.12 + 0.1 * k, 1 - 0.55 * k, 1 - 0.72 * k);
    b.rotation.set(-1.35 * cae, 0.5 * cae, 0.35 * k);
    b.position.set(0.28 * k, (piso + 0.07) * cae + HILO * 0.5, -0.2 * k);
  });
  return (
    <group>
      <group ref={bolsa}>
        <mesh geometry={cuerpo} castShadow>
          <meshLambertMaterial map={plata} side={DoubleSide} />
        </mesh>
        <mesh geometry={ribete}>
          <meshLambertMaterial map={borde} side={DoubleSide} />
        </mesh>
        <mesh geometry={agujeros(0.021, 0.0035)}>
          <meshLambertMaterial color="#1d120a" side={DoubleSide} />
        </mesh>
        <mesh geometry={agujeros(0.0145, 0.005)}>
          <meshLambertMaterial color="#8a6238" side={DoubleSide} />
        </mesh>
        <mesh geometry={red()} visible={!roto}>
          <meshLambertMaterial color="#ffd21f" emissive="#4a3a00" />
        </mesh>
        <mesh geometry={asoman()} visible={!roto} castShadow>
          <meshLambertMaterial vertexColors />
        </mesh>
      </group>
      {roto && <PapasSueltas reloj={reloj} altura={altura} />}
    </group>
  );
}

/** Las papas que saltan, pican y ruedan, y la tierra que largan. */
function PapasSueltas({ reloj, altura }: Pick<PropsModelo, 'reloj' | 'altura'>) {
  const grupos = useRef<(InstancedMesh | null)[]>([]);
  const tierra = useRef<InstancedMesh>(null);
  const guia = useMemo(() => new Object3D(), []);
  const { papas, polvo } = useMemo(() => {
    const r = azar(63);
    return {
      papas: Array.from({ length: PAPAS }, (_, i) => {
        const a = r() * Math.PI * 2;
        const v = 0.006 + r() * 0.022;
        return {
          vx: Math.cos(a) * v,
          vz: Math.sin(a) * v,
          vy: 0.012 + r() * 0.055,
          x0: (r() - 0.5) * 0.3,
          y0: -0.35 + r() * 0.3,
          z0: (r() - 0.5) * 0.24,
          giro: 0.06 + r() * 0.16,
          eje: r() * 6.28,
          tam: 0.85 + r() * 0.4,
          tipo: i % VARIEDADES,
        };
      }),
      polvo: Array.from({ length: TIERRA }, () => {
        const a = r() * 6.28;
        const v = 0.01 + r() * 0.035;
        return {
          vx: Math.cos(a) * v,
          vz: Math.sin(a) * v,
          vy: r() * 0.06,
          tam: 0.005 + r() * 0.01,
        };
      }),
    };
  }, []);

  useFrame(() => {
    const t = reloj?.() ?? 0;
    const piso = -(altura?.() ?? 1.6);
    const n = Array.from({ length: VARIEDADES }, () => 0);
    for (const p of papas) {
      const m = grupos.current[p.tipo];
      if (!m) continue;
      const v = vuelo(
        { y0: p.y0, piso: piso + 0.052 * p.tam, vy: p.vy, rebote: 0.42, rueda: 34 },
        t,
      );
      guia.position.set(p.x0 + p.vx * v.avance, v.y, p.z0 + p.vz * v.avance);
      guia.rotation.set(p.giro * v.avance, p.eje, 0);
      guia.scale.setScalar(p.tam);
      guia.updateMatrix();
      m.setMatrixAt(n[p.tipo]!++, guia.matrix);
    }
    for (const m of grupos.current) if (m) m.instanceMatrix.needsUpdate = true;
    const g = tierra.current;
    if (!g) return;
    polvo.forEach((d, i) => {
      const v = vuelo({ y0: -0.1, piso: piso + 0.006, vy: d.vy, rebote: 0.2, rueda: 4 }, t);
      guia.position.set(d.vx * v.avance, v.y, d.vz * v.avance);
      guia.rotation.set(i, i * 2, 0);
      guia.scale.setScalar(d.tam);
      guia.updateMatrix();
      g.setMatrixAt(i, guia.matrix);
    });
    g.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      {Array.from({ length: VARIEDADES }, (_, tipo) => (
        <instancedMesh
          key={tipo}
          ref={(m) => {
            grupos.current[tipo] = m;
          }}
          args={[papa(tipo), undefined, PAPAS / VARIEDADES]}
          frustumCulled={false}
          castShadow
        >
          <meshLambertMaterial vertexColors />
        </instancedMesh>
      ))}
      <instancedMesh ref={tierra} args={[undefined, undefined, TIERRA]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshLambertMaterial color="#5a3d24" />
      </instancedMesh>
    </>
  );
}
