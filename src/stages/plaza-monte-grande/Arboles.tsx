/** Los árboles de la plaza: plátanos de tronco manchado, el tilo, los cedros y el ciprés. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { unaVez, unir } from '../../scenes/geometria';
import type { Pieza } from '../../scenes/geometria';
import { azar } from '../../scenes/guion/pedazos';
import type { V3 } from '../../scenes/encuadres';

/** Tronco o rama entre dos puntos. */
function rama(a: Vector3, b: Vector3, r0: number, r1: number, lados = 7): Pieza {
  const largo = a.distanceTo(b);
  const d = b.clone().sub(a).normalize();
  // Giro que lleva +y a la dirección de la rama, como dos rotaciones simples.
  const rx = Math.acos(Math.max(-1, Math.min(1, d.y)));
  const g = new CylinderGeometry(r1, r0, largo, lados);
  g.rotateX(rx).rotateY(Math.atan2(d.x, d.z));
  return { g, pos: a.clone().add(b).multiplyScalar(0.5).toArray() };
}

/** Follaje facetado: una bocha con las caras planas. */
function bocha(radio: number, achata: number, detalle: 0 | 1): BufferGeometry {
  const g = new IcosahedronGeometry(radio, detalle);
  g.scale(1, achata, 1);
  g.computeVertexNormals();
  return g;
}

/** Ramas del plátano: dirección, y a qué altura sale del tronco. */
const RAMAS_PLATANO = [
  [0.95, 3.3, 0.25, 2],
  [-0.85, 3.5, 0.5, 1.9],
  [0.35, 3.9, -0.8, 2.15],
  [-0.5, 3.6, -0.55, 1.75],
  [0.1, 4.3, 0.55, 2.2],
] as const;

function platano(que: 'corteza' | 'manchas' | 'oscuras' | 'hojas' | 'hojas2'): BufferGeometry {
  return unir(`platano-${que}`, () => {
    const r = azar({ corteza: 3, manchas: 5, oscuras: 8, hojas: 11, hojas2: 14 }[que]);
    if (que === 'manchas' || que === 'oscuras')
      // Corteza que se descascara: escamas finitas pegadas al tronco.
      return Array.from({ length: 30 }, () => {
        // Apoyadas en las caras planas del tronco, que tiene diez y se afina.
        const a = ((Math.floor(r() * 10) + 0.5) * Math.PI) / 5;
        const y = 0.15 + r() * 1.95;
        const radio = (0.38 - y * 0.039) * Math.cos(Math.PI / 10);
        return {
          g: new BoxGeometry(0.07 + r() * 0.12, 0.12 + r() * 0.3, 0.02),
          pos: [Math.sin(a) * radio, y, Math.cos(a) * radio] as const,
          rot: [0, a, 0] as const,
        };
      });
    const puntas: Vector3[] = [];
    const piezas: Pieza[] = [
      rama(new Vector3(0, 0, 0), new Vector3(0, 2.3, 0), 0.38, 0.29, 10),
      { g: new IcosahedronGeometry(0.4, 1), pos: [0, 2.3, 0] },
    ];
    for (const [x, y, z, sale] of RAMAS_PLATANO) {
      const base = new Vector3(0, sale, 0);
      const codo = new Vector3(x, y, z);
      const punta = new Vector3(x * 2.1, y + 1.7, z * 2.1);
      piezas.push(rama(base, codo, 0.2, 0.14), rama(codo, punta, 0.14, 0.055));
      puntas.push(punta);
      for (const l of [-1, 1]) {
        const p = new Vector3(
          x * 1.7 + l * 0.75 * z + l * 0.3,
          y + 1.5 + l * 0.2,
          z * 1.7 - l * 0.75 * x,
        );
        piezas.push(rama(codo.clone().lerp(punta, 0.35), p, 0.08, 0.03, 5));
        puntas.push(p);
      }
    }
    if (que === 'corteza') return piezas;
    // Pocas hojas, en manojos: es principio de primavera.
    return puntas.flatMap((p) =>
      Array.from({ length: que === 'hojas' ? 3 : 2 }, () => ({
        g: bocha(0.16 + r() * 0.22, 0.6, 0),
        pos: [p.x + (r() - 0.5) * 1.3, p.y + (r() - 0.5) * 0.9, p.z + (r() - 0.5) * 1.3] as const,
      })),
    );
  });
}

