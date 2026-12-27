/**
 * El frente de la escuela, de las fotos: a la izquierda el ala de bloques (gris arriba, pintada de
 * blanco abajo) con la rampa roja, las bicis y las motos; en el medio las rejas, el letrero y los
 * escalones; a la derecha el volumen amarillo que vuela sobre la columna y el cordón curvo.
 * Todo queda detrás de z = -3 o más allá de x = ±6, para no meterse en la pelea.
 */
import { useMemo } from 'react';
import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Shape } from 'three';
import { Fundido } from '../../scenes/Fundido';
import { Rompible } from '../../scenes/Rompibles';
import { unaVez, unir } from '../../scenes/geometria';
import type { Pieza } from '../../scenes/geometria';
import { Caja } from '../comun/Caja';
import { Bici, Moto } from './Rodados';
import { Pintado } from './Pintado';
import type { Plano } from './Pintado';

const AMARILLO = '#d79f38';
const AMARILLO_SOMBRA = '#b07c24';
const CREMA = '#d9d2b4';
const CEMENTO = '#a39c90';
const CEMENTO_OSCURO = '#7f786c';
const ROJO = '#a4493a';
const VIDRIO = '#46565f';

/** Frente de la pared y altura del descanso de la entrada. */
const Z = -7;
export const DESCANSO = 0.42;
const ALTO_BAJA = 3.12;

/** Abertura con marco, parantes, travesaño arriba y las rejas horizontales de la foto. */
function Reja({
  x0,
  x1,
  y0,
  y1,
  hojas,
}: {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  hojas: number;
}) {
  const geometria = unir(`reja${x0}|${x1}|${y0}|${y1}|${hojas}`, () => {
    const ancho = x1 - x0;
    const alto = y1 - y0;
    const piezas: Pieza[] = [];
    const barra = (w: number, h: number, d: number, x: number, y: number, z: number) =>
      piezas.push({ g: new BoxGeometry(w, h, d), pos: [x, y, z] });
    for (const y of [0.05, alto - 0.62, alto - 0.04]) barra(ancho, 0.09, 0.08, ancho / 2, y, 0);
    for (let i = 0; i <= hojas; i++)
      barra(
        0.09,
        alto,
        0.09,
        Math.min(ancho - 0.045, Math.max(0.045, (ancho / hojas) * i)),
        alto / 2,
        0,
      );
    for (let y = 0.17; y < alto - 0.08; y += 0.125) barra(ancho, 0.03, 0.03, ancho / 2, y, 0.055);
    return piezas;
  });
  return (
    <mesh position={[x0, y0, Z + 0.02]} geometry={geometria}>
      <meshLambertMaterial color={CREMA} />
    </mesh>
  );
}

/** Planta del descanso: recto adelante de los escalones y con la curva de la derecha. */
function planta(crece: number): Shape {
  const s = new Shape();
  s.moveTo(-9.05, -7.3);
  s.lineTo(-9.05, -4.7 + crece);
  s.lineTo(-6.4 + crece, -4.7 + crece);
  s.lineTo(-6.4 + crece, -3.3 + crece);
  s.lineTo(-5.75 + crece, -3.3 + crece);
  s.lineTo(-5.75 + crece, -4.35 + crece);
  s.lineTo(3.7, -4.35 + crece);
  s.quadraticCurveTo(4.3, -3.42 + crece, 6.2, -3.2 + crece);
  s.quadraticCurveTo(8.7 + crece, -2.9 + crece, 9.1 + crece, -0.6);
  s.quadraticCurveTo(9.35 + crece, 0.9, 10.4, 1.6 + crece);
  s.lineTo(17, 1.6 + crece);
  s.lineTo(17, -7.3);
  s.closePath();
  return s;
}

const losa = (clave: string, crece: number, alto: number) =>
  unaVez(clave, () =>
    new ExtrudeGeometry(planta(crece), {
      depth: alto,
      bevelEnabled: false,
      curveSegments: 10,
    }).rotateX(Math.PI / 2),
  );

