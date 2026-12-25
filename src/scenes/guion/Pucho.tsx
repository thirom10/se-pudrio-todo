/**
 * Lo de Workill: el cigarrillo (en la boca, en la mano o volando), el encendedor, la bocanada de una
 * pitada larga, la lata de birra y la espuma que le queda en la cabeza al otro.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CanvasTexture,
  Color,
  CylinderGeometry,
  Object3D,
  SRGBColorSpace,
  SphereGeometry,
} from 'three';
import type { Group, InstancedMesh, MeshBasicMaterial } from 'three';
import { bloque, unir } from '../geometria';
import { dedos } from './dedos';
import { useDesdeQueAparece } from './aparicion';
import { ChorroCerveza } from './Barril';
import { Humo } from './humo';
import type { PropsModelo } from './modelo';
import { azar } from './pedazos';

const ACOSTADO = [Math.PI / 2, 0, 0] as const;
const BRASA = new Color('#ff5a1f');
const guia = new Object3D();

/** Sale hacia +z desde donde se lo sostiene; `apagado` es antes de prenderlo. */
function Pucho({ apagado }: { apagado: boolean }) {
  const brasa = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    // Respira: más viva y más apagada.
    const k = 0.75 + Math.sin(clock.elapsedTime * 3.1) * 0.25;
    brasa.current?.color.copy(BRASA).multiplyScalar(0.6 + k * 0.6);
  });
  return (
    <group rotation-x={0.14}>
      <mesh position-z={0.052} rotation={ACOSTADO}>
        <cylinderGeometry args={[0.0092, 0.0092, 0.08, 12]} />
        <meshLambertMaterial color="#f6f3ec" emissive="#4e4b45" />
      </mesh>
      <mesh position-z={0.004} rotation={ACOSTADO}>
        <cylinderGeometry args={[0.0096, 0.0096, 0.032, 12]} />
        <meshLambertMaterial color="#d08a3e" />
      </mesh>
      {!apagado && (
        <>
          <mesh position-z={0.097} rotation={ACOSTADO}>
            <cylinderGeometry args={[0.0085, 0.0096, 0.014, 12]} />
            <meshBasicMaterial ref={brasa} />
          </mesh>
          <group position-z={0.104}>
            <Humo
              cuantas={12}
              color="#e8e8ea"
              opacidad={0.24}
              vida={1.6}
              tam={[0.01, 0.062]}
              sube={0.24}
              abre={0.05}
              derecho
            />
          </group>
        </>
      )}
    </group>
  );
}
export const Cigarrillo = () => <Pucho apagado={false} />;
export const CigarrilloApagado = () => <Pucho apagado />;

/** El tufo del eructo: sale verdoso y a presión. */
export function Tufo() {
  return (
    <Humo
      cuantas={40}
      color="#a9b85c"
      opacidad={0.34}
      vida={1.15}
      tam={[0.05, 0.27]}
      adelante={1.5}
      sube={0.06}
      abre={0.42}
      rafaga={1.25}
      semilla={9}
    />
  );
}

export function Bocanada() {
  return (
    <Humo
      cuantas={30}
      color="#eceef0"
      opacidad={0.3}
      vida={2.1}
      tam={[0.05, 0.36]}
      adelante={0.55}
      sube={0.12}
      abre={0.34}
      rafaga={0.9}
    />
  );
}

/** Encendedor en el puño, con la llamita que tarda un toque en prender. */
export function Encendedor() {
  const todo = useRef<Group>(null);
  const llama = useRef<Group>(null);
  const desde = useDesdeQueAparece(true);
  useFrame(({ clock }) => {
    const t = desde(todo.current, clock.elapsedTime);
    if (t === null || !llama.current) return;
    const k = Math.min(1, Math.max(0, (t - 0.25) * 9));
    llama.current.scale.set(
      k * (1 + Math.sin(t * 27) * 0.1),
      k * (1 + Math.sin(t * 19 + 1) * 0.16),
      k,
    );
  });
  return (
    <group ref={todo} position={[0, 0.02, 0.075]}>
      <mesh>
        <boxGeometry args={[0.032, 0.07, 0.02]} />
        <meshLambertMaterial color="#c3252c" emissive="#3a080a" />
      </mesh>
      <mesh position-y={0.044}>
        <boxGeometry args={[0.03, 0.02, 0.018]} />
        <meshLambertMaterial color="#b9bdc2" />
      </mesh>
      <group ref={llama} position-y={0.056}>
        <mesh position-y={0.026} scale={[1, 2.1, 1]}>
          <sphereGeometry args={[0.0135, 12, 10]} />
          <meshBasicMaterial color="#ffb020" />
        </mesh>
        <mesh position-y={0.019} scale={[1, 1.7, 1]}>
          <sphereGeometry args={[0.009, 10, 8]} />
          <meshBasicMaterial color="#fff3c4" />
        </mesh>
      </group>
    </group>
  );
}

