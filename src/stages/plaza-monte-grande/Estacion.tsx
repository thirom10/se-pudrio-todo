/**
 * Enfrente de la plaza, de la segunda foto: las garitas verdes de los colectivos, la pared baja de la
 * estación con el bicicletero, la gente que espera, el colectivo y el tren que pasa por atrás. Queda
 * del lado de la cámara de la pelea, así que se muestra sólo en los X-ray.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, CylinderGeometry } from 'three';
import type { Group } from 'three';
import { Fundido } from '../../scenes/Fundido';
import { bloque, unaVez, unir } from '../../scenes/geometria';
import { Caja } from '../comun/Caja';
import { Persona } from '../comun/Persona';
import type { Aspecto } from '../comun/Persona';
import { Cedro, Platano } from './Arboles';
import { Pintado } from './Pintado';
import type { Plano } from './Pintado';
import { Asustadizos } from './Vivos';
import { ESTACION, VEREDA } from './medidas';

const VERDE = '#1f6b47';
const VERDE_CLARO = '#2f8a5d';
const HORMIGON = '#b5b0a5';

/** Mirando a la pelea (−z). */
const MIRA = Math.PI;
/** Ninguna en el medio: por x = 0 se va caminando el que gana (`stages/README.md`). */
const GARITAS = [-10.9, -6.9, -2.9, 3.6, 8.2] as const;
const Z_GARITA = 6.9;

