import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import { cuarto, partidaDe, pasoDe } from '../../escena/ayudas';
import { Extras } from '../../escena/extras';
import type { Leer } from '../../escena/comunes';
import { RETADO, SALTA } from '../../escena/poses';
import { useMinis } from '../../estado';
import { ARCHIVADOR, CABLE, SALON, cargaPara, pega } from './motor';
import type { Trampas } from './motor';

const TARIMA = { y: 1.1, z: -SALON.z - 1.15 };
const salon = (o: Obra) => {
  cuarto(o, 8, -SALON.z - 2.6, '#4d566b');
  for (let x = -4; x < 4; x++)
    for (let z = -2; z < 3; z++)
      o.caja(
        [(x + 0.5) * (SALON.x / 4), 0.005, z * (SALON.z / 2.5)],
        [SALON.x / 4 - 0.03, 0.02, SALON.z / 2.5 - 0.03],
        (x + z) % 2 ? '#8c97ad' : '#7d889f',
      );
  for (const s of [-1, 1]) {
    o.bloque([s * (SALON.x + 0.1), 0, 0], [0.18, 0.7, SALON.z * 2 + 0.4], '#3a4258');
    o.bloque([0, 0, s * (SALON.z + 0.1)], [SALON.x * 2 + 0.4, s > 0 ? 0.22 : 0.7, 0.18], '#3a4258');
  }
  // Desde acá arriba tira el malo.
  o.bloque([0, 0, TARIMA.z], [3.4, TARIMA.y, 1.3], '#7a1f2b');
  o.bloque([0, TARIMA.y, TARIMA.z + 0.55], [3.4, 0.08, 0.12], '#ffc83a');
};

const leer: Leer<Trampas> = (s, i, t) => {
  if (i === s.malo) {
    const tira = s.trampas.some((x) => x.hace < 12);
    return {
      x: 0,
      y: TARIMA.y,
      z: TARIMA.z,
      rumbo: 0,
      aro: null,
      ...(s.fase === 'fin' && s.puestos![i] === 1
        ? { rumbo: 0, pose: {}, festeja: true }
        : { pose: poseEscena(tira ? 'point' : 'shout', t) }),
    };
  }
  const c = s.gente[i]!;
  const base = { x: c.x, y: c.y, z: c.z, rumbo: c.rumbo };
  if (c.afuera !== null) {
    const hace = s.tick - c.afuera;
    return hace < 100
      ? {
          ...base,
          pose: poseEscena('ko', t),
          caida: 14,
          aro: null,
          visible: hace < 60 || hace % 8 < 4,
        }
      : null;
  }
  if (s.fase === 'fin')
    return s.puestos![i] === 1
      ? { ...base, rumbo: 0, pose: {}, festeja: true }
      : { ...base, rumbo: 0, pose: RETADO };
  if (c.tumbado > 0)
    return { ...base, pose: poseEscena('ko', t), caida: 16, destello: c.tumbado > 26 ? 1 : 0 };
  const titila = c.aSalvo > 0 && c.aSalvo % 10 < 4;
  return { ...base, pose: c.y > 0.05 ? SALTA : pasoDe(c, t), visible: !titila };
};