let etiqueta: CanvasTexture | null = null;
function pintada(): CanvasTexture {
  if (etiqueta) return etiqueta;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#f2ede0';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#b3202a';
    g.fillRect(0, 0, 512, 34);
    g.fillRect(0, 222, 512, 34);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const x of [128, 384]) {
      g.fillStyle = '#c8982f';
      g.beginPath();
      g.arc(x, 128, 84, 0, 7);
      g.fill();
      g.fillStyle = '#b3202a';
      g.beginPath();
      g.arc(x, 128, 76, 0, 7);
      g.fill();
      g.fillStyle = '#fff6df';
      g.font = '900 50px Impact, "Arial Black", sans-serif';
      g.fillText('BIRRA', x, 122);
      g.font = '700 17px Georgia, serif';
      g.fillText('LATÓN', x, 162);
    }
  }
  etiqueta = new CanvasTexture(c);
  etiqueta.colorSpace = SRGBColorSpace;
  return etiqueta;
}

const ALTO = 0.2;
const RADIO = 0.042;
export function Lata({ roto, enMano, colores }: PropsModelo) {
  const tapas = unir('laton', () => [
    { g: new CylinderGeometry(RADIO * 0.82, RADIO, 0.012, 20), pos: [0, ALTO / 2 + 0.005, 0] },
    { g: new CylinderGeometry(RADIO, RADIO * 0.82, 0.012, 20), pos: [0, -ALTO / 2 - 0.005, 0] },
    { g: bloque(0.016, 0.004, 0.026, 0.0015), pos: [0, ALTO / 2 + 0.013, 0.006] },
  ]);
  return (
    // Rota: aplastada, tirada en el piso.
    <group
      scale={roto ? [1.35, 0.32, 1.25] : 1}
      rotation={roto ? [0.12, 0.4, 0] : [0, 0, 0]}
      position={[0, roto ? 0.03 : 0, enMano ? 0.034 : 0]}
    >
      {enMano && (
        <mesh geometry={dedos()} castShadow>
          <meshLambertMaterial color={colores?.piel ?? '#c98f6b'} />
        </mesh>
      )}
      <group position-y={roto ? 0 : 0.035}>
        <mesh castShadow>
          <cylinderGeometry args={[RADIO, RADIO, ALTO, 20, 1, true]} />
          <meshLambertMaterial map={pintada()} />
        </mesh>
        <mesh geometry={tapas}>
          <meshLambertMaterial color="#c4c8cd" />
        </mesh>
      </group>
    </group>
  );
}

/** La lata volcada justo arriba de la cabeza. */
export function ChorroDeLata() {
  return (
    <group position={[0, 0.36, 0.03]} scale={[1, 1.5, 1]}>
      <ChorroCerveza />
    </group>
  );
}

const COPOS = 34;
/** Espuma que se le junta en la cabeza y le chorrea por la cara y los hombros. */
export function Espuma() {
  const todo = useRef<Group>(null);
  const malla = useRef<InstancedMesh>(null);
  const desde = useDesdeQueAparece(true);
  const r = azar(18);
  const copos = Array.from({ length: COPOS }, (_, i) => {
    const a = (i / COPOS) * Math.PI * 2 * 5;
    const arriba = i < 16;
    return {
      x: Math.cos(a) * (arriba ? 0.04 + r() * 0.09 : 0.14 + r() * 0.03),
      y: arriba ? 0.02 + r() * 0.03 : -0.03 - r() * 0.05,
      z: Math.sin(a) * (arriba ? 0.04 + r() * 0.09 : 0.15 + r() * 0.03),
      cae: arriba ? 0 : 0.1 + r() * 0.5,
      tam: 0.028 + r() * 0.022,
      sale: r() * 0.7,
    };
  });
  useFrame(({ clock }) => {
    const t = desde(todo.current, clock.elapsedTime);
    const m = malla.current;
    if (t === null || !m) return;
    copos.forEach((c, i) => {
      const k = Math.min(1, Math.max(0, (t - c.sale) * 2.4));
      const baja = c.cae * Math.min(1, Math.max(0, (t - c.sale) * 0.45));
      guia.position.set(c.x * (1 + baja * 0.5), c.y - baja, c.z * (1 + baja * 0.5));
      guia.scale.setScalar(c.tam * k * (1 - baja * 0.5));
      guia.updateMatrix();
      m.setMatrixAt(i, guia.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  const geo = unir('copo', () => [{ g: new SphereGeometry(1, 12, 9), pos: [0, 0, 0] }]);
  return (
    <group ref={todo}>
      <instancedMesh ref={malla} args={[geo, undefined, COPOS]} frustumCulled={false}>
        <meshLambertMaterial color="#fff4d6" emissive="#6b6248" />
      </instancedMesh>
    </group>
  );
}
