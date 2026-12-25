/**
 * Lo que cada personaje tiene en la mano en el selector: Thiago un vaso grande de cerveza, Juan el paf,
 * Mateo un helado, Mariano la llave fija y Workill una lata (y el cigarro en la boca). Se cuelgan de la mano derecha
 * (`colgando` de `Luchador`), así quedan derechos en cualquier pose; el origen es el centro del puño.
 * Para otro personaje, sumar una entrada a `OBJETOS`.
 */
import { useRef } from 'react';
import type { JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import { CylinderGeometry, SphereGeometry } from 'three';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import { bloque, unir } from './geometria';
import { Cigarrillo, Lata } from './guion/Pucho';
import { LlaveFija } from './guion/Taller';
import { gestoDe } from './posesSeleccion';

interface PropsObjeto {
  /** Segundos desde que apareció el personaje. */
  tiempo: () => number;
}

const ALTO = 0.3;
/** Radio del vaso a una altura entre 0 (base) y 1 (boca). */
const radio = (k: number) => 0.056 + k * 0.026;

/** Vaso pinta con cerveza, tres dedos de espuma y burbujas que suben. */
function Vaso({ tiempo }: PropsObjeto) {
  const vaso = useRef<Group>(null);
  const burbujas = useRef<Group>(null);
  useFrame(() => {
    const t = tiempo();
    // Al tomar se vuelca de costado hacia la boca: de frente lo taparía el puño.
    vaso.current?.rotation.set(0, 0, -gestoDe('thiago', t) * 1.15);
    burbujas.current?.children.forEach((b, i) => {
      const k = (t * (0.22 + (i % 3) * 0.07) + i * 0.37) % 1;
      b.position.y = 0.02 + k * ALTO * 0.66;
    });
  });
  const espuma = unir('espuma', () => [
    { g: new CylinderGeometry(radio(0.98), radio(0.76), ALTO * 0.2, 20), pos: [0, ALTO * 0.86, 0] },
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({
      g: new SphereGeometry(0.03 + (i % 3) * 0.005, 10, 8),
      pos: [
        Math.cos(i * 0.9) * (i ? 0.047 : 0),
        ALTO * 0.97 + (i % 2) * 0.008,
        Math.sin(i * 0.9) * (i ? 0.047 : 0),
      ] as const,
    })),
    // La que se chorrea.
    { g: bloque(0.03, 0.09, 0.016, 0.007), pos: [0.03, ALTO * 0.76, 0.068] },
  ]);
  return (
    <group position={[0, -0.13, 0.062]}>
      <group ref={vaso}>
        <mesh position-y={0.012}>
          <cylinderGeometry args={[radio(0.05), radio(0), 0.024, 20]} />
          <meshLambertMaterial color="#cfe0ea" />
        </mesh>
        <mesh position-y={ALTO * 0.42}>
          <cylinderGeometry args={[radio(0.78), radio(0.06), ALTO * 0.7, 20]} />
          <meshLambertMaterial color="#f2a516" emissive="#a85a00" emissiveIntensity={0.75} />
        </mesh>
        <mesh geometry={espuma}>
          <meshLambertMaterial color="#fff6e0" emissive="#6b6250" />
        </mesh>
        <group ref={burbujas}>
          {[-2, -1, 0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[i * 0.018 - 0.01, 0, 0.066 - Math.abs(i) * 0.006]}>
              <sphereGeometry args={[0.0045, 6, 5]} />
              <meshBasicMaterial color="#ffe9a8" />
            </mesh>
          ))}
        </group>
        <mesh position-y={ALTO / 2} renderOrder={3}>
          <cylinderGeometry args={[radio(1) + 0.005, radio(0) + 0.005, ALTO, 20, 1, true]} />
          <meshLambertMaterial color="#dff1ff" transparent opacity={0.2} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

const NUBES = 5;

