/**
 * Los dos fisuras del kiosco: uno sentado con una botella cortada y otro parado fumando, los dos con
 * gorra y campera truchas. Son inventados. Toman, pitan y miran la pelea; con los golpes que hacen
 * temblar todo se pegan un susto.
 */
import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, CylinderGeometry, Object3D } from 'three';
import type { BufferGeometry, Group, InstancedMesh } from 'three';
import { Fundido } from '../../scenes/Fundido';
import { bloque, torso, tramo, unaVez } from '../../scenes/geometria';
import { leerSismo } from '../../scenes/sismo';
import type { V3 } from '../../scenes/encuadres';
import { Pintado } from './Pintado';
import type { Plano } from './Pintado';

/** Bloque de cantos redondeados; las piezas finitas van rectas, que de lejos es igual y pesa nada. */
function pieza(w: number, h: number, d: number, r: number): BufferGeometry {
  if (Math.min(w, h, d) >= 0.045) return bloque(w, h, d, r);
  return unaVez(`p${w}|${h}|${d}`, () => new BoxGeometry(w, h, d));
}

interface Aspecto {
  piel: string;
  campera: string;
  detalle: string;
  pantalon: string;
  gorra: string;
  barba: string;
  /** Ancho del torso. */
  ancho: number;
}

const SENTADO: Aspecto = {
  piel: '#c98f68',
  campera: '#23262d',
  detalle: '#d8d6cf',
  pantalon: '#4a4f57',
  gorra: '#1b1d22',
  barba: '#2a211c',
  ancho: 0.44,
};
const PARADO: Aspecto = {
  piel: '#d9a47c',
  campera: '#2f4a7c',
  detalle: '#e0b23a',
  pantalon: '#2b2e35',
  gorra: '#a5282f',
  barba: '#6b4a30',
  ancho: 0.38,
};

const MARCA_GORRA: readonly Plano[] = [
  { dibujo: 'trucha', pos: [0, 0.3, 0.147], tam: [0.17, 0.09] },
];

