/**
 * Las cosas de Mariano: la llave fija, el casco de moto, el mate y la marca de la goma. La llave y el
 * casco son los mismos que tira en la pelea (`ObjetosTirables`), así que el origen es su centro.
 */
import { DoubleSide, ExtrudeGeometry, Shape, CylinderGeometry, SphereGeometry } from 'three';
import { bloque, unir } from '../geometria';
import type { Pieza } from '../geometria';

/** Largo de la llave: más grande que una de verdad, para que se lea girando en el aire. */
export const LARGO_LLAVE = 0.44;

/** Boca de la llave: un disco con el hueco cuadrado donde entra la tuerca, abierto para +y. */
function boca(radio: number, hueco: number): ExtrudeGeometry {
  const s = new Shape();
  const alto = Math.sqrt(radio * radio - hueco * hueco);
  const desde = Math.atan2(alto, hueco);
  s.moveTo(hueco, alto);
  // Por afuera, dando la vuelta por abajo.
  for (let i = 1; i <= 26; i++) {
    const a = desde - (i / 26) * (Math.PI + 2 * desde);
    s.lineTo(Math.cos(a) * radio, Math.sin(a) * radio);
  }
  s.lineTo(-hueco, -radio * 0.12);
  s.lineTo(-hueco * 0.5, -radio * 0.34);
  s.lineTo(hueco * 0.5, -radio * 0.34);
  s.lineTo(hueco, -radio * 0.12);
  s.closePath();
  return new ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    bevelSegments: 2,
  });
}

const llave = () =>
  unir('llave-fija', () => {
    const punta = LARGO_LLAVE / 2;
    return [
      { g: bloque(0.036, LARGO_LLAVE - 0.12, 0.016, 0.006), pos: [0, 0, 0] },
      { g: boca(0.056, 0.026), pos: [0.006, punta - 0.05, -0.007], rot: [0, 0, -0.26] },
      { g: boca(0.046, 0.02), pos: [-0.005, -punta + 0.04, -0.007], rot: [0, 0, Math.PI - 0.26] },
    ];
  });
/** El canal hundido con la medida, de los dos lados. */
const canal = () =>
  unir('llave-canal', () =>
    [1, -1].map((s) => ({
      g: bloque(0.017, LARGO_LLAVE * 0.52, 0.002, 0.001),
      pos: [0, 0, s * 0.0085] as const,
    })),
  );

export function LlaveFija() {
  return (
    <group>
      <mesh geometry={llave()} castShadow>
        <meshLambertMaterial color="#b4bac1" emissive="#23262a" />
      </mesh>
      <mesh geometry={canal()}>
        <meshLambertMaterial color="#7d848c" />
      </mesh>
    </group>
  );
}

const R = 0.15;
/** Medio ancho de la ventana del casco, en radianes, y de qué altura a qué altura va. */
const [VENTANA, CEJA, MENTON] = [1.02, 1.22, 2.02];
const FRENTE = Math.PI / 2;

const calota = () =>
  unir('casco', () => {
    const gajo = (phi: number, largo: number, desde: number, hasta: number): Pieza => ({
      g: new SphereGeometry(R, 40, 14, phi, largo, desde, hasta - desde),
      pos: [0, 0, 0],
    });
    return [
      gajo(0, Math.PI * 2, 0, CEJA),
      gajo(FRENTE + VENTANA, Math.PI * 2 - VENTANA * 2, CEJA, MENTON),
      gajo(0, Math.PI * 2, MENTON, 2.4),
      // La mentonera, bien para adelante.
      { g: bloque(R * 1.36, 0.072, 0.075, 0.03), pos: [0, -0.095, R * 0.8] },
      ...[1, -1].map((s) => ({
        g: bloque(0.04, 0.066, 0.12, 0.02),
        pos: [s * R * 0.76, -0.092, R * 0.48] as const,
        rot: [0, s * 0.42, 0] as const,
      })),
    ];
  });
const franja = () =>
  unir('casco-franja', () => [
    ...[-0.028, 0.028].map((x) => ({
      g: new SphereGeometry(R * 1.012, 6, 30, FRENTE - 0.09, 0.18, 0.1, 1.08),
      pos: [x, 0, 0] as const,
    })),
    ...[1, -1].map((s) => ({
      g: bloque(0.008, 0.032, 0.13, 0.003),
      pos: [s * R * 0.985, -0.02, -0.035] as const,
      rot: [0.24, 0, 0] as const,
    })),
  ]);
