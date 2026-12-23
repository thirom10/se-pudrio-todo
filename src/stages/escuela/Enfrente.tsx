/**
 * La vereda de enfrente, de la foto: el kiosco de ladrillo con techo de chapa y bancos blancos, los
 * cercos de madera, la medianera y las casitas. Está cerca, para que en los X-ray se vea bien; por
 * eso vive en el `Frente` y no se dibuja en la pelea.
 */
import { BufferAttribute, BufferGeometry, CylinderGeometry } from 'three';
import { Fundido } from '../../scenes/Fundido';
import { bloque, unaVez, unir } from '../../scenes/geometria';
import { azar } from '../../scenes/guion/pedazos';
import { Caja } from '../comun/Caja';
import { FisuraParado, FisuraSentado } from './Fisuras';
import { Pintado } from './Pintado';
import type { Plano } from './Pintado';
import { CASAS, KIOSCO_X } from './medidas';

const LADRILLO = '#96543e';
const CREMA = '#ddd8c8';
const TABLA = '#c9c5b8';
const CHAPA = ['#cfc8b6', '#b3ab99'] as const;

/** Todo en el espacio del kiosco: x a la derecha del que lo mira desde la escuela, +z hacia la calle. */
const CARTELES: readonly Plano[] = [
  { dibujo: 'ladrillo', pos: [0, 0.48, 0.01], tam: [5.2, 0.96] },
  { dibujo: 'golosinas', pos: [0.1, 1.62, -0.06], tam: [3.5, 1.35] },
  { dibujo: 'kiosco', pos: [0.1, 2.5, 0.05], tam: [3.5, 0.5] },
  { dibujo: 'precios', pos: [2.36, 1.55, 0.06], tam: [0.66, 0.84], giro: [0, 0, 0.03] },
  { dibujo: 'ladrillo', pos: [4.4, 1.25, 0.12], tam: [3.4, 2.5] },
  { dibujo: 'ciber', pos: [8.4, 1.75, 0.13], tam: [3.2, 0.84] },
];
const CALCOS: readonly Plano[] = [
  { dibujo: 'mancha', pos: [0, 0.166, 1.3], tam: [5.4, 3], giro: [-Math.PI / 2, 0, 0] },
  { dibujo: 'forzado', pos: [-4.7, 1.05, 0.19], tam: [2.2, 0.7] },
];

/** Techo cónico de chapa: gajos de dos tonos, que hacen de acanaladuras, vistos de los dos lados. */
function gajos(tono: 0 | 1): BufferGeometry {
  return unaVez(`escuela-techo${tono}`, () => {
    const n = 44;
    const [radio, alto] = [3, 0.95];
    const p: number[] = [];
    for (let i = tono; i < n; i += 2) {
      const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
      const [ax, az, bx, bz] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)].map(
        (v) => v * radio,
      );
      p.push(0, alto, 0, bx!, 0, bz!, ax!, 0, az!);
      p.push(0, alto - 0.04, 0, ax!, -0.04, az!, bx!, -0.04, bz!);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    g.computeVertexNormals();
    return g;
  });
}

/** Banco de tablas blancas gastadas. */
function Banco({ largo, respaldo = false }: { largo: number; respaldo?: boolean }) {
  return (
    <>
      {[-0.15, 0, 0.15].map((z, i) => (
        <Caja
          key={z}
          pos={[0, 0.47, z]}
          tam={[largo, 0.045, 0.13]}
          color={i % 2 ? '#d6d2c6' : TABLA}
          sombra
        />
      ))}
      <Caja pos={[0, 0.3, 0.2]} tam={[largo - 0.1, 0.13, 0.03]} color="#b8b3a4" />
      {[-1, 1].map((l) => (
        <Caja
          key={l}
          pos={[l * (largo / 2 - 0.12), 0.23, 0]}
          tam={[0.08, 0.46, 0.38]}
          color="#b8b3a4"
          sombra
        />
      ))}
      {respaldo && (
        <>
          {[0.7, 0.88].map((y) => (
            <Caja
              key={y}
              pos={[0, y, -0.25]}
              tam={[largo, 0.13, 0.035]}
              giro={[-0.14, 0, 0]}
              color={TABLA}
              sombra
            />
          ))}
          {[-1, 1].map((l) => (
            <Caja
              key={l}
              pos={[l * (largo / 2 - 0.12), 0.66, -0.25]}
              tam={[0.07, 0.62, 0.05]}
              giro={[-0.14, 0, 0]}
              color="#b8b3a4"
            />
          ))}
        </>
      )}
    </>
  );
}

