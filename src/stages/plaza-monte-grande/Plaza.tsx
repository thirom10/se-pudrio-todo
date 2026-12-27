/**
 * La plaza, de la foto principal: calle de hormigón, cordón naranja, vereda de vainillas, el cantero
 * con bancos y árboles, los juegos y los edificios. Es lo que se ve en la pelea, así que nada con
 * alto pasa de z = -3 ni se mete entre x = -6 y 6.
 */
import { useEffect, useMemo } from 'react';
import { ExtrudeGeometry, PlaneGeometry, Shape } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Fundido } from '../../scenes/Fundido';
import { Rompible } from '../../scenes/Rompibles';
import { bloque, unaVez } from '../../scenes/geometria';
import { Caja } from '../comun/Caja';
import { Arbusto, Cedro, Cipres, Platano, Tilo } from './Arboles';
import { Banco, Farola } from './Muebles';
import { Pintado } from './Pintado';
import type { Plano } from './Pintado';
import { TanqueLiso } from './Tanque';
import { hormigon, vainillas } from './atlas';
import {
  CORDON_ESTACION,
  CORDON_PLAZA,
  ESTACION,
  FONDO,
  LARGO,
  PASTO,
  REBAJE,
  VEREDA,
} from './medidas';

const NARANJA = '#d08a35';
const PASTO_CLARO = '#8d9f4e';
const PASTO_SECO = '#a79a63';

/** Plano acostado con la textura a escala (`metros` por repetición), entre `x0` y `x1`. */
function piso(
  z0: number,
  z1: number,
  y: number,
  metros: number,
  x0 = -LARGO / 2,
  x1 = LARGO / 2,
): BufferGeometry {
  const [ancho, largo] = [x1 - x0, Math.abs(z1 - z0)];
  const g = new PlaneGeometry(ancho, largo).rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const [p, uv] = [g.attributes.position!, g.attributes.uv!];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / metros, -p.getZ(i) / metros);
  return g;
}

function Pisos() {
  const [calle, veredas] = useMemo(
    () => [
      piso(CORDON_PLAZA, CORDON_ESTACION, 0, 6),
      mergeGeometries([
        piso(PASTO, CORDON_PLAZA - 0.18, VEREDA, 2),
        piso(CORDON_ESTACION + 0.18, ESTACION, VEREDA, 2, -LARGO / 2, -REBAJE),
        piso(CORDON_ESTACION + 0.18, ESTACION, VEREDA, 2, REBAJE),
        // En el medio la vereda está a nivel de la calle.
        piso(CORDON_ESTACION, ESTACION, 0.012, 2, -REBAJE, REBAJE),
      ])!,
    ],
    [],
  );
  useEffect(
    () => () => {
      calle.dispose();
      veredas.dispose();
    },
    [calle, veredas],
  );
  return (
    <>
      <mesh geometry={calle} receiveShadow>
        <meshLambertMaterial map={hormigon()} />
      </mesh>
      <mesh geometry={veredas} receiveShadow>
        <meshLambertMaterial map={vainillas()} />
      </mesh>
    </>
  );
}

/** Canteros de pasto con el borde curvo, como desde arriba: (x, z). */
function canteros(crece: number): BufferGeometry {
  return unaVez(`canteros${crece}`, () => {
    const izquierdo = new Shape();
    izquierdo.moveTo(-34, PASTO + crece);
    izquierdo.lineTo(1.6, PASTO + crece);
    izquierdo.quadraticCurveTo(5.4 + crece, PASTO + crece, 4.6 + crece, -9.6);
    izquierdo.quadraticCurveTo(3.8 + crece, -12.6, -1.5, -13.4 - crece);
    izquierdo.quadraticCurveTo(-7, -15.6 - crece, -14, -14.6 - crece);
    izquierdo.lineTo(-34, -14.6 - crece);
    izquierdo.closePath();
    const derecho = new Shape();
    derecho.moveTo(7.4 - crece, PASTO + crece);
    derecho.lineTo(34, PASTO + crece);
    derecho.lineTo(34, -13 - crece);
    derecho.lineTo(12, -13 - crece);
    derecho.quadraticCurveTo(7.6 - crece, -12.4, 7.4 - crece, PASTO + crece);
    return new ExtrudeGeometry([izquierdo, derecho], {
      depth: 0.1,
      bevelEnabled: false,
      curveSegments: 9,
    }).rotateX(Math.PI / 2);
  });
}