function Parte({ g, pos, giro, color }: { g: BufferGeometry; pos: V3; giro?: V3; color: string }) {
  return (
    <mesh geometry={g} position={pos} rotation={giro ?? [0, 0, 0]} castShadow>
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

/** Cabeza con gorra (visera adelante), barba a medio crecer y ojos entrecerrados. */
function Cabeza({ a, fuma }: { a: Aspecto; fuma: boolean }) {
  return (
    <>
      <Fundido>
        <Parte g={pieza(0.25, 0.3, 0.25, 0.035)} pos={[0, 0.16, 0]} color={a.piel} />
        <Parte g={pieza(0.262, 0.11, 0.262, 0.03)} pos={[0, 0.045, 0.004]} color={a.barba} />
        <Parte g={pieza(0.11, 0.025, 0.02, 0.006)} pos={[0, 0.07, 0.133]} color="#8a4b40" />
        <Parte g={pieza(0.05, 0.075, 0.05, 0.014)} pos={[0, 0.135, 0.135]} color={a.piel} />
        {[-0.062, 0.062].map((x) => (
          <group key={x}>
            <Parte g={pieza(0.062, 0.026, 0.012, 0.004)} pos={[x, 0.185, 0.126]} color="#e8d9d4" />
            <Parte g={pieza(0.028, 0.024, 0.012, 0.004)} pos={[x, 0.183, 0.13]} color="#1c1512" />
            <Parte g={pieza(0.068, 0.016, 0.02, 0.005)} pos={[x, 0.2, 0.131]} color={a.piel} />
            {/* Ojeras */}
            <Parte g={pieza(0.06, 0.012, 0.012, 0.004)} pos={[x, 0.163, 0.126]} color="#8d5d52" />
            <Parte g={pieza(0.035, 0.07, 0.05, 0.012)} pos={[x * 2.14, 0.15, 0]} color={a.piel} />
          </group>
        ))}
        {/* Gorra */}
        <Parte g={pieza(0.275, 0.13, 0.275, 0.05)} pos={[0, 0.3, 0]} color={a.gorra} />
        <Parte
          g={pieza(0.24, 0.018, 0.17, 0.008)}
          pos={[0, 0.247, 0.2]}
          giro={[0.12, 0, 0]}
          color={a.gorra}
        />
        <Parte g={pieza(0.03, 0.02, 0.03, 0.008)} pos={[0, 0.37, 0]} color={a.detalle} />
        {fuma && (
          <Parte g={pieza(0.03, 0.012, 0.012, 0.004)} pos={[0.13, 0.215, 0.05]} color="#efe9da" />
        )}
      </Fundido>
      <Pintado planos={MARCA_GORRA} tipo="calco" />
    </>
  );
}

/** Torso con campera deportiva: cierre, cuello y una franja al costado de la manga. */
function Torso({ a, y }: { a: Aspecto; y: number }) {
  return (
    <>
      <Parte g={torso(a.ancho, 0.52, 0.25, 0.86)} pos={[0, y + 0.27, 0]} color={a.campera} />
      <Parte g={pieza(a.ancho * 0.9, 0.05, 0.25, 0.015)} pos={[0, y + 0.03, 0]} color={a.detalle} />
      <Parte g={pieza(0.018, 0.4, 0.012, 0.004)} pos={[0, y + 0.3, 0.128]} color={a.detalle} />
      <Parte g={pieza(0.17, 0.07, 0.17, 0.02)} pos={[0, y + 0.55, 0]} color={a.detalle} />
    </>
  );
}

/** Brazo doblado con lo que tenga en la mano, colgado del hombro (el origen). */
function Brazo({ a, doblez, children }: { a: Aspecto; doblez: number; children?: ReactNode }) {
  return (
    <>
      <Parte g={tramo(0.072, 0.06, 0.2)} pos={[0, -0.13, 0]} color={a.campera} />
      <group position-y={-0.27} rotation-x={-doblez}>
        <Parte g={tramo(0.062, 0.05, 0.16)} pos={[0, -0.11, 0]} color={a.campera} />
        <Parte g={pieza(0.13, 0.03, 0.13, 0.01)} pos={[0, -0.2, 0]} color={a.detalle} />
        <Parte g={pieza(0.085, 0.1, 0.085, 0.028)} pos={[0, -0.265, 0]} color={a.piel} />
        <group position={[0, -0.28, 0.04]}>{children}</group>
      </group>
    </>
  );
}

/** Botella de gaseosa cortada al medio: el vaso oficial del fernet. */
function BotellaCortada() {
  return (
    <group rotation-x={1.45}>
      <mesh position-y={0.04} geometry={CORTADA}>
        <meshLambertMaterial color="#6d8f7a" />
      </mesh>
      <mesh position-y={0.075} geometry={TRAGO}>
        <meshLambertMaterial color="#2a1710" />
      </mesh>
      <mesh position-y={0.135} geometry={ESPUMA}>
        <meshLambertMaterial color="#b08a5a" />
      </mesh>
    </group>
  );
}
const CORTADA = new CylinderGeometry(0.055, 0.05, 0.12, 12);
const TRAGO = new CylinderGeometry(0.058, 0.056, 0.1, 12);
const ESPUMA = new CylinderGeometry(0.056, 0.058, 0.02, 12);

function Cigarrillo() {
  return (
    <group position={[0.02, 0.0, 0.03]}>
      <Parte g={pieza(0.012, 0.012, 0.075, 0.004)} pos={[0, 0, 0.03]} color="#f1ede2" />
      <Parte g={pieza(0.013, 0.013, 0.016, 0.004)} pos={[0, 0, 0.074]} color="#e0561f" />
    </group>
  );
}

const zapatilla = (x: number, z: number) => (
  <group key={x} position={[x, 0, z]}>
    <Parte g={pieza(0.12, 0.08, 0.27, 0.03)} pos={[0, 0.06, 0.04]} color="#e6e3da" />
    <Parte g={pieza(0.125, 0.03, 0.28, 0.01)} pos={[0, 0.02, 0.04]} color="#b9b4a8" />
  </group>
);

const HUMO = 10;
const mota = new Object3D();

/** Humito que sube y se deshace. `boca` es de dónde sale. */
function Humo({ boca }: { boca: V3 }) {
  const malla = useRef<InstancedMesh>(null);
  useFrame(({ clock }) => {
    const m = malla.current;
    if (!m) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < HUMO; i++) {
      const k = (t * 0.22 + i / HUMO) % 1;
      mota.position.set(
        boca[0] + Math.sin(t * 0.8 + i * 2) * 0.09 * k,
        boca[1] + k * 0.95,
        boca[2] + k * 0.12,
      );
      mota.rotation.set(i, t * 0.4 + i, 0);
      // Crece y se achica: así se va sin tener que cambiar la transparencia de cada una.
      mota.scale.setScalar(0.062 * Math.sin(Math.PI * Math.min(1, k * 1.05)) + 0.001);
      mota.updateMatrix();
      m.setMatrixAt(i, mota.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={malla} args={[undefined, undefined, HUMO]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 1]} />
      <meshBasicMaterial color="#d9dadb" transparent opacity={0.34} depthWrite={false} />
    </instancedMesh>
  );
}

/** 0 mientras charla, 1 con la mano en la boca; cada `periodo` segundos. */
function trago(t: number, periodo: number, desfase: number): number {
  const k = ((t + desfase) % periodo) / periodo;
  return k > 0.4 ? 0 : Math.min(1, Math.sin((k / 0.4) * Math.PI) * 1.7);
}

function useFisura(periodo: number, desfase: number, abajo: number, arriba: number) {
  const cuerpo = useRef<Group>(null);
  const cabeza = useRef<Group>(null);
  const brazo = useRef<Group>(null);
  const susto = useRef(0);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime + desfase;
    const { fuerza } = leerSismo();
    susto.current = fuerza > 0.25 ? 1 : Math.max(0, susto.current - dt * 0.8);
    const s = susto.current;
    const k = trago(t, periodo, 0) * (1 - s);
    if (cuerpo.current) {
      cuerpo.current.position.y = Math.abs(Math.sin(t * 11)) * 0.07 * s;
      cuerpo.current.rotation.z = Math.sin(t * 0.9) * 0.018;
    }
    // Cabecea, mira la pelea y tira la cabeza para atrás cuando toma.
    cabeza.current?.rotation.set(
      0.1 * Math.sin(t * 0.7) - k * 0.28,
      Math.sin(t * 0.37) * 0.32 * (1 - k),
      Math.sin(t * 0.5) * 0.06,
    );
    if (brazo.current)
      brazo.current.rotation.x = -(abajo + (arriba - abajo) * Math.max(k, s * 0.8));
  });
  return { cuerpo, cabeza, brazo };
}

/** El sentado: asiento a 0,5 m, mirando para +z. */
export function FisuraSentado({ pos, giro }: { pos: V3; giro: number }) {
  const { cuerpo, cabeza, brazo } = useFisura(6.4, 1, 0.3, 1.12);
  const a = SENTADO;
  return (
    <group position={pos} rotation-y={giro}>
      <group ref={cuerpo}>
        <Fundido>
          <Torso a={a} y={0.52} />
          {[-0.12, 0.12].map((x) => (
            <group key={x}>
              <Parte
                g={tramo(0.095, 0.078, 0.34)}
                pos={[x * 1.2, 0.57, 0.22]}
                giro={[-Math.PI / 2, 0, 0]}
                color={a.pantalon}
              />
              <Parte
                g={tramo(0.078, 0.062, 0.34)}
                pos={[x * 1.35, 0.32, 0.44]}
                giro={[0.08, 0, 0]}
                color={a.pantalon}
              />
              {zapatilla(x * 1.35, 0.42)}
            </group>
          ))}
          {/* El otro brazo, apoyado en la rodilla */}
          <group position={[0.27, 0.99, 0]} rotation={[-0.62, 0, 0.12]}>
            <Brazo a={a} doblez={0.75} />
          </group>
        </Fundido>
        <group ref={brazo} position={[-0.27, 0.99, 0.02]}>
          <group rotation-y={0.35}>
            <Fundido>
              <Brazo a={a} doblez={1.35}>
                <BotellaCortada />
              </Brazo>
            </Fundido>
          </group>
        </group>
        <group ref={cabeza} position={[0, 1.13, 0.02]}>
          <Cabeza a={a} fuma={false} />
        </group>
      </group>
    </group>
  );
}

/** El parado: fuma con una mano y tiene una birra en la otra. */
export function FisuraParado({ pos, giro }: { pos: V3; giro: number }) {
  const { cuerpo, cabeza, brazo } = useFisura(5.2, 3.1, 0.25, 1.15);
  const a = PARADO;
  return (
    <group position={pos} rotation-y={giro}>
      <group ref={cuerpo}>
        <Fundido>
          <Torso a={a} y={0.9} />
          {[-1, 1].map((l) => (
            <group key={l}>
              <Parte
                g={tramo(0.088, 0.072, 0.38)}
                pos={[l * 0.1, 0.68, 0.01]}
                giro={[-0.05, 0, l * 0.04]}
                color={a.pantalon}
              />
              <Parte g={tramo(0.072, 0.058, 0.36)} pos={[l * 0.12, 0.28, 0]} color={a.pantalon} />
              {zapatilla(l * 0.13, 0)}
            </group>
          ))}
          <group position={[0.24, 1.37, 0]} rotation={[-0.12, 0, 0.16]}>
            <Brazo a={a} doblez={0.5}>
              <Parte
                g={pieza(0.075, 0.2, 0.075, 0.025)}
                pos={[0, -0.02, 0.02]}
                giro={[0.6, 0, 0]}
                color="#5a3a1c"
              />
              <Parte
                g={pieza(0.03, 0.11, 0.03, 0.01)}
                pos={[0, 0.1, 0.105]}
                giro={[0.6, 0, 0]}
                color="#5a3a1c"
              />
              <Parte
                g={pieza(0.079, 0.08, 0.079, 0.025)}
                pos={[0, -0.02, 0.02]}
                giro={[0.6, 0, 0]}
                color="#e6dcc0"
              />
            </Brazo>
          </group>
        </Fundido>
        <group ref={brazo} position={[-0.24, 1.37, 0.02]}>
          <group rotation-y={0.4}>
            <Fundido>
              <Brazo a={a} doblez={1.5}>
                <Cigarrillo />
              </Brazo>
            </Fundido>
          </group>
        </group>
        <group ref={cabeza} position={[0, 1.51, 0.02]}>
          <Cabeza a={a} fuma />
        </group>
        <Humo boca={[-0.05, 1.62, 0.24]} />
      </group>
    </group>
  );
}