function Kiosco() {
  return (
    <>
      {/* Casa de ladrillo y ventanal con rejas */}
      <Caja pos={[0, 1.4, -1.6]} tam={[5.2, 2.8, 3]} color={LADRILLO} sombra />
      <Caja pos={[0.1, 0.94, 0.06]} tam={[3.7, 0.07, 0.22]} color={CREMA} />
      {[-1.68, -0.8, 0.08, 0.96, 1.86].map((x) => (
        <Caja key={x} pos={[x, 1.62, 0.04]} tam={[0.07, 1.36, 0.07]} color={CREMA} />
      ))}
      {[1.32, 1.72, 2.24].map((y) => (
        <Caja key={y} pos={[0.1, y, 0.04]} tam={[3.5, 0.045, 0.05]} color={CREMA} />
      ))}
      <Caja pos={[-1.95, 1.7, 0.02]} tam={[0.42, 1.5, 0.05]} color="#3f7a4d" />
      {/* Plataforma, techo de chapa y postes torcidos */}
      <mesh position={[0, 0.08, 1]}>
        <cylinderGeometry args={[2.75, 2.85, 0.16, 28]} />
        <meshLambertMaterial color="#8f877a" />
      </mesh>
      {([0, 1] as const).map((t) => (
        <mesh key={t} geometry={gajos(t)} position={[0, 2.86, 0.5]} castShadow>
          <meshLambertMaterial color={CHAPA[t]} />
        </mesh>
      ))}
      {[
        [-2.35, 1.95, 0.03],
        [2.35, 1.95, -0.02],
        [-2.75, 0.4, -0.02],
        [2.75, 0.4, 0.02],
      ].map(([x, z, chueco]) => (
        <group key={`${x}${z}`} position={[x!, 0, z!]}>
          <Caja
            pos={[0, 1.5, 0]}
            tam={[0.09, 2.86, 0.09]}
            giro={[0, 0, chueco!]}
            color={CREMA}
            sombra
          />
          <Caja pos={[0, 0.2, 0]} tam={[0.28, 0.4, 0.28]} color="#a39b8d" />
        </group>
      ))}
      {/* Bancos, tacho, cajón de birras y botellas vacías */}
      <group position={[-0.55, 0.14, 2]}>
        <Banco largo={2.5} />
      </group>
      <group position={[1.75, 0.14, 1.35]} rotation-y={-1.2}>
        <Banco largo={1.35} respaldo />
      </group>
      <mesh position={[-1.85, 0.42, 1.15]}>
        <cylinderGeometry args={[0.2, 0.16, 0.54, 12]} />
        <meshLambertMaterial color="#1f2225" />
      </mesh>
      <mesh
        geometry={bloque(0.5, 0.3, 0.36, 0.02)}
        position={[-0.75, 0.31, 1.15]}
        rotation-y={0.3}
        castShadow
      >
        <meshLambertMaterial color="#b3262e" />
      </mesh>
      <mesh geometry={botellas()} position={[-0.75, 0.4, 1.15]} rotation-y={0.3}>
        <meshLambertMaterial color="#5a3a1c" />
      </mesh>
      <mesh
        geometry={botellas()}
        position={[0.5, 0.17, 2.5]}
        rotation={[0, 1, 0]}
        scale={[1.6, 1, 1.4]}
      >
        <meshLambertMaterial color="#3f6b46" />
      </mesh>
      {/* Tanque de agua azul */}
      <mesh position={[1.4, 3.5, -2.2]}>
        <cylinderGeometry args={[0.5, 0.5, 1.1, 14]} />
        <meshLambertMaterial color="#2f62a8" />
      </mesh>
    </>
  );
}

const botellas = () =>
  unir('escuela-botellas', () =>
    [-0.15, 0, 0.15].flatMap((x) =>
      [-0.08, 0.08].flatMap((z) => [
        { g: new CylinderGeometry(0.034, 0.034, 0.2, 8), pos: [x, 0.1, z] as const },
        { g: new CylinderGeometry(0.013, 0.02, 0.1, 6), pos: [x, 0.25, z] as const },
      ]),
    ),
  );