/** Rampa roja con barandas blancas: de la vereda (izquierda) al descanso. */
function Rampa() {
  const [x0, x1] = [-13, -6.4];
  const largo = x1 - x0;
  const giro = Math.atan2(DESCANSO, largo);
  const muro = unaVez('escuela-rampa-muro', () => {
    const s = new Shape();
    s.moveTo(x0, 0);
    s.lineTo(x1, 0);
    s.lineTo(x1, DESCANSO + 0.42);
    s.lineTo(x0, 0.42);
    s.closePath();
    return new ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false });
  });
  const baranda = unir('escuela-rampa-baranda', () => {
    const piezas: Pieza[] = [];
    const cano = (l: number) => new CylinderGeometry(0.026, 0.026, l, 8);
    for (const y of [0.72, 1])
      piezas.push({
        g: cano(largo + 0.2),
        pos: [x0 + largo / 2, y + DESCANSO / 2, 0],
        rot: [0, 0, Math.PI / 2 + giro],
      });
    for (let i = 0; i <= 5; i++) {
      const k = i / 5;
      piezas.push({ g: cano(0.62), pos: [x0 + 0.1 + (largo - 0.2) * k, 0.7 + DESCANSO * k, 0] });
    }
    return piezas;
  });
  return (
    <>
      <Caja
        pos={[x0 + largo / 2, DESCANSO / 2 - 0.05, -4]}
        tam={[Math.hypot(largo, DESCANSO), 0.1, 1.4]}
        giro={[0, 0, giro]}
        color={CEMENTO}
      />
      {[-3.42, -4.82].map((z) => (
        <group key={z} position-z={z}>
          <mesh geometry={muro} castShadow>
            <meshLambertMaterial color={ROJO} />
          </mesh>
          <mesh position-z={0.08} geometry={baranda} castShadow>
            <meshLambertMaterial color={CREMA} />
          </mesh>
        </group>
      ))}
    </>
  );
}

const COLUMNAS = [-3.5, 2.17, 7.5];
const VENTANA = { x0: -8.95, x1: -3.68, hojas: 4 };

/** El ala de bloques de la izquierda: hasta dónde llega y cuánto sale para adelante. */
const ALA = { x0: -16, x1: -9.05, z: -5.5, blanco: 3.2, alto: 7 };
const ALA_ANCHO = ALA.x1 - ALA.x0;
const ALA_MEDIO = (ALA.x0 + ALA.x1) / 2;
const ALA_HONDO = ALA.z - (Z - 0.6);

/** Los calcos y carteles pegados a la pared. */
const CARTELES: readonly Plano[] = [
  // Detrás de los vidrios.
  { dibujo: 'portero', pos: [-6.3, 1.78, Z - 0.05], tam: [5.2, 2.7] },
  { dibujo: 'aulaAbajo', pos: [-0.67, 1.78, Z - 0.06], tam: [5.4, 2.7] },
  { dibujo: 'aulaAbajo', pos: [4.84, 1.78, Z - 0.05], tam: [5.1, 2.7] },
  { dibujo: 'aulaAbajo', pos: [9, 1.78, Z - 0.05], tam: [2.9, 2.7] },
  { dibujo: 'aula', pos: [-6.3, 5.28, Z - 0.05], tam: [5.2, 2.2] },
  { dibujo: 'aula', pos: [-0.67, 5.28, Z - 0.05], tam: [5.4, 2.2] },
  // Ala de bloques: frente y costado que da a la entrada.
  {
    dibujo: 'bloqueBlanco',
    pos: [ALA_MEDIO, ALA.blanco / 2, ALA.z + 0.01],
    tam: [ALA_ANCHO, ALA.blanco],
  },
  {
    dibujo: 'bloqueGris',
    pos: [ALA_MEDIO, (ALA.blanco + ALA.alto) / 2, ALA.z + 0.01],
    tam: [ALA_ANCHO, ALA.alto - ALA.blanco],
  },
  {
    dibujo: 'bloqueBlancoLado',
    pos: [ALA.x1 + 0.01, ALA.blanco / 2, ALA.z - ALA_HONDO / 2],
    tam: [ALA_HONDO, ALA.blanco],
    giro: [0, Math.PI / 2, 0],
  },
  {
    dibujo: 'bloqueGrisLado',
    pos: [ALA.x1 + 0.01, (ALA.blanco + ALA.alto) / 2, ALA.z - ALA_HONDO / 2],
    tam: [ALA_HONDO, ALA.alto - ALA.blanco],
    giro: [0, Math.PI / 2, 0],
  },
  { dibujo: 'aula', pos: [-13.2, 5.45, ALA.z + 0.02], tam: [4.4, 1.7] },
  // Patentes de las motos.
  { dibujo: 'chapa', pos: [-7.24, 0.893, -4.855], tam: [0.24, 0.11], giro: [0, 0.3, 0] },
  { dibujo: 'chapa', pos: [-5.718, 0.893, -4.845], tam: [0.24, 0.11], giro: [0, -0.25, 0] },
  // Pegados en la puerta con cinta.
  { dibujo: 'sinSistema', pos: [-2.68, 1.86, Z + 0.12], tam: [0.52, 0.66], giro: [0, 0, 0.03] },
  { dibujo: 'mesas', pos: [0.62, 1.8, Z + 0.12], tam: [0.52, 0.66], giro: [0, 0, -0.04] },
  {
    dibujo: 'firewall',
    pos: [6.35, DESCANSO + 0.062, -3.86],
    tam: [0.26, 0.085],
    giro: [-0.3, 0, 0],
  },
];