/** La mira del malo: se ve en el piso, así los demás saben por dónde anda. */
function Mira() {
  const grupo = useRef<Group>(null);
  const malo = useMinis((s) => (s.partida as Trampas | null)?.malo ?? 0);
  const color = useMinis((s) => s.participantes[malo]?.color ?? '#ffffff');
  useFrame(({ clock }) => {
    const s = partidaDe<Trampas>();
    const { current: g } = grupo;
    if (!s || !g) return;
    const c = s.gente[s.malo]!;
    g.visible = s.fase !== 'fin';
    g.position.set(c.x, 0.045, c.z);
    g.rotation.y = clock.elapsedTime * 1.5;
    // Cargando se achica: cuando está grande, puede tirar.
    g.scale.setScalar(1 - (s.espera.archivador / cargaPara(s.gente.length)) * 0.45);
  });
  return (
    <group ref={grupo}>
      <mesh rotation-x={-Math.PI / 2} renderOrder={2}>
        <ringGeometry args={[ARCHIVADOR.radio - 0.14, ARCHIVADOR.radio, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} depthWrite={false} />
      </mesh>
      {[0, 1].map((k) => (
        <mesh key={k} rotation-x={-Math.PI / 2} rotation-z={(k * Math.PI) / 2} renderOrder={2}>
          <planeGeometry args={[0.6, 0.09]} />
          <meshBasicMaterial color={color} transparent opacity={0.95} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

const mueble = (o: Obra) => {
  o.bloque([0, 0, 0], [1.25, 1.5, 0.95], '#8f979f');
  for (let k = 0; k < 3; k++) {
    o.caja([0, 0.28 + k * 0.48, 0.48], [1.1, 0.42, 0.04], '#a9b1ba');
    o.caja([0, 0.34 + k * 0.48, 0.52], [0.36, 0.06, 0.05], '#3a3d46');
  }
};
/** Cuántas puede haber a la vez en el piso y cayendo. */
const JUNTAS = 5;

function Caida({ cual }: { cual: number }) {
  const cosa = useRef<Group>(null);
  const sombra = useRef<Mesh>(null);
  useFrame(() => {
    const s = partidaDe<Trampas>();
    const t = s?.trampas.filter((x) => x.tipo === 'archivador')[cual];
    if (!cosa.current || !sombra.current) return;
    cosa.current.visible = sombra.current.visible = !!t;
    if (!t) return;
    const falta = Math.max(0, 1 - t.hace / ARCHIVADOR.cae);
    const despues = Math.max(0, t.hace - ARCHIVADOR.cae - ARCHIVADOR.queda * 0.6);
    cosa.current.position.set(t.x, falta * falta * 14 - despues * 0.11, t.z);
    cosa.current.rotation.set(0, t.x * 3 + falta * 2, falta * 0.5);
    sombra.current.position.set(t.x, 0.04, t.z);
    sombra.current.scale.setScalar(0.35 + (1 - falta) * 0.65);
    (sombra.current.material as MeshBasicMaterial).opacity =
      falta > 0 ? 0.25 + (1 - falta) * 0.45 : 0;
  });
  return (
    <>
      <group ref={cosa} visible={false}>
        <Decorado armar={mueble} />
      </group>
      <mesh ref={sombra} rotation-x={-Math.PI / 2} visible={false} renderOrder={1}>
        <circleGeometry args={[ARCHIVADOR.radio, 36]} />
        <meshBasicMaterial color="#d01818" transparent depthWrite={false} />
      </mesh>
    </>
  );
}

function Cable() {
  const grupo = useRef<Group>(null);
  const franja = useRef<MeshBasicMaterial>(null);
  const rayos = useRef<Group>(null);
  useFrame(({ clock }) => {
    const s = partidaDe<Trampas>();
    const t = s?.trampas.find((x) => x.tipo === 'cable');
    if (!grupo.current || !franja.current || !rayos.current) return;
    grupo.current.visible = !!t;
    if (!t) return;
    grupo.current.position.z = t.z;
    const prendido = pega(t);
    const titila = Math.floor(t.hace / 6) % 2;
    franja.current.color.set(prendido ? '#d8f4ff' : '#ffd23f');
    franja.current.opacity = prendido ? 0.95 : 0.25 + titila * 0.35 * (t.hace / CABLE.avisa);
    rayos.current.visible = prendido;
    rayos.current.children.forEach((r, k) => {
      r.position.y = 0.15 + Math.abs(Math.sin(clock.elapsedTime * 50 + k * 2)) * 0.25;
      r.rotation.z = Math.sin(clock.elapsedTime * 70 + k) * 0.9;
    });
  });
  return (
    <group ref={grupo} visible={false}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.035} renderOrder={1}>
        <planeGeometry args={[SALON.x * 2, CABLE.medio * 2]} />
        <meshBasicMaterial ref={franja} transparent depthWrite={false} />
      </mesh>
      <group ref={rayos}>
        {Array.from({ length: 16 }, (_, k) => (
          <mesh key={k} position-x={(k - 7.5) * (SALON.x / 8)}>
            <boxGeometry args={[0.7, 0.05, 0.05]} />
            <meshBasicMaterial color="#9fe4ff" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function EscenaDeTrampas() {
  return (
    <>
      <Decorado armar={salon} />
      <Mira />
      {Array.from({ length: JUNTAS }, (_, k) => (
        <Caida key={k} cual={k} />
      ))}
      <Cable />
      <Gente leer={leer} />
      <Extras />
      <Efectos<Trampas>
        donde={(s, i) => (i === s.malo ? { x: 0, y: TARIMA.y, z: TARIMA.z } : s.gente[i]!)}
      />
      <Camara centro={[0, 0, -0.7]} medioX={SALON.x} medioZ={SALON.z + 1} grados={52} />
    </>
  );
}