/** Techo a cuatro aguas; `parte` 1 son las chapas de más arriba (acanaladuras) y 2 las cumbreras. */
function techo(parte: 0 | 1 | 2): BufferGeometry {
  return unaVez(`garita-techo${parte}`, () => {
    const [ax, az] = [1.95, 1.05]; // medio alero
    const cx = 1.0; // media cumbrera
    const alto = 0.62;
    const p: number[] = [];
    const cuad = (a: number[], b: number[], c: number[], d: number[]) =>
      p.push(...a, ...b, ...c, ...a, ...c, ...d);
    if (parte === 0) {
      for (const l of [1, -1]) {
        cuad([-ax * l, 0, az * l], [ax * l, 0, az * l], [cx * l, alto, 0], [-cx * l, alto, 0]);
        p.push(ax * l, 0, az * l, ax * l, 0, -az * l, cx * l, alto, 0);
      }
      // Cielo raso, para las tomas desde abajo.
      cuad([-ax, -0.02, -az], [ax, -0.02, -az], [ax, -0.02, az], [-ax, -0.02, az]);
    } else if (parte === 1) {
      const n = 13;
      for (const l of [1, -1])
        for (let i = 1; i < n; i++) {
          const x = -ax + (2 * ax * i) / n;
          // Hasta dónde llega cada acanaladura antes de chocar con la limatesa.
          const k = Math.min(1, (ax - Math.abs(x)) / (ax - cx));
          const [z, y] = [az * (1 - k), alto * k];
          const e = 0.022;
          cuad(
            [(x - e) * l, 0.018, az * l],
            [(x + e) * l, 0.018, az * l],
            [(x + e) * l, y + 0.018, z * l],
            [(x - e) * l, y + 0.018, z * l],
          );
        }
    } else {
      const e = 0.035;
      for (const l of [1, -1])
        for (const m of [1, -1])
          for (const [dx, dz] of [
            [e, 0],
            [0, e],
          ] as const) {
            const a = [ax * l * 0.99, 0.02, az * m * 0.99];
            const b = [cx * l, alto + 0.025, 0];
            const cinta = [
              a[0]! - dx,
              a[1]!,
              a[2]! - dz,
              a[0]! + dx,
              a[1]!,
              a[2]! + dz,
              b[0]! + dx,
              b[1]!,
              b[2]! + dz,
              a[0]! - dx,
              a[1]!,
              a[2]! - dz,
              b[0]! + dx,
              b[1]!,
              b[2]! + dz,
              b[0]! - dx,
              b[1]!,
              b[2]! - dz,
            ];
            // De los dos lados: así no importa para qué lado mira.
            p.push(...cinta);
            for (let i = 0; i < cinta.length; i += 9)
              p.push(
                ...cinta.slice(i, i + 3),
                ...cinta.slice(i + 6, i + 9),
                ...cinta.slice(i + 3, i + 6),
              );
          }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    g.computeVertexNormals();
    return g;
  });
}

function Garita({ x }: { x: number }) {
  return (
    <group position={[x, VEREDA, Z_GARITA]}>
      {([VERDE_CLARO, VERDE, '#c9ccc6'] as const).map((color, i) => (
        <mesh key={color} geometry={techo(i as 0 | 1 | 2)} position-y={2.5} castShadow={i === 0}>
          <meshLambertMaterial color={color} />
        </mesh>
      ))}
      <Caja pos={[0, 2.62, 0]} tam={[1.3, 0.8, 0.06]} color={VERDE} />
      {[-1.6, 1.6].flatMap((px) =>
        [-0.8, 0.8].map((pz) => (
          <Caja
            key={`${px}${pz}`}
            pos={[px, 1.25, pz]}
            tam={[0.08, 2.5, 0.08]}
            color={VERDE}
            sombra
          />
        )),
      )}
      {[-0.8, 0.8].map((pz) => (
        <Caja key={pz} pos={[0, 2.36, pz]} tam={[3.2, 0.06, 0.06]} color={VERDE} />
      ))}
      <Caja pos={[0, 0.48, 0.45]} tam={[2.2, 0.05, 0.36]} color={VERDE_CLARO} sombra />
      <Caja pos={[0, 0.82, 0.66]} tam={[2.2, 0.16, 0.04]} color={VERDE_CLARO} />
      {[-0.9, 0.9].map((px) => (
        <Caja key={px} pos={[px, 0.42, 0.55]} tam={[0.06, 0.84, 0.06]} color={VERDE} />
      ))}
    </group>
  );
}

/** Pared de la estación, de izquierda a derecha mirándola desde la plaza. */
function Edificio() {
  const pilares = [-14.6, -11, -7.4, -3.8, -0.2];
  return (
    <group position={[0, VEREDA, ESTACION]}>
      {/* Bicicletero: murete, pilares, alambres y losa */}
      <Caja pos={[-7.4, 0.24, 0.1]} tam={[14.6, 0.48, 0.24]} color={HORMIGON} />
      <Caja pos={[-7.4, 1.4, 1]} tam={[14.6, 2.8, 0.1]} color="#24282b" />
      {pilares.map((x) => (
        <Caja key={x} pos={[x, 1.4, 0.1]} tam={[0.3, 2.8, 0.34]} color={HORMIGON} />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <Caja
          key={i}
          pos={[-7.4, 0.6 + i * 0.17, 0.02]}
          tam={[14.4, 0.018, 0.018]}
          color="#6e7377"
        />
      ))}
      {/* Oficina con la puerta y la pared empapelada */}
      <Caja pos={[1.05, 1.4, 0.5]} tam={[2.2, 2.8, 0.8]} color="#2a2e31" />
      <Caja pos={[0.62, 1.1, 0.08]} tam={[0.95, 2.2, 0.06]} color="#4a5056" />
      <Caja pos={[1.62, 1.25, 0.08]} tam={[0.7, 1.1, 0.05]} color="#5d6a72" />
      <Caja pos={[3.9, 1.4, 0.4]} tam={[3.6, 2.8, 1]} color={HORMIGON} />
      <Caja pos={[-4.6, 2.98, 0.35]} tam={[21, 0.36, 1.5]} color="#c4bfb3" />
      {/* Más allá, el cerco de la vía */}
      <Caja pos={[17.4, 0.35, 0.1]} tam={[23, 0.7, 0.2]} color={HORMIGON} />
      {Array.from({ length: 24 }, (_, i) => (
        <Caja key={i} pos={[6.2 + i * 0.95, 1.2, 0.1]} tam={[0.05, 1.1, 0.05]} color="#4b5a52" />
      ))}
      {[0.95, 1.7].map((y) => (
        <Caja key={y} pos={[17.4, y, 0.1]} tam={[23, 0.05, 0.05]} color="#4b5a52" />
      ))}
      <Caja pos={[0, 0.02, 9]} tam={[84, 0.06, 17]} color="#7f9150" />
      <Caja pos={[0, 0.3, 4.1]} tam={[84, 0.6, 3.4]} color="#8d857a" />
      {/* Cartel de la estación y postes de la catenaria */}
      {[-1.5, 1.5].map((x) => (
        <Caja key={x} pos={[3.9 + x, 3.5, 0.3]} tam={[0.09, 0.9, 0.09]} color="#4a5056" />
      ))}
      <Caja pos={[3.9, 4.05, 0.3]} tam={[4.1, 0.95, 0.1]} color="#102c52" />
      <Caja pos={[-7.4, 3.5, 0]} tam={[3.4, 0.76, 0.12]} color="#15181c" />
      {[-15, -5, 8, 18].map((x) => (
        <group key={x} position={[x, 0, 6.2]}>
          <Caja pos={[0, 3.4, 0]} tam={[0.18, 6.8, 0.18]} color="#6d7478" />
          <Caja pos={[0, 6.1, -1.2]} tam={[0.1, 0.1, 2.6]} color="#6d7478" />
        </group>
      ))}
      <Caja pos={[0, 5.9, 4.1]} tam={[84, 0.03, 0.03]} color="#2b2e31" />
    </group>
  );
}

/** Colectivo parado un poco más allá, con el motor en marcha y el chofer en otra. */
function Colectivo({ x, z }: { x: number; z: number }) {
  const ruedas = unir('colectivo-ruedas', () =>
    [-2.5, 2.3].flatMap((rx) =>
      [-1.02, 1.02].map((rz) => ({
        g: new CylinderGeometry(0.46, 0.46, 0.26, 16),
        pos: [rx, 0.46, rz] as const,
        rot: [Math.PI / 2, 0, 0] as const,
      })),
    ),
  );
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={bloque(7.6, 1.15, 2.2, 0.1)} position-y={0.98} castShadow>
        <meshLambertMaterial color="#a3202a" />
      </mesh>
      <mesh geometry={bloque(7.5, 1.3, 2.14, 0.12)} position-y={2.1} castShadow>
        <meshLambertMaterial color="#ece8dc" />
      </mesh>
      <Caja pos={[0, 2.8, 0]} tam={[7.2, 0.1, 1.9]} color="#a3202a" />
      {[-2.2, -1, 0.2, 1.4, 2.6].map((vx) => (
        <Caja key={vx} pos={[vx, 2.02, 0]} tam={[1.04, 0.72, 2.18]} color="#2f3b43" />
      ))}
      <Caja pos={[-3.74, 1.86, 0]} tam={[0.06, 0.95, 1.86]} color="#2f3b43" />
      <Caja pos={[-3.8, 0.62, 0]} tam={[0.1, 0.22, 2.24]} color="#c9ccce" />
      {[-0.75, 0.75].map((lz) => (
        <mesh key={lz} position={[-3.82, 0.95, lz]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.15, 0.15, 0.05, 14]} />
          <meshLambertMaterial color="#f5eed0" />
        </mesh>
      ))}
      <mesh geometry={ruedas}>
        <meshLambertMaterial color="#1d1f21" />
      </mesh>
    </group>
  );
}
const COLECTIVO = { x: 13.2, z: 3.55 };