const Z_BANDA = Z + 0.2;
const CALCOS: readonly Plano[] = [
  { dibujo: 'letrero', pos: [-0.2, 3.7, Z_BANDA + 0.012], tam: [4.15, 0.87] },
  { dibujo: 'escudo', pos: [-2.82, 3.7, Z_BANDA + 0.012], tam: [0.66, 0.8] },
  { dibujo: 'forzado', pos: [13.4, 1.75, -1.18], tam: [4.4, 1.42] },
  { dibujo: 'kd', pos: [10.48, 1.5, -3.3], tam: [1.5, 1.15], giro: [0, -Math.PI / 2, 0] },
  { dibujo: 'promo', pos: [-7.7, 0.42, -3.245], tam: [1.05, 0.5] },
  { dibujo: 'amor', pos: [4.06, 1.55, -4.83], tam: [0.3, 0.2] },
  // Mugre y sombras de los rincones.
  { dibujo: 'sombra', pos: [-3.4, 3.45, Z_BANDA + 0.008], tam: [11.2, 0.6] },
  { dibujo: 'sombra', pos: [ALA_MEDIO, 0.4, ALA.z + 0.02], tam: [ALA_ANCHO, 0.8] },
  { dibujo: 'tecnica', pos: [-10.6, 3.62, ALA.z + 0.02], tam: [2.2, 0.62] },
  { dibujo: 'sombra', pos: [13.7, 0.85, -1.19], tam: [6.4, 0.9] },
  { dibujo: 'sombra', pos: [6.3, 2.5, Z + 0.1], tam: [8, 1.8], giro: [0, 0, Math.PI] },
  {
    dibujo: 'sombra',
    pos: [0.6, DESCANSO + 0.006, -6.5],
    tam: [20, 1],
    giro: [-Math.PI / 2, 0, Math.PI],
  },
  {
    dibujo: 'mancha',
    pos: [5.35, DESCANSO + 0.008, -4.35],
    tam: [1.7, 1.2],
    giro: [-Math.PI / 2, 0, 0],
  },
];

/** Dos puertas dobles separadas por la columna fina; la segunda hoja quedó abierta. */
function Puertas() {
  return (
    <>
      {[-3.3, -2.03, -0.55, 0.72].map((x, i) => {
        const abierta = i === 1;
        return (
          <group
            key={x}
            position={[abierta ? x + 1.24 : x, 0, Z]}
            rotation-y={abierta ? 0.95 - Math.PI : 0}
          >
            <group position={[0, 0, -Z]}>
              <Reja x0={0} x1={1.24} y0={DESCANSO} y1={2.55} hojas={1} />
              <Caja
                pos={[i % 2 && !abierta ? 0.16 : 1.08, 1.45, Z + 0.13]}
                tam={[0.04, 0.34, 0.05]}
                color="#6d7175"
              />
            </group>
          </group>
        );
      })}
      <Reja x0={-3.3} x1={-0.78} y0={2.58} y1={ALTO_BAJA} hojas={2} />
      <Reja x0={-0.55} x1={1.98} y0={2.58} y1={ALTO_BAJA} hojas={2} />
      <Caja pos={[-1.4, 1.5, Z - 0.03]} tam={[1.2, 2.1, 0.02]} color="#23272a" />
    </>
  );
}