/** El paf: cuerpo celeste con la boquilla hacia la cara, el cartucho arriba y la nubecita. */
function Paf({ tiempo }: PropsObjeto) {
  const paf = useRef<Group>(null);
  const nubes = useRef<Group>(null);
  useFrame(() => {
    const g = gestoDe('juan', tiempo());
    // La boquilla acompaña a la boca, que queda a un costado de la mano.
    if (paf.current) paf.current.rotation.y = -g * 0.9;
    nubes.current?.children.forEach((m, i) => {
      const k = (tiempo() * 1.9 + i / NUBES) % 1;
      m.position.set(0.1 + Math.sin(i * 2.1) * 0.06 * k, 0.02 + k * 0.17, 0.09 + k * 0.16);
      m.scale.setScalar(0.25 + k);
      ((m as Mesh).material as MeshBasicMaterial).opacity = g > 0.7 ? 0.34 * (1 - k) : 0;
    });
  });
  const cuerpo = unir('paf', () => [
    { g: bloque(0.066, 0.15, 0.062, 0.02), pos: [0, 0.035, 0.03] },
    { g: bloque(0.07, 0.058, 0.115, 0.018), pos: [0, -0.045, -0.02], rot: [0.22, 0, 0] },
  ]);
  return (
    <>
      <group ref={paf} position={[0, 0.045, 0.045]}>
        <mesh geometry={cuerpo}>
          <meshLambertMaterial color="#1f8fe6" emissive="#0a3f78" />
        </mesh>
        <mesh position={[0, 0.135, 0.03]}>
          <cylinderGeometry args={[0.024, 0.024, 0.07, 16]} />
          <meshLambertMaterial color="#e4e8ec" emissive="#3a4048" />
        </mesh>
        <mesh position={[0, 0.045, 0.0625]}>
          <planeGeometry args={[0.046, 0.05]} />
          <meshLambertMaterial color="#f4f8ff" emissive="#39424e" />
        </mesh>
      </group>
      <group ref={nubes}>
        {Array.from({ length: NUBES }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.045, 10, 8]} />
            <meshBasicMaterial color="#d8f1ff" transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}

/** Helado de tres bochas, con la oblea clavada; se lo acerca a la boca para darle un lengüetazo. */
function Helado({ tiempo }: PropsObjeto) {
  const helado = useRef<Group>(null);
  useFrame(() => {
    const g = gestoDe('mateo', tiempo());
    helado.current?.rotation.set(-g * 0.35, 0, -g * 0.3);
  });
  const cono = unir('cono', () => [
    { g: new CylinderGeometry(0.052, 0.012, 0.17, 16), pos: [0, 0, 0] },
    { g: new CylinderGeometry(0.057, 0.055, 0.026, 16), pos: [0, 0.078, 0] },
    { g: bloque(0.022, 0.13, 0.05, 0.006), pos: [-0.052, 0.225, -0.01], rot: [0, 0, 0.42] },
  ]);
  const bochas = [
    { color: '#f7a8c0', pos: [0.022, 0.118, 0.014], r: 0.054 },
    { color: '#5a3420', pos: [-0.026, 0.128, -0.006], r: 0.052 },
    { color: '#fff1cf', pos: [0.002, 0.192, 0.006], r: 0.052 },
  ] as const;
  return (
    <group position={[0, 0.03, 0.045]}>
      <group ref={helado}>
        <mesh geometry={cono}>
          <meshLambertMaterial color="#d99a4e" emissive="#3d2408" />
        </mesh>
        {bochas.map(({ color, pos, r }) => (
          <mesh key={color} position={pos}>
            <icosahedronGeometry args={[r, 3]} />
            <meshLambertMaterial color={color} emissive={color} emissiveIntensity={0.16} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** El latón, apenas más grande que en las cinemáticas para que se lea de lejos. */
function Laton() {
  return (
    <group position={[0, -0.02, 0.085]} scale={1.2}>
      <Lata roto={false} />
    </group>
  );
}

/** La llave fija: cada tanto la tira para arriba y da dos vueltas en el aire. */
function Llave({ tiempo }: PropsObjeto) {
  const llave = useRef<Group>(null);
  const antes = useRef(0);
  const vuelta = useRef(0);
  useFrame((_, dt) => {
    const g = gestoDe('mariano', tiempo());
    // Arranca cuando la mano ya subió.
    if (g > 0.85 && antes.current <= 0.85) vuelta.current = 0.001;
    antes.current = g;
    if (vuelta.current > 0) vuelta.current = Math.min(1, vuelta.current + dt / 0.85);
    const k = vuelta.current;
    llave.current?.position.set(0, 0.1 + Math.sin(k * Math.PI) * 0.46, 0.05);
    llave.current?.rotation.set(0, 0, -0.12 - k * Math.PI * 4);
    if (k >= 1) vuelta.current = 0;
  });
  return (
    <group ref={llave}>
      <LlaveFija />
    </group>
  );
}

const OBJETOS: Readonly<Record<string, (p: PropsObjeto) => JSX.Element>> = {
  thiago: Vaso,
  juan: Paf,
  mariano: Llave,
  mateo: Helado,
  workill: Laton,
};

/** Lo que tiene en la boca, si tiene algo. */
export function EnLaBoca({ id }: { id: string }) {
  return id === 'workill' ? <Cigarrillo /> : null;
}

export function EnLaMano({ id, tiempo }: PropsObjeto & { id: string }) {
  const Objeto = OBJETOS[id];
  return Objeto ? <Objeto tiempo={tiempo} /> : null;
}