const CARTELES: readonly Plano[] = [
  {
    dibujo: 'bicicletero',
    pos: [-7.4, 1.55, ESTACION + 0.94],
    tam: [14.4, 2.5],
    giro: [0, MIRA, 0],
  },
  { dibujo: 'papeles', pos: [3.9, 1.7, ESTACION - 0.11], tam: [2.7, 1.7], giro: [0, MIRA, 0] },
  { dibujo: 'estacion', pos: [3.9, 4.18, ESTACION + 0.24], tam: [3.9, 0.8], giro: [0, MIRA, 0] },
  {
    dibujo: 'colectivo',
    pos: [COLECTIVO.x - 3.79, 2.5, COLECTIVO.z],
    tam: [1.3, 0.4],
    giro: [0, -Math.PI / 2, 0],
  },
  {
    dibujo: 'filete',
    pos: [COLECTIVO.x + 0.1, 1.2, COLECTIVO.z - 1.115],
    tam: [3.4, 0.66],
    giro: [0, MIRA, 0],
  },
  { dibujo: 'manta', pos: [-3.9, 0.62, ESTACION - 1.72], tam: [1.3, 0.47], giro: [0, MIRA, 0] },
];
const CALCOS: readonly Plano[] = [
  { dibujo: 'pintada', pos: [9.6, 0.48, ESTACION - 0.02], tam: [2, 0.66], giro: [0, MIRA, 0] },
  { dibujo: 'sombra', pos: [-4.4, 0.4, ESTACION - 0.05], tam: [20, 0.6], giro: [0, MIRA, 0] },
];
const LUCES: readonly Plano[] = [
  { dibujo: 'led', pos: [-7.4, 3.63, ESTACION - 0.08], tam: [3.2, 0.63], giro: [0, MIRA, 0] },
];