const CARTELES: readonly Plano[] = [
  { dibujo: 'prohibido', pos: [2.13, 3.12, -4.55], tam: [0.8, 0.35] },
  { dibujo: 'placa', pos: [1.42, 1.05, -7.74], tam: [0.36, 0.24] },
  { dibujo: 'torre', pos: [-7.6, 3.3, -24.38], tam: [4.3, 6.6] },
  { dibujo: 'ladrillos', pos: [7, 3.1, -24.38], tam: [4.1, 6.2] },
  { dibujo: 'monobloque', pos: [14.6, 2.35, -23.88], tam: [6.4, 4.7] },
  { dibujo: 'monobloque', pos: [-17, 2.1, -23.88], tam: [5.8, 4.2] },
];
/** Estos van con lo que se puede romper. */
const SE_BUSCA: readonly Plano[] = [
  { dibujo: 'cartel', pos: [5, 1.52, -5.06], tam: [1.2, 2.56], giro: [0, -0.28, 0] },
];
const PANCHOS: readonly Plano[] = [
  { dibujo: 'panchos', pos: [-7.2, 1.98, -4.86], tam: [1.9, 0.54] },
];
const CALCOS: readonly Plano[] = [
  { dibujo: 'teamo', pos: [1.42, 0.52, -7.735], tam: [0.48, 0.2], giro: [0, 0, 0.1] },
  { dibujo: 'mancha', pos: [0.2, 0.17, -18.9], tam: [6.6, 5], giro: [-Math.PI / 2, 0, 0] },
  { dibujo: 'mancha', pos: [6.9, VEREDA + 0.008, -4.8], tam: [2.4, 2], giro: [-Math.PI / 2, 0, 0] },
  { dibujo: 'mancha', pos: [-7.2, VEREDA + 0.008, -5.2], tam: [3, 2], giro: [-Math.PI / 2, 0, 0] },
];

/** Carrito de panchos con sombrilla. */
function Carrito() {
  return (
    <group position={[-7.2, VEREDA, -5.3]}>
      <mesh geometry={bloque(1.7, 0.72, 0.8, 0.05)} position-y={0.72} castShadow>
        <meshLambertMaterial color="#c0282f" />
      </mesh>
      <Caja pos={[0, 1.1, 0]} tam={[1.84, 0.05, 0.92]} color="#d9dcde" sombra />
      <Caja pos={[0, 0.72, 0.41]} tam={[1.5, 0.16, 0.02]} color="#ffcf33" />
      <Caja pos={[-0.45, 1.26, 0]} tam={[0.6, 0.28, 0.5]} color="#b9c0c4" />
      {[0.25, 0.42, 0.59].map((x, i) => (
        <mesh key={x} position={[x, 1.23, 0.22]}>
          <cylinderGeometry args={[0.045, 0.05, 0.22, 8]} />
          <meshLambertMaterial color={['#c0282f', '#f0b429', '#ece8da'][i]!} />
        </mesh>
      ))}
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.24, 0.42]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.24, 0.24, 0.06, 14]} />
          <meshLambertMaterial color="#24272b" />
        </mesh>
      ))}
      {[-0.9, 0.9].map((x) => (
        <Caja key={x} pos={[x, 1.35, 0.4]} tam={[0.04, 1.1, 0.04]} color="#d9dcde" />
      ))}
      <Caja pos={[0, 1.85, 0.41]} tam={[1.98, 0.6, 0.04]} color="#c0282f" />
      <Caja pos={[0.3, 1.9, -0.25]} tam={[0.05, 1.7, 0.05]} color="#d9dcde" />
      {/* Sombrilla de gajos */}
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[0.3, 2.82, -0.25]} rotation-y={(i * Math.PI) / 4} castShadow>
          <coneGeometry args={[1.25, 0.42, 1, 1, false, 0, Math.PI / 4]} />
          <meshLambertMaterial color={i % 2 ? '#f4efe0' : '#c0282f'} side={2} />
        </mesh>
      ))}
    </group>
  );
}