export function Platano({
  pos,
  escala = 1,
  giro = 0,
}: {
  pos: V3;
  escala?: number;
  giro?: number;
}) {
  return (
    <group position={pos} scale={escala} rotation-y={giro}>
      {(
        [
          ['corteza', '#c6bda6'],
          ['manchas', '#e6e1d2'],
          ['oscuras', '#8b8068'],
          ['hojas', '#a9ab4e'],
          ['hojas2', '#c2b85a'],
        ] as const
      ).map(([que, color]) => (
        <mesh key={que} geometry={platano(que)} castShadow>
          <meshLambertMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

function copa(clave: string, semilla: number, cuantas: number, medidas: V3): BufferGeometry {
  return unir(clave, () => {
    const r = azar(semilla);
    return Array.from({ length: cuantas }, (_, i) => {
      const a = i * 2.4;
      const k = Math.sqrt((i + 0.5) / cuantas);
      return {
        g: bocha(0.62 + r() * 0.42, 0.74, 1),
        pos: [
          Math.cos(a) * k * medidas[0],
          medidas[1] * (1 - k * k * 0.75) + r() * 0.5,
          Math.sin(a) * k * medidas[2],
        ] as const,
      };
    });
  });
}

/** El árbol grande de la izquierda, verde amarillento. */
export function Tilo({ pos, escala = 1, giro = 0 }: { pos: V3; escala?: number; giro?: number }) {
  const tronco = unir('tilo-tronco', () => [
    rama(new Vector3(0, 0, 0), new Vector3(0.1, 1.7, 0), 0.32, 0.24, 9),
    rama(new Vector3(0.1, 1.6, 0), new Vector3(1.2, 3.2, 0.3), 0.18, 0.09),
    rama(new Vector3(0.1, 1.6, 0), new Vector3(-1.1, 3.1, -0.2), 0.18, 0.09),
    rama(new Vector3(0.1, 1.6, 0), new Vector3(0.1, 3.4, -0.6), 0.16, 0.08),
  ]);
  return (
    <group position={pos} scale={escala} rotation-y={giro}>
      <mesh geometry={tronco} castShadow>
        <meshLambertMaterial color="#4e3f31" />
      </mesh>
      <mesh geometry={copa('tilo-a', 4, 13, [2.1, 2, 1.7])} position-y={2.5} castShadow>
        <meshLambertMaterial color="#a3a63f" />
      </mesh>
      <mesh
        geometry={copa('tilo-b', 9, 9, [1.8, 2.2, 1.9])}
        position-y={2.7}
        rotation-y={1.1}
        castShadow
      >
        <meshLambertMaterial color="#7f9438" />
      </mesh>
    </group>
  );
}

/** Cedro: bandejas oscuras una arriba de la otra. */
export function Cedro({ pos, escala = 1, giro = 0 }: { pos: V3; escala?: number; giro?: number }) {
  const ramas = unir('cedro', () => {
    const r = azar(33);
    return Array.from({ length: 30 }, (_, i) => {
      const piso = Math.floor(i / 7);
      const a = i * 1.9;
      const lejos = (1.9 - piso * 0.36) * (0.25 + r() * 0.7);
      return {
        g: bocha(1.02 - piso * 0.12, 0.3, 1),
        pos: [Math.cos(a) * lejos, 2 + piso * 0.95 + r() * 0.3, Math.sin(a) * lejos] as const,
      };
    });
  });
  return (
    <group position={pos} scale={escala} rotation-y={giro}>
      <mesh position-y={2.6} castShadow>
        <cylinderGeometry args={[0.1, 0.26, 5.2, 8]} />
        <meshLambertMaterial color="#4a3c30" />
      </mesh>
      <mesh geometry={ramas} castShadow>
        <meshLambertMaterial color="#2f4a35" />
      </mesh>
    </group>
  );
}

export function Cipres({ pos, escala = 1 }: { pos: V3; escala?: number }) {
  const forma = unaVez('cipres', () => {
    const g = new ConeGeometry(0.95, 5.4, 9, 6);
    const p = g.attributes.position!;
    const r = azar(5);
    for (let i = 0; i < p.count; i++) {
      // Panzón en el medio y despeinado.
      const k = (p.getY(i) / 5.4 + 0.5) * Math.PI;
      const f = (0.62 + Math.sin(k) * 0.75) * (0.92 + r() * 0.16);
      p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f);
    }
    g.computeVertexNormals();
    return g;
  });
  return (
    <group position={pos} scale={escala}>
      <mesh geometry={forma} position-y={3} castShadow>
        <meshLambertMaterial color="#24402f" />
      </mesh>
    </group>
  );
}

/** Arbusto recortado del borde del cantero. */
export function Arbusto({ pos, tam, color = '#6f9a3a' }: { pos: V3; tam: V3; color?: string }) {
  const mata = unir('mata', () => {
    const r = azar(21);
    return Array.from({ length: 12 }, (_, i) => ({
      g: bocha(0.2 + r() * 0.08, 0.95, 1),
      pos: [
        (((i % 6) + 0.5) / 6 - 0.5) * 0.9,
        0.26 + r() * 0.12,
        (i < 6 ? -0.17 : 0.17) + r() * 0.08,
      ] as const,
    }));
  });
  return (
    <mesh geometry={mata} position={pos} scale={tam} castShadow>
      <meshLambertMaterial color={color} />
    </mesh>
  );
}
