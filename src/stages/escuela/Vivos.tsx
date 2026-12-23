/**
 * Lo que se mueve en la vereda: el perro, la bandera, el pasacalle, las palomas y lo suelto del piso.
 * Con los golpes que hacen temblar todo reacciona cada uno a su manera, leyendo `sismo.ts`.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, Color, CylinderGeometry, DoubleSide, Object3D, PlaneGeometry } from 'three';
import type { BufferGeometry, Group, InstancedMesh, Mesh } from 'three';
import { Fundido } from '../../scenes/Fundido';
import { bloque, unir } from '../../scenes/geometria';
import { azar } from '../../scenes/guion/pedazos';
import { leerSismo, saltoPorOnda } from '../../scenes/sismo';
import type { Sismo } from '../../scenes/sismo';
import type { V3 } from '../../scenes/encuadres';
import { DESCANSO } from './Edificio';
import { atlas, planoDe } from './atlas';

const PELO = '#c4a373';
const PELO_CLARO = '#d9c096';
const PELO_OSCURO = '#8d6e47';

/** El perro de la foto, echado al lado de la columna. No se inmuta por nada, salvo un gancho. */
function Perro({ pos, giro }: { pos: V3; giro: number }) {
  const cuerpo = useRef<Group>(null);
  const cabeza = useRef<Group>(null);
  const cola = useRef<Group>(null);
  const susto = useRef(0);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const s = leerSismo();
    // Se despierta de golpe y se vuelve a dormir de a poco.
    if (s.fuerza > 0.25) susto.current = 1;
    else susto.current = Math.max(0, susto.current - dt * 0.35);
    const k = Math.min(1, susto.current * 2.5);
    if (cuerpo.current) {
      cuerpo.current.position.y = saltoPorOnda(s, pos[0], pos[2]).y * 0.7;
      cuerpo.current.scale.y = 1 + Math.sin(t * 1.9) * 0.022;
    }
    if (cabeza.current) {
      cabeza.current.position.y = 0.2 + k * 0.17;
      cabeza.current.rotation.set(0.16 - k * 0.3, k * Math.sin(t * 2.2) * 0.5, 0);
    }
    if (cola.current) cola.current.rotation.y = Math.sin(t * (1.2 + k * 9)) * (0.12 + k * 0.4);
  });
  return (
    <group position={pos} rotation-y={giro}>
      <group ref={cuerpo}>
        <Fundido>
          <mesh geometry={bloque(0.66, 0.27, 0.36, 0.11)} position={[-0.04, 0.15, 0]} castShadow>
            <meshLambertMaterial color={PELO} />
          </mesh>
          <mesh geometry={bloque(0.32, 0.3, 0.4, 0.12)} position={[-0.26, 0.16, 0.02]} castShadow>
            <meshLambertMaterial color={PELO} />
          </mesh>
          <mesh geometry={bloque(0.3, 0.3, 0.32, 0.11)} position={[0.22, 0.18, 0]} castShadow>
            <meshLambertMaterial color={PELO_CLARO} />
          </mesh>
          {/* Lomo despeinado */}
          {[-0.34, -0.2, -0.06, 0.08, 0.2].map((x, i) => (
            <mesh
              key={x}
              geometry={bloque(0.15, 0.09, 0.22, 0.03)}
              position={[x, 0.3 - (i % 2) * 0.015, (i % 2 ? 1 : -1) * 0.05]}
              rotation={[0, 0.3 * (i % 2 ? 1 : -1), 0.28]}
            >
              <meshLambertMaterial color={i % 2 ? PELO_OSCURO : PELO} />
            </mesh>
          ))}
          {[-0.12, 0.12].map((z) => (
            <mesh key={z} geometry={bloque(0.32, 0.09, 0.1, 0.035)} position={[0.42, 0.05, z]}>
              <meshLambertMaterial color={PELO_CLARO} />
            </mesh>
          ))}
          <mesh geometry={bloque(0.26, 0.09, 0.11, 0.035)} position={[-0.12, 0.05, 0.22]}>
            <meshLambertMaterial color={PELO_CLARO} />
          </mesh>
        </Fundido>
        <group ref={cola} position={[-0.4, 0.09, 0]}>
          <mesh geometry={bloque(0.34, 0.09, 0.1, 0.04)} position={[-0.15, 0, 0]} castShadow>
            <meshLambertMaterial color={PELO_OSCURO} />
          </mesh>
        </group>
        <group ref={cabeza} position={[0.42, 0.2, 0]}>
          <Fundido>
            <mesh geometry={bloque(0.24, 0.23, 0.25, 0.07)} castShadow>
              <meshLambertMaterial color={PELO} />
            </mesh>
            <mesh geometry={bloque(0.17, 0.11, 0.13, 0.035)} position={[0.17, -0.04, 0]} castShadow>
              <meshLambertMaterial color={PELO_CLARO} />
            </mesh>
            <mesh geometry={bloque(0.05, 0.05, 0.07, 0.02)} position={[0.26, -0.005, 0]}>
              <meshLambertMaterial color="#1c1815" />
            </mesh>
            {[-0.07, 0.07].map((z) => (
              <mesh key={z} position={[0.121, 0.04, z]}>
                <boxGeometry args={[0.012, 0.02, 0.04]} />
                <meshLambertMaterial color="#1c1815" />
              </mesh>
            ))}
            {[-1, 1].map((l) => (
              <mesh
                key={l}
                geometry={bloque(0.11, 0.2, 0.05, 0.02)}
                position={[-0.02, 0.01, l * 0.145]}
                rotation-x={-l * 0.2}
              >
                <meshLambertMaterial color={PELO_OSCURO} />
              </mesh>
            ))}
            <mesh geometry={bloque(0.17, 0.07, 0.2, 0.03)} position={[0.02, 0.12, 0]}>
              <meshLambertMaterial color={PELO_OSCURO} />
            </mesh>
          </Fundido>
        </group>
      </group>
    </group>
  );
}