const ESPERAN: readonly {
  a: Aspecto;
  pos: readonly [number, number];
  giro: number;
  pose?: 'sentado' | 'celular' | 'mate' | 'charla' | 'brazos-cruzados' | 'parado';
  sentado?: boolean;
  mira?: number;
}[] = [
  // Garita del medio: el del bolso colorado y la que ya se cansó de esperar.
  {
    a: {
      ropa: '#1d3f73',
      detalle: '#e8e6df',
      pantalon: '#1f2a44',
      pelo: '#241a14',
      bolso: '#b2452c',
      zapatos: '#e6e3da',
    },
    pos: [-2.4, 7.3],
    giro: MIRA + 0.1,
    sentado: true,
    pose: 'sentado',
  },
  {
    a: {
      ropa: '#cf5426',
      detalle: '#2b2e35',
      pantalon: '#26282d',
      pelo: '#4a2f20',
      peinado: 'largo',
    },
    pos: [-3.35, 7.3],
    giro: MIRA - 0.2,
    sentado: true,
    pose: 'celular',
  },
  {
    a: {
      ropa: '#e9e7e1',
      pantalon: '#202329',
      pelo: '#2b1d15',
      bolso: '#26282d',
      zapatos: '#e6e3da',
    },
    pos: [1.75, 7.9],
    giro: MIRA + 0.4,
    pose: 'celular',
  },
  {
    a: {
      ropa: '#1c1e23',
      pantalon: '#2a2d33',
      pelo: '#15100d',
      peinado: 'gorro',
      detalle: '#4b5058',
    },
    pos: [2.8, 6.6],
    giro: MIRA - 0.5,
    pose: 'brazos-cruzados',
  },
  {
    a: { piel: '#e0b48e', ropa: '#7d7f86', pantalon: '#4a4338', pelo: '#b9b4aa', barba: true },
    pos: [-2, 8.9],
    giro: MIRA + 0.9,
    pose: 'mate',
  },
];
const ESPERAN_2: typeof ESPERAN = [
  {
    a: { piel: '#c98f68', ropa: '#35618f', pantalon: '#40566e', pelo: '#a7a29a', peinado: 'corto' },
    pos: [6.2, 6.3],
    giro: MIRA - 0.6,
    pose: 'parado',
    mira: 0.4,
  },
  {
    a: { ropa: '#2b2d33', pantalon: '#c9c6be', pelo: '#1c1411', peinado: 'largo' },
    pos: [7, 6.9],
    giro: MIRA + 0.7,
    pose: 'charla',
  },
  {
    a: {
      ropa: '#8a2f4d',
      pantalon: '#23262d',
      pelo: '#3a2417',
      peinado: 'rodete',
      bolso: '#d6b25a',
    },
    pos: [8.4, 7.3],
    giro: MIRA,
    sentado: true,
    pose: 'celular',
  },
  {
    a: { ropa: '#3d4a3a', pantalon: '#35506e', pelo: '#2a1f18', peinado: 'pelado', barba: true },
    pos: [-6.4, 7.3],
    giro: MIRA + 0.15,
    sentado: true,
    pose: 'mate',
  },
  {
    a: {
      ropa: '#e0b23a',
      detalle: '#23262d',
      pantalon: '#2f3340',
      pelo: '#1d1613',
      peinado: 'gorro',
    },
    pos: [-3.9, ESTACION - 0.75],
    giro: MIRA,
    pose: 'charla',
  },
];

const gente = (lista: typeof ESPERAN) =>
  lista.map(({ a, pos, ...resto }) => (
    <Persona key={`${pos[0]}|${pos[1]}`} a={a} pos={[pos[0], VEREDA, pos[1]]} {...resto} />
  ));