/** Ala de bloques: ventanitas cuadradas abajo y el ventanal con rejas arriba. */
function Ala() {
  const { x0, z, blanco, alto } = ALA;
  return (
    <>
      <Caja
        pos={[ALA_MEDIO, alto / 2, z - ALA_HONDO / 2]}
        tam={[ALA_ANCHO, alto, ALA_HONDO]}
        color="#8e8a80"
        sombra
      />
      <Caja
        pos={[ALA_MEDIO, alto + 0.05, z - ALA_HONDO / 2]}
        tam={[ALA_ANCHO + 0.2, 0.1, ALA_HONDO + 0.2]}
        color={CEMENTO}
      />
      <Caja
        pos={[ALA_MEDIO, blanco, z + 0.02]}
        tam={[ALA_ANCHO + 0.06, 0.2, 0.08]}
        color="#87837a"
      />
      <Caja
        pos={[ALA.x1 + 0.02, blanco, z - ALA_HONDO / 2]}
        tam={[0.08, 0.2, ALA_HONDO]}
        color="#87837a"
      />
      {[1.15, 2.62].flatMap((y) =>
        [0, 1, 2, 3].map((i) => (
          <group key={`${y}${i}`} position={[x0 + 1.7 + i * 1.12, y, z + 0.02]}>
            <Caja pos={[0, 0, 0]} tam={[0.52, 0.5, 0.03]} color="#a5a299" />
            <Caja pos={[0, -0.02, 0.012]} tam={[0.42, 0.4, 0.02]} color="#20262a" />
            <Caja pos={[0, 0.04, 0.03]} tam={[0.42, 0.02, 0.02]} color="#6b7074" />
          </group>
        )),
      )}
      {/* Caño de la luz con su caja */}
      <Caja pos={[ALA.x1 - 0.55, 1.2, z + 0.05]} tam={[0.05, 2.4, 0.05]} color="#d9d8d2" />
      <Caja pos={[ALA.x1 - 0.55, 2.1, z + 0.07]} tam={[0.18, 0.24, 0.08]} color="#e5e4de" />
      <group position-z={z - Z + 0.02}>
        <Reja x0={-15.4} x1={-11} y0={4.6} y1={6.3} hojas={3} />
      </group>
    </>
  );
}