/** Tobogán con torre, hamacas y subibaja, allá en el fondo. */
function Juegos() {
  return (
    <group position={[7.2, 0.14, -16]}>
      {[-0.55, 0.55].flatMap((x) =>
        [-0.55, 0.55].map((z) => (
          <Caja key={`${x}${z}`} pos={[x, 1.25, z]} tam={[0.1, 2.5, 0.1]} color="#2456a8" sombra />
        )),
      )}
      <Caja pos={[0, 1.35, 0]} tam={[1.2, 0.08, 1.2]} color="#f0b429" />
      <mesh position={[0, 2.85, 0]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[1.05, 0.75, 4]} />
        <meshLambertMaterial color="#2456a8" />
      </mesh>
      <Caja
        pos={[1.55, 0.72, 0]}
        tam={[2.3, 0.07, 0.6]}
        giro={[0, 0, -0.62]}
        color="#f5c22b"
        sombra
      />
      {[-0.32, 0.32].map((z) => (
        <Caja
          key={z}
          pos={[1.55, 0.84, z]}
          tam={[2.3, 0.2, 0.05]}
          giro={[0, 0, -0.62]}
          color="#e39a1c"
        />
      ))}
      {[0.35, 0.7, 1.05].map((y) => (
        <Caja key={y} pos={[-0.66, y, 0]} tam={[0.05, 0.05, 0.9]} color="#c0282f" />
      ))}
      {/* Hamacas */}
      <Caja pos={[-4.2, 2.3, 0.4]} tam={[2.8, 0.09, 0.09]} color="#c0282f" />
      {[-5.6, -2.8].flatMap((x) =>
        [-1, 1].map((l) => (
          <Caja
            key={`${x}${l}`}
            pos={[x, 1.15, 0.4 + l * 0.42]}
            tam={[0.08, 2.4, 0.08]}
            giro={[-l * 0.34, 0, 0]}
            color="#c0282f"
          />
        )),
      )}
      {[-4.9, -3.6].map((x) => (
        <group key={x}>
          {[-0.2, 0.2].map((d) => (
            <Caja key={d} pos={[x + d, 1.4, 0.4]} tam={[0.02, 1.75, 0.02]} color="#8b8f94" />
          ))}
          <Caja pos={[x, 0.52, 0.4]} tam={[0.48, 0.05, 0.2]} color="#23262a" />
        </group>
      ))}
    </group>
  );
}

/** Edificios y negocios del otro lado de la plaza. El dibujo de las ventanas está en el atlas. */
function Ciudad() {
  const locales = ['#d8d2c4', '#b9674f', '#8fa7b3', '#d9b45c', '#cfc8b8', '#7d9a86'];
  return (
    <>
      <Caja pos={[-7.6, 3.3, -25.4]} tam={[4.3, 6.6, 2]} color="#b8ac94" />
      <Caja pos={[7, 3.1, -25.4]} tam={[4.1, 6.2, 2]} color="#96543e" />
      <Caja pos={[14.6, 2.35, -24.9]} tam={[6.4, 4.7, 2]} color="#c2bcac" />
      <Caja pos={[-17, 2.1, -24.9]} tam={[5.8, 4.2, 2]} color="#c2bcac" />
      {Array.from({ length: 14 }, (_, i) => (
        <group key={i} position={[-27 + i * 4.1, 0, -23.6]}>
          <Caja pos={[0, 1.1, 0]} tam={[4, 2.2 + (i % 3) * 0.35, 1.4]} color={locales[i % 6]!} />
          <Caja pos={[0, 0.72, 0.72]} tam={[3.2, 1.2, 0.05]} color="#3b4a54" />
          <Caja pos={[0, 1.55, 0.86]} tam={[3.7, 0.3, 0.3]} color={locales[(i * 5 + 2) % 6]!} />
        </group>
      ))}
      {/* Autos estacionados del otro lado, chiquitos por la distancia */}
      {[-13.5, -10.4, -4.3, 4.6, 10.6, 13.9].map((x, i) => (
        <group key={x} position={[x, 0.1, -22]}>
          <Caja
            pos={[0, 0.36, 0]}
            tam={[2.3, 0.4, 0.9]}
            color={['#e6e6e2', '#4a4f57', '#2f6fa8', '#d9dcde', '#8f2a2a', '#c9ccce'][i]!}
          />
          <Caja pos={[0.05, 0.7, 0]} tam={[1.3, 0.34, 0.82]} color="#2f3a42" />
        </group>
      ))}
    </>
  );
}