/** Tela colgada: ondea sola y más fuerte cuando pasa un temblor. */
function Tela({
  dibujo,
  pos,
  tam,
  amplitud,
  fijo,
}: {
  dibujo: 'bandera' | 'pasacalle';
  pos: V3;
  tam: readonly [number, number];
  amplitud: number;
  /** De dónde está agarrada: el mástil (izquierda) o el borde de arriba. */
  fijo: 'izquierda' | 'arriba';
}) {
  const malla = useRef<Mesh>(null);
  const [ancho, alto] = tam;
  const geometria = useMemo(() => planoDe(dibujo, ancho, alto, 14), [dibujo, ancho, alto]);
  useEffect(() => () => geometria.dispose(), [geometria]);
  useFrame(({ clock }) => {
    const g = malla.current?.geometry;
    if (!g) return;
    const t = clock.elapsedTime;
    const extra = 1 + Math.min(1.5, leerSismo().fuerza) * 2.2;
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / ancho + 0.5;
      const y = 0.5 - p.getY(i) / alto;
      const suelto = fijo === 'izquierda' ? x : y * (0.35 + 0.65 * Math.sin(x * Math.PI));
      p.setZ(
        i,
        Math.sin(x * 8 - t * (fijo === 'izquierda' ? 4.6 : 2) + y) * amplitud * suelto * extra,
      );
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
  });
  return (
    <mesh ref={malla} geometry={geometria} position={pos} frustumCulled={false}>
      <meshLambertMaterial map={atlas().textura} side={DoubleSide} />
    </mesh>
  );
}

const pieza = new Object3D();

interface Suelto {
  x: number;
  z: number;
  giro: number;
  escala: number;
  color?: string;
  piso: number;
}