/** Tren eléctrico que pasa por detrás de la pared cada tanto. */
function Tren() {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = (clock.elapsedTime + 9) % 21;
    g.current.position.x = 58 - t * 12;
    g.current.visible = t < 9.8;
  });
  return (
    <group ref={g} position={[58, 0.75, ESTACION + 4.1]}>
      <Fundido>
        {[-9.4, 0, 9.4].map((x) => (
          <group key={x} position-x={x}>
            <Caja pos={[0, 1.95, 0]} tam={[9.1, 2.9, 2.4]} color="#e4e7ea" />
            <Caja pos={[0, 3.44, 0]} tam={[8.9, 0.16, 2.1]} color="#8f969b" />
            <Caja pos={[0, 1.1, 0]} tam={[9.12, 0.42, 2.42]} color="#2f7fc1" />
            <Caja pos={[0, 0.3, 0]} tam={[8, 0.5, 2]} color="#26292c" />
            {[-3.4, -1.75, 0, 1.75, 3.4].map((vx, i) => (
              <Caja
                key={vx}
                pos={[vx, i % 2 ? 1.95 : 2.35, 0]}
                tam={i % 2 ? [0.95, 2.1, 2.44] : [1.35, 0.9, 2.44]}
                color={i % 2 ? '#c3c9ce' : '#26333b'}
              />
            ))}
          </group>
        ))}
        <Caja pos={[-13.98, 2.35, 0]} tam={[0.1, 1.1, 2]} color="#26333b" />
        <Caja pos={[-13.99, 1.2, 0]} tam={[0.12, 0.8, 2.3]} color="#f0b429" />
      </Fundido>
    </group>
  );
}

export function Estacion() {
  return (
    <>
      <Fundido>
        {GARITAS.map((x) => (
          <Garita key={x} x={x} />
        ))}
        <Edificio />
        <Colectivo {...COLECTIVO} />
        {/* Poste de madera empapelado, plátano y los pinos de atrás */}
        <mesh position={[-4.9, 3.2, 5.6]} castShadow>
          <cylinderGeometry args={[0.09, 0.13, 6.4, 9]} />
          <meshLambertMaterial color="#8a7450" />
        </mesh>
        <Caja pos={[-4.9, 1.5, 5.47]} tam={[0.2, 0.3, 0.03]} color="#efece2" />
        <Caja pos={[-4.92, 1.9, 5.48]} tam={[0.18, 0.24, 0.03]} color="#ffe27a" />
        <Platano pos={[-13.6, VEREDA, 5.8]} giro={1} escala={1.05} />
        <Platano pos={[7, VEREDA, 9.4]} giro={4} escala={0.85} />
        <Cedro pos={[-11, 0, 19]} escala={1.7} />
        <Cedro pos={[-4, 0, 20.5]} escala={1.9} giro={2} />
        <Cedro pos={[9.4, 0, 18.5]} escala={1.6} giro={1} />
        <Cedro pos={[17, 0, 20]} escala={1.9} giro={3} />
        {/* Mesita del que vende cables */}
        <Caja
          pos={[-3.9, VEREDA + 0.78, ESTACION - 1.4]}
          tam={[1.5, 0.05, 0.6]}
          color="#b98a52"
          sombra
        />
        {[-0.65, 0.65].map((x) => (
          <Caja
            key={x}
            pos={[-3.9 + x, VEREDA + 0.39, ESTACION - 1.4]}
            tam={[0.05, 0.78, 0.5]}
            color="#6d7478"
          />
        ))}
        {[-0.5, -0.2, 0.12, 0.45].map((x, i) => (
          <Caja
            key={x}
            pos={[-3.9 + x, VEREDA + 0.87, ESTACION - 1.4]}
            tam={[0.22, 0.12, 0.3]}
            color={['#e8772e', '#2f6fa8', '#e8e4d8', '#4aa564'][i]!}
          />
        ))}
      </Fundido>
      <Pintado planos={CARTELES} />
      <Pintado planos={CALCOS} tipo="calco" />
      <Pintado planos={LUCES} tipo="luz" />
      <Asustadizos x={0.8} z={7}>
        {gente(ESPERAN)}
      </Asustadizos>
      <Asustadizos x={5} z={7.6}>
        {gente(ESPERAN_2)}
      </Asustadizos>
      <Tren />
    </>
  );
}