export function Plaza() {
  return (
    <>
      <Pisos />
      <Fundido>
        {/* Cordones naranjas y el cemento de los senderos */}
        <Caja
          pos={[0, VEREDA / 2 - 0.05, CORDON_PLAZA - 0.09]}
          tam={[LARGO, VEREDA + 0.12, 0.2]}
          color={NARANJA}
        />
        {[-1, 1].map((l) => (
          <group key={l}>
            <Caja
              pos={[l * (LARGO / 4 + REBAJE / 2), VEREDA / 2 - 0.05, CORDON_ESTACION + 0.09]}
              tam={[LARGO / 2 - REBAJE, VEREDA + 0.12, 0.2]}
              color={NARANJA}
            />
            <Caja
              pos={[l * (REBAJE + 0.05), VEREDA / 2 - 0.05, (CORDON_ESTACION + ESTACION) / 2]}
              tam={[0.12, VEREDA + 0.12, ESTACION - CORDON_ESTACION]}
              color="#c9c4b8"
            />
          </group>
        ))}
        <Caja
          pos={[0, 0.04, (PASTO + FONDO) / 2]}
          tam={[LARGO, 0.16, PASTO - FONDO]}
          color="#bdb8ab"
        />
        <mesh geometry={canteros(0.16)} position-y={0.19}>
          <meshLambertMaterial color="#8f5a3c" />
        </mesh>
        <mesh geometry={canteros(0)} position-y={0.215}>
          <meshLambertMaterial color={PASTO_CLARO} />
        </mesh>
        {/* Pasto gastado donde pisa todo el mundo */}
        {[
          [-4.5, -8.3, 2.6, 0.7],
          [-12, -9.6, 3.4, 1.1],
          [1.6, -9.4, 1.7, 0.9],
          [-7.5, -12, 2.6, 1],
          [13, -9, 3, 0.9],
        ].map(([x, z, rx, rz]) => (
          <mesh key={x} position={[x!, 0.217, z!]} scale={[rx!, 1, rz!]}>
            <cylinderGeometry args={[1, 1, 0.006, 16]} />
            <meshLambertMaterial color={PASTO_SECO} />
          </mesh>
        ))}

        <Platano pos={[7, VEREDA, -4.75]} escala={1.12} giro={0.5} />
        <Platano pos={[-13.4, VEREDA, -4.75]} escala={1.05} giro={2.2} />
        <Platano pos={[15.5, VEREDA, -4.75]} giro={3.6} />
        <Tilo pos={[-8.6, 0.2, -10.8]} escala={1.12} />
        <Tilo pos={[-3.7, 0.2, -16.6]} escala={0.7} giro={2} />
        <Tilo pos={[-17, 0.2, -12]} escala={0.9} giro={4} />
        <Cedro pos={[5.3, 0.15, -14.2]} escala={0.82} />
        <Cedro pos={[13.2, 0.2, -11.6]} escala={1.05} giro={2} />
        <Cipres pos={[10.4, 0.2, -10.4]} escala={0.92} />
        <Arbusto pos={[8.6, 0.2, -7.75]} tam={[2.5, 1.7, 1.5]} />
        <Arbusto pos={[11.6, 0.2, -7.9]} tam={[2.6, 1.5, 1.4]} color="#5f8a34" />
        <Arbusto pos={[-11.8, 0.2, -7.8]} tam={[2.4, 1.6, 1.4]} color="#5f8a34" />

        <Banco pos={[-5.9, 0.2, -7.5]} giro={0.12} />
        <Banco pos={[3.1, 0.2, -7.6]} giro={-0.1} />
        <Banco pos={[-1.9, 0.2, -11.2]} giro={0.2} />
        <Banco pos={[2.6, 0.14, -13.6]} giro={-0.5} />
        <Farola pos={[-2.9, VEREDA, -6.75]} />
        <Farola pos={[6.1, 0.12, -9.6]} />
        <Farola pos={[-10.4, 0.2, -9]} />
        <Farola pos={[3.4, 0.12, -15.6]} escala={0.9} />

        {/* Monolito, poste de luz con el cartel rojo y el caballete del "se busca" */}
        <Caja pos={[1.42, 0.78, -7.9]} tam={[0.52, 1.2, 0.3]} color="#c9c5ba" sombra />
        <mesh position={[2.13, 4, -4.65]} castShadow>
          <cylinderGeometry args={[0.075, 0.12, 8, 10]} />
          <meshLambertMaterial color="#a19d92" />
        </mesh>
        <Caja pos={[2.13, 3.12, -4.565]} tam={[0.82, 0.37, 0.02]} color="#8a1a20" />
        <Rompible id="caballete">
          <group position={[5, 0, -5.1]} rotation-y={-0.28}>
            <Caja pos={[0, 1.5, 0]} tam={[1.26, 2.64, 0.05]} color="#d9dcde" sombra />
            {[-0.5, 0.5].map((x) => (
              <Caja
                key={x}
                pos={[x, 0.75, -0.34]}
                tam={[0.05, 1.5, 0.05]}
                giro={[0.42, 0, 0]}
                color="#8b8f94"
              />
            ))}
          </group>
        </Rompible>
        <Rompible id="tacho">
          <mesh geometry={bloque(0.4, 0.7, 0.4, 0.05)} position={[-4.55, 0.5, -6.92]} castShadow>
            <meshLambertMaterial color="#1f5b41" />
          </mesh>
        </Rompible>
        <Rompible id="carrito">
          <Carrito />
        </Rompible>
        <TanqueLiso />
        <Juegos />
        <Ciudad />
      </Fundido>
      <Pintado planos={CARTELES} />
      <Rompible id="caballete">
        <Pintado planos={SE_BUSCA} />
      </Rompible>
      <Rompible id="carrito">
        <Pintado planos={PANCHOS} />
      </Rompible>
      <Pintado planos={CALCOS} tipo="calco" />
    </>
  );
}