export function Edificio() {
  const juntas = useMemo(() => Array.from({ length: 11 }, (_, i) => 0.6 + i * 0.6), []);
  return (
    <>
      <Fundido>
        {/* Descanso, zócalo y escalones */}
        <mesh position-y={DESCANSO} geometry={losa('escuela-losa', 0.05, 0.07)} castShadow>
          <meshLambertMaterial color={CEMENTO} />
        </mesh>
        <mesh position-y={DESCANSO - 0.07} geometry={losa('escuela-zocalo', 0, DESCANSO - 0.07)}>
          <meshLambertMaterial color={CEMENTO_OSCURO} />
        </mesh>
        {[
          [0.28, -3.9],
          [0.14, -3.45],
        ].map(([alto, frente]) => (
          <group key={alto}>
            <Caja
              pos={[-0.95, alto! - 0.025, frente! - 0.5]}
              tam={[9.7, 0.05, 1.06]}
              color="#b1aa9d"
              sombra
            />
            <Caja
              pos={[-0.95, alto! / 2 - 0.025, frente! - 0.5]}
              tam={[9.64, alto! - 0.05, 1]}
              color={CEMENTO_OSCURO}
            />
          </group>
        ))}
        <Rampa />
        <Bici pos={[-11.6, 0.0, -5.02]} giro={[0.1, 0.12, 0]} color="#d8d3d6" />
        <Bici pos={[-10.55, 0.0, -5.06]} giro={[0.12, -0.18, 0]} color="#2f6fa8" />
        <Bici pos={[-9.5, 0.0, -5.0]} giro={[0.1, 0.08, 0]} color="#3b9bb8" />
        <Rompible id="bicis">
          <Bici pos={[5.9, DESCANSO, -6.5]} giro={[-0.14, 0.1, 0]} color="#2b4c9b" />
          <Bici pos={[6.7, DESCANSO, -6.4]} giro={[-0.12, -0.12, 0]} color="#a5282f" />
        </Rompible>
        <Rompible id="moto-1">
          <Moto pos={[-7.5, DESCANSO, -5.75]} giro={[0.1, 1.87, 0]} color="#1f2226" />
        </Rompible>
        <Rompible id="moto-2">
          <Moto pos={[-5.5, DESCANSO, -5.75]} giro={[0.1, 1.32, 0]} color="#9c2a22" />
        </Rompible>

        {/* Pared de fondo, columnas y banda del letrero */}
        <Caja pos={[0.6, 3.45, Z - 0.35]} tam={[19.8, 6.9, 0.5]} color={VIDRIO} />
        {COLUMNAS.map((x) => (
          <Caja
            key={x}
            pos={[x, x > 2.5 ? 1.9 : 3.45, Z + 0.02]}
            tam={[0.36, x > 2.5 ? 3 : 6.9, 0.36]}
            color={AMARILLO}
          />
        ))}

        <Caja pos={[-3.45, 3.66, Z]} tam={[11.5, 1.08, 0.4]} color={AMARILLO} />
        <Caja pos={[6.4, 3.26, Z]} tam={[8.4, 0.3, 0.4]} color={AMARILLO_SOMBRA} />
        <Caja pos={[-3.45, 6.65, Z]} tam={[11.5, 0.55, 0.44]} color={AMARILLO} />
        <Caja pos={[-3.45, 6.96, Z]} tam={[11.5, 0.08, 0.6]} color={CEMENTO} />
        <Ala />
        <Caja pos={[-0.66, 1.75, Z + 0.03]} tam={[0.2, 2.7, 0.2]} color={AMARILLO} />

        <Reja {...VENTANA} y0={DESCANSO} y1={ALTO_BAJA} />
        <Reja {...VENTANA} y0={4.2} y1={6.38} />
        <Reja x0={-3.3} x1={1.98} y0={4.2} y1={6.38} hojas={3} />
        <Reja x0={2.36} x1={7.3} y0={DESCANSO} y1={ALTO_BAJA} hojas={3} />
        <Reja x0={7.7} x1={10.45} y0={DESCANSO} y1={ALTO_BAJA} hojas={2} />
        <Puertas />

        {/* El volumen que vuela sobre la entrada, con su columna y el reflector */}
        <Caja pos={[6.4, 5.2, -6.1]} tam={[8.4, 3.6, 2.3]} color={AMARILLO} sombra />
        <Caja pos={[6.4, 3.39, -6.1]} tam={[8.3, 0.04, 2.2]} color={AMARILLO_SOMBRA} />
        <Caja pos={[6.4, 7.04, -6.1]} tam={[8.6, 0.1, 2.5]} color={CEMENTO} />
        <Caja pos={[4.06, 1.92, -5.05]} tam={[0.4, 3, 0.4]} color={AMARILLO} sombra />
        <group position={[2.6, 4.45, -4.8]} rotation={[0.5, -0.4, 0]}>
          <Caja pos={[0, 0, 0]} tam={[0.34, 0.24, 0.14]} color="#3a3d40" />
          <Caja pos={[0, 0, 0.075]} tam={[0.28, 0.18, 0.02]} color="#e6e3d2" />
        </group>

        {/* El ala de bloques de la derecha */}
        <Caja pos={[13.8, 3.7, -4.6]} tam={[6.6, 7.4, 6.8]} color={AMARILLO} sombra />
        <Caja pos={[13.8, 7.44, -4.6]} tam={[6.8, 0.1, 7]} color={CEMENTO} />
        {juntas.map((y) => (
          <group key={y}>
            <Caja pos={[13.8, y, -1.2]} tam={[6.62, 0.025, 0.02]} color={AMARILLO_SOMBRA} />
            <Caja pos={[10.5, y, -3]} tam={[0.02, 0.025, 3.6]} color={AMARILLO_SOMBRA} />
          </group>
        ))}

        {/* Plato del perro y cámara de seguridad (apunta al techo, como corresponde) */}
        <mesh position={[6.35, DESCANSO + 0.06, -4.02]}>
          <cylinderGeometry args={[0.13, 0.17, 0.12, 16]} />
          <meshLambertMaterial color="#a5282f" />
        </mesh>
        <mesh position={[6.35, DESCANSO + 0.122, -4.02]}>
          <cylinderGeometry args={[0.11, 0.11, 0.006, 16]} />
          <meshLambertMaterial color="#6b4327" />
        </mesh>
        <group position={[-3.5, 3.0, Z + 0.3]} rotation={[-0.9, 0.5, 0]}>
          <Caja pos={[0, 0, 0.08]} tam={[0.12, 0.12, 0.34]} color="#e4e4df" />
          <Caja pos={[0, 0, 0.26]} tam={[0.08, 0.08, 0.02]} color="#15181b" />
        </group>
      </Fundido>
      <Pintado planos={CARTELES} />
      <Pintado planos={CALCOS} tipo="calco" />
    </>
  );
}