/** Cosas iguales tiradas en el piso: la onda las levanta cuando les pasa por abajo. */
function Sueltos({
  lista,
  geometria,
  acomodar,
  calcomania = false,
}: {
  lista: readonly Suelto[];
  geometria: BufferGeometry;
  acomodar: (o: Object3D, s: Suelto, i: number, sismo: Sismo) => void;
  /** Con el dibujo del atlas en vez de color liso. */
  calcomania?: boolean;
}) {
  const malla = useRef<InstancedMesh>(null);
  const volando = useRef(false);
  useLayoutEffect(() => {
    const m = malla.current;
    if (!m) return;
    const color = new Color();
    lista.forEach((s, i) => {
      acomodar(pieza, s, i, leerSismo());
      pieza.scale.setScalar(s.escala);
      pieza.updateMatrix();
      m.setMatrixAt(i, pieza.matrix);
      if (s.color) m.setColorAt(i, color.set(s.color));
    });
    m.instanceMatrix.needsUpdate = true;
  }, [lista, acomodar]);
  useFrame(() => {
    const sismo = leerSismo();
    const m = malla.current;
    if (!m || (sismo.onda <= 0 && !volando.current)) return;
    volando.current = sismo.onda > 0;
    lista.forEach((s, i) => {
      acomodar(pieza, s, i, sismo);
      pieza.scale.setScalar(s.escala);
      pieza.updateMatrix();
      m.setMatrixAt(i, pieza.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={malla}
      args={[geometria, undefined, lista.length]}
      receiveShadow
      frustumCulled={false}
    >
      {calcomania ? (
        <meshLambertMaterial map={atlas().textura} side={DoubleSide} />
      ) : (
        <meshLambertMaterial side={DoubleSide} />
      )}
    </instancedMesh>
  );
}

const PETALOS: readonly Suelto[] = (() => {
  const r = azar(61);
  const tonos = ['#9a7fd0', '#b39be0', '#7f66b5', '#c9b6ea'];
  return Array.from({ length: 150 }, (_, i) => ({
    x: (r() - 0.5) * 24,
    z: i % 3 ? -0.7 - r() * 2.4 : 0.9 + r() * 4.6,
    giro: r() * Math.PI,
    escala: 0.7 + r() * 0.8,
    color: tonos[i % tonos.length]!,
    piso: 0.008 + (i % 9) * 0.0006,
  }));
})();

const EXAMENES: readonly Suelto[] = (() => {
  const r = azar(23);
  return Array.from({ length: 22 }, (_, i) => ({
    x: (r() - 0.5) * 12,
    z: i % 4 ? -0.9 - r() * 2.1 : 1.1 + r() * 0.8,
    giro: r() * Math.PI * 2,
    escala: 1,
    piso: 0.014 + i * 0.0005,
  }));
})();

/** Palomas en el borde del alero, en los escalones y sobre el cordón curvo. */
const PALOMAS: readonly Suelto[] = [
  { x: 5.2, z: -4.95, piso: 7.1, giro: 0.4 },
  { x: 5.7, z: -4.98, piso: 7.1, giro: -0.9 },
  { x: 8.3, z: -4.94, piso: 7.1, giro: 2.2 },
  { x: -5.1, z: -3.75, piso: 0.14, giro: 0.7 },
  { x: -4.55, z: -4.15, piso: 0.28, giro: -1.8 },
  { x: 7.1, z: -3.15, piso: DESCANSO, giro: 2.6 },
  { x: -12.4, z: -5.62, piso: 7.1, giro: -0.3 },
].map((p, i) => ({ ...p, escala: 1, color: i % 3 ? '#8d95a3' : '#c9c5bc' }));

const petalo = (o: Object3D, s: Suelto, _i: number, sismo: Sismo) => {
  const { y, k } = saltoPorOnda(sismo, s.x, s.z);
  o.position.set(s.x, s.piso + y * 1.5, s.z);
  o.rotation.set(-Math.PI / 2 + k * Math.PI * 4, k * Math.sin(k * 14), s.giro + k * 3);
};
const examen = (o: Object3D, s: Suelto, _i: number, sismo: Sismo) => {
  const { y, k } = saltoPorOnda(sismo, s.x, s.z);
  o.position.set(s.x, s.piso + y, s.z);
  o.rotation.set(-Math.PI / 2 + k * Math.PI * 2, k * Math.sin(k * 9) * 0.7, s.giro);
};
const paloma = (o: Object3D, s: Suelto, i: number, sismo: Sismo) => {
  // Las de arriba también se enteran: se mide en el piso, abajo de cada una.
  const { y, k } = saltoPorOnda(sismo, s.x, s.z);
  o.position.set(s.x, s.piso + y * 1.8, s.z);
  o.rotation.set(0, s.giro + k * Math.PI * 2 * (i % 2 ? 1 : -1), Math.sin(k * 22) * 0.35 * (1 - k));
};

const formaPaloma = () =>
  unir('escuela-paloma', () => [
    { g: new BoxGeometry(0.2, 0.11, 0.1), pos: [0, 0.12, 0], rot: [0, 0, 0.25] },
    { g: new BoxGeometry(0.12, 0.03, 0.08), pos: [-0.14, 0.08, 0], rot: [0, 0, 0.3] },
    { g: new BoxGeometry(0.07, 0.08, 0.065), pos: [0.1, 0.21, 0] },
    { g: new BoxGeometry(0.05, 0.02, 0.02), pos: [0.155, 0.205, 0] },
    { g: new BoxGeometry(0.012, 0.07, 0.012), pos: [0.01, 0.035, 0.025] },
    { g: new BoxGeometry(0.012, 0.07, 0.012), pos: [0.01, 0.035, -0.025] },
  ]);

/** Mástil arriba del cordón curvo, a la derecha. */
const MASTIL: V3 = [9.4, DESCANSO, -2.7];

export function Vivos({ sueltos }: { sueltos: boolean }) {
  const hojaPetalo = useMemo(() => new PlaneGeometry(0.085, 0.055), []);
  const hojaExamen = useMemo(() => planoDe('examen', 0.21, 0.297), []);
  useEffect(
    () => () => {
      hojaPetalo.dispose();
      hojaExamen.dispose();
    },
    [hojaPetalo, hojaExamen],
  );
  const mastil = unir('escuela-mastil', () => [
    { g: new CylinderGeometry(0.035, 0.055, 6.4, 10), pos: [0, 3.2, 0] },
    { g: new CylinderGeometry(0.3, 0.36, 0.3, 14), pos: [0, 0.15, 0] },
    { g: new CylinderGeometry(0.07, 0.07, 0.08, 10), pos: [0, 6.42, 0] },
  ]);
  return (
    <>
      <mesh geometry={mastil} position={MASTIL} castShadow>
        <meshLambertMaterial color="#c9ccce" />
      </mesh>
      <Tela
        dibujo="bandera"
        pos={[MASTIL[0] + 0.83, MASTIL[1] + 5.72, MASTIL[2]]}
        tam={[1.6, 1]}
        amplitud={0.16}
        fijo="izquierda"
      />
      <Tela
        dibujo="pasacalle"
        pos={[6.5, 4.75, -4.86]}
        tam={[5, 1.25]}
        amplitud={0.09}
        fijo="arriba"
      />
      <Perro pos={[5.3, DESCANSO, -4.35]} giro={-0.8} />
      <Sueltos lista={PETALOS} geometria={hojaPetalo} acomodar={petalo} />
      {sueltos && <Sueltos lista={EXAMENES} geometria={hojaExamen} acomodar={examen} calcomania />}
      <Sueltos lista={PALOMAS} geometria={formaPaloma()} acomodar={paloma} />
    </>
  );
}