function Cercos() {
  const r = azar(17);
  return (
    <>
      {/* Tablas horizontales, desparejas */}
      {Array.from({ length: 10 }, (_, i) => (
        <Caja
          key={i}
          pos={[-4.5 + (r() - 0.5) * 0.14, 0.2 + i * 0.2, 0.12]}
          tam={[3.7, 0.145, 0.04]}
          giro={[0, 0, (r() - 0.5) * 0.016]}
          color={i % 3 ? '#8a7d6c' : '#75695a'}
        />
      ))}
      {[-6.3, -4.5, -2.75].map((x) => (
        <Caja key={x} pos={[x, 1.05, 0.06]} tam={[0.13, 2.1, 0.1]} color="#5d5346" />
      ))}
      {/* Empalizada blanca despintada */}
      {Array.from({ length: 17 }, (_, i) => (
        <Caja
          key={i}
          pos={[-6.55 - i * 0.2, 0.78 + r() * 0.05, 0.12]}
          tam={[0.13, 1.5 + r() * 0.12, 0.03]}
          giro={[0, 0, (r() - 0.5) * 0.05]}
          color={r() < 0.3 ? '#a59f91' : '#c4bfb1'}
        />
      ))}
      <Caja pos={[-8.2, 1.1, 0.09]} tam={[3.4, 0.08, 0.04]} color="#8d8677" />
      <Caja pos={[-8.2, 0.45, 0.09]} tam={[3.4, 0.08, 0.04]} color="#8d8677" />
      {/* Portón de rejas y el pasto de atrás */}
      {Array.from({ length: 16 }, (_, i) => (
        <Caja
          key={i}
          pos={[-10.2 - i * 0.19, 0.95, 0.1]}
          tam={[0.035, 1.9, 0.035]}
          color="#2b2f33"
        />
      ))}
      {[0.12, 1.86].map((y) => (
        <Caja key={y} pos={[-11.6, y, 0.1]} tam={[3, 0.05, 0.05]} color="#2b2f33" />
      ))}
      <Caja pos={[-9, 0.01, -3.6]} tam={[13, 0.05, 7]} color="#6f8048" />
    </>
  );
}

/** Techito de chapa torcido apoyado en un poste, y las paredes de la derecha. */
function Derecha() {
  return (
    <>
      <Caja pos={[4.4, 1.25, 0]} tam={[3.4, 2.5, 0.22]} color={LADRILLO} />
      <Caja pos={[8.4, 1.2, 0]} tam={[4.6, 2.4, 0.24]} color="#7f9c8d" />
      {Array.from({ length: 14 }, (_, i) => (
        <Caja
          key={i}
          pos={[3.1 + i * 0.27, 2.62 - (i % 2) * 0.03, 0.55]}
          tam={[0.27, 0.035, 1.9]}
          giro={[0.13, 0, 0]}
          color={i % 5 === 3 ? '#a8785a' : CHAPA[(i % 2) as 0 | 1]}
          sombra
        />
      ))}
      <Caja
        pos={[6.6, 1.25, 1.35]}
        tam={[0.14, 2.5, 0.14]}
        giro={[0, 0, 0.05]}
        color="#a59d8c"
        sombra
      />
      <Caja pos={[3.35, 1.25, 1.35]} tam={[0.12, 2.5, 0.12]} color="#a59d8c" sombra />
    </>
  );
}

const CASITAS = [
  { x: -16.5, ancho: 6, alto: 3, z: -1, color: '#cdb79a', techo: '#7d4334' },
  { x: -8.5, ancho: 6.5, alto: 3.1, z: -7.5, color: '#a9866f', techo: '#99968d' },
  { x: 5.6, ancho: 6, alto: 3.4, z: -5, color: '#b99a84', techo: '#99968d' },
  { x: 13.6, ancho: 5.4, alto: 3.2, z: -0.6, color: '#c7bfae', techo: '#7d4334' },
  { x: 20.5, ancho: 7, alto: 4.4, z: -0.8, color: '#9fb0ba', techo: '#8b857a' },
  { x: -24, ancho: 8, alto: 4, z: -1.4, color: '#b98a78', techo: '#8b857a' },
] as const;

function Casitas() {
  return CASITAS.map(({ x, ancho, alto, z, color, techo }, i) => (
    <group key={x} position={[x, 0, z]}>
      <Caja pos={[0, alto / 2, -2.5]} tam={[ancho, alto, 5]} color={color} />
      <Caja
        pos={[0, alto + 0.05, -2.4]}
        tam={[ancho + 0.4, 0.14, 5.6]}
        giro={[0.03, 0, 0]}
        color={techo}
      />
      <Caja pos={[ancho * 0.24, 1.05, 0.02]} tam={[0.95, 2.1, 0.08]} color="#4f3a2a" />
      <Caja pos={[-ancho * 0.2, 1.55, 0.02]} tam={[1.6, 1.2, 0.08]} color="#ddd8c8" />
      <Caja pos={[-ancho * 0.2, 1.42, 0.05]} tam={[1.4, 0.72, 0.06]} color="#36444b" />
      <Caja
        pos={[-ancho * 0.2, 1.93, 0.06]}
        tam={[1.4, 0.3 + (i % 2) * 0.12, 0.06]}
        color="#9aa38f"
      />
    </group>
  ));
}

export function Enfrente() {
  return (
    <group position={[KIOSCO_X, 0, CASAS]} rotation-y={Math.PI}>
      <Fundido>
        <Kiosco />
        <Cercos />
        <Derecha />
        <Casitas />
      </Fundido>
      <Pintado planos={CARTELES} />
      <Pintado planos={CALCOS} tipo="calco" />
      <FisuraSentado pos={[0.25, 0.12, 2.02]} giro={0.12} />
      <FisuraParado pos={[1.35, 0.16, 0.75]} giro={-0.2} />
    </group>
  );
}