const goma = () =>
  unir('casco-goma', () => [
    { g: new CylinderGeometry(R * 0.74, R * 0.7, 0.022, 28), pos: [0, -0.112, -0.004] },
    ...[-0.034, 0, 0.034].map((x) => ({
      g: bloque(0.02, 0.01, 0.01, 0.003),
      pos: [x, -0.092, R * 1.06] as const,
    })),
  ]);
const visor = () =>
  unir('casco-visor', () => [
    {
      g: new SphereGeometry(
        R * 1.012,
        30,
        12,
        FRENTE - VENTANA - 0.05,
        VENTANA * 2 + 0.1,
        CEJA - 0.05,
        MENTON - CEJA + 0.02,
      ),
      pos: [0, 0, 0],
    },
  ]);

/** Casco integral, con el visor bajo si no lo tiene nadie puesto. */
export function Casco({ puesto = false }: { puesto?: boolean }) {
  return (
    <group scale={[0.98, 1.03, 1.1]}>
      <mesh geometry={calota()} castShadow>
        <meshLambertMaterial color="#e4e1d8" side={DoubleSide} />
      </mesh>
      <mesh geometry={franja()}>
        <meshLambertMaterial color="#2553a0" />
      </mesh>
      {!puesto && (
        <>
          <mesh geometry={goma()}>
            <meshLambertMaterial color="#1b1c20" />
          </mesh>
          <mesh geometry={visor()}>
            <meshLambertMaterial color="#20262f" emissive="#0b1016" />
          </mesh>
        </>
      )}
    </group>
  );
}

/** Puesto (el origen es la coronilla): más grande, para que entren la cabeza y los rulos. */
export function CascoPuesto() {
  return (
    <group position={[0, -0.142, 0.002]} scale={[1.6, 1.68, 1.56]}>
      <Casco puesto />
    </group>
  );
}

const calabaza = () =>
  unir('mate', () => [
    { g: new SphereGeometry(0.047, 22, 16, 0, Math.PI * 2, 0.62, 2.52), pos: [0, 0, 0] },
    { g: new CylinderGeometry(0.03, 0.036, 0.022, 20, 1, true), pos: [0, 0.044, 0] },
  ]);
const virola = () =>
  unir('mate-virola', () => [
    { g: new CylinderGeometry(0.0325, 0.032, 0.014, 22, 1, true), pos: [0, 0.058, 0] },
    // La bombilla, un poco inclinada para el que toma.
    {
      g: new CylinderGeometry(0.0042, 0.0042, 0.14, 8),
      pos: [0, 0.098, -0.022],
      rot: [-0.42, 0, 0],
    },
    { g: bloque(0.012, 0.008, 0.026, 0.003), pos: [0, 0.166, -0.052], rot: [-0.1, 0, 0] },
  ]);

export function Mate() {
  return (
    <group>
      <mesh geometry={calabaza()} castShadow>
        <meshLambertMaterial color="#6d3d1f" emissive="#1c0d05" side={DoubleSide} />
      </mesh>
      <mesh position-y={0.052}>
        <cylinderGeometry args={[0.03, 0.03, 0.012, 18]} />
        <meshLambertMaterial color="#7d9440" emissive="#1d2408" />
      </mesh>
      <mesh geometry={virola()}>
        <meshLambertMaterial color="#c3c7cc" emissive="#2b2d30" side={DoubleSide} />
      </mesh>
    </group>
  );
}

/** El mate apoyado en el puño: el origen es el centro de la mano. */
export function MateEnMano() {
  return (
    <group position={[0, 0.082, 0.03]} scale={1.18}>
      <Mate />
    </group>
  );
}

/** Dibujo de la goma marcado en la cara (el origen es la coronilla). */
export function HuellaDeGoma() {
  const tacos = unir('huella', () =>
    Array.from({ length: 9 }, (_, i) => i).flatMap((i): Pieza[] => {
      const y = -0.026 - i * 0.034;
      return [
        ...[1, -1].map((s) => ({
          g: bloque(0.036, 0.015, 0.004, 0.001),
          pos: [s * 0.0215, y, 0.1425] as const,
          rot: [0, 0, s * 0.5] as const,
        })),
        ...[1, -1].map((s) => ({
          g: bloque(0.012, 0.026, 0.004, 0.001),
          pos: [s * 0.053, y - 0.008, 0.1425] as const,
        })),
      ];
    }),
  );
  return (
    <mesh geometry={tacos} rotation-z={0.22}>
      <meshLambertMaterial color="#1a1a1c" />
    </mesh>
  );
}
