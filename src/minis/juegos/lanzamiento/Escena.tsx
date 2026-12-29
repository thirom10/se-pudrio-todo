import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import type { Pose } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente, Nombre } from '../../escena/comunes';
import type { Leer } from '../../escena/comunes';
import { cuarto, partidaDe } from '../../escena/ayudas';
import { useMinis } from '../../estado';
import { FRANJA, PISTA, anguloDe, fuerzaDe, metros } from './motor';
import type { Lanzamiento } from './motor';

const MEDIO = 4.3;
const oficina = (o: Obra) => {
  cuarto(o, 9, -MEDIO - 1, '#59654f');
  const [medio, largo] = [(PISTA.salida + PISTA.fin) / 2, PISTA.fin - PISTA.salida];
  o.caja([medio, 0.005, 0], [largo, 0.02, MEDIO * 2], '#6f7f63');
  // Una raya por metro, y más marcada cada cinco.
  for (let m = 1; m <= 16; m++)
    o.caja(
      [PISTA.salida + m, 0.018, 0],
      [m % 5 ? 0.025 : 0.09, 0.012, MEDIO * 2],
      m % 5 ? '#8c9c7e' : '#f2efe6',
    );
  o.caja([PISTA.salida + 0.45, 0.02, 0], [0.12, 0.02, MEDIO * 2], '#e5372f');
  // El tacho donde terminan los teclados que nadie quiere.
  o.bloque([PISTA.fin + 0.7, 0, 0], [0.5, 1.1, MEDIO * 2], '#3a3d46');
  for (let k = 0; k < 7; k++)
    o.caja([PISTA.fin + 0.65, 1.12, -3.6 + k * 1.2], [0.5, 0.06, 0.95], '#d8dee4', [0, k, 0.3]);
};
const teclado = (o: Obra) => {
  o.caja([0, 0.03, 0], [0.3, 0.06, 0.78], '#23262f');
  for (let f = 0; f < 3; f++)
    for (let c = 0; c < 8; c++)
      o.caja([-0.09 + f * 0.09, 0.075, -0.32 + c * 0.091], [0.07, 0.04, 0.072], '#e8e4da');
};
const flecha = (o: Obra) => {
  o.caja([0.55, 0, 0], [0.8, 0.09, 0.09], '#ffc83a');
  o.cono([1.08, 0, 0], 0.15, 0.32, '#ffc83a', 10, [0, 0, -Math.PI / 2]);
};

const CARGA: Pose = {
  lS: [-0.9, 0, 0.3],
  lE: [-0.4],
  rS: [-3.4, 0, -0.25],
  rE: [-1.1],
  torso: [-0.22],
  lH: [-0.5, 0, 0.1],
  lK: [0.5],
  rH: [0.35, 0, -0.1],
  rK: [0.3],
  gesto: 'furia',
};
const SUELTA: Pose = {
  ...CARGA,
  rS: [-1.1, 0, -0.1],
  rE: [-0.1],
  torso: [0.4],
  open: true,
  palmas: true,
};

const leer: Leer<Lanzamiento> = (s, i, t) => {
  const c = s.gente[i]!;
  const base = { x: c.x, z: c.z, rumbo: c.rumbo };
  if (s.fase === 'fin')
    return s.puestos![i] === 1
      ? { ...base, rumbo: 0, pose: {}, festeja: true }
      : { ...base, pose: poseEscena('stand', t) };
  if (c.teclado) {
    if (c.hace < 26) return { ...base, pose: SUELTA, rapidez: 46 };
    return { ...base, pose: poseEscena(c.premio ? 'win' : 'stand', t) };
  }
  return {
    ...base,
    pose: s.momento === 'apunta' && s.tirada >= 0 ? CARGA : poseEscena('stand', t),
  };
};

function Suyo({ i, color }: { i: number; color: string }) {
  const objeto = useRef<Group>(null);
  const punta = useRef<Group>(null);
  const cartel = useRef<Group>(null);
  const marca = useMinis((s) => {
    void s.cuadro;
    const m = (s.partida as Lanzamiento | null)?.gente[i]?.marca;
    return m == null || m === 0 ? '' : metros(m);
  });
  useFrame(() => {
    const s = partidaDe<Lanzamiento>();
    const c = s?.gente[i];
    if (!objeto.current || !punta.current || !cartel.current) return;
    const apunta = !!c && s!.momento === 'apunta' && s!.tirada >= 0 && s!.fase === 'juego';
    objeto.current.visible = !!c && (!!c.teclado || apunta);
    punta.current.visible = apunta && !c.teclado;
    cartel.current.visible = !!c?.teclado && marca !== '';
    if (!c) return;
    const k = c.teclado;
    if (k) {
      objeto.current.position.set(k.x, k.y + 0.03, c.z);
      objeto.current.rotation.set(0, k.y > 0.02 ? 0 : 0.3 * ((i % 3) - 1), -k.giro);
      cartel.current.position.set(k.x, 0.85, c.z);
    } else {
      objeto.current.position.set(c.x - 0.18, 2.15, c.z - 0.2);
      objeto.current.rotation.set(0, 0, 0.5);
    }
    const largo = c.carga > 0 ? 0.6 + fuerzaDe(c.carga) * 1.1 : c.prepara ? 1.15 : 0.9;
    punta.current.position.set(c.x + 0.45, 1.5, c.z);
    punta.current.rotation.z = (anguloDe(s!, c) * Math.PI) / 180;
    punta.current.scale.set(largo, 1, 1);
  });
  return (
    <>
      <group ref={objeto} visible={false}>
        <Decorado armar={teclado} />
      </group>
      <group ref={punta} visible={false}>
        <Decorado armar={flecha} />
      </group>
      <group ref={cartel} visible={false}>
        {marca && <Nombre texto={marca} color={color} />}
      </group>
    </>
  );
}

function Franja() {
  const malla = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const s = partidaDe<Lanzamiento>();
    const { current: m } = malla;
    if (!m) return;
    m.visible = !!s && s.tirada >= 0 && s.fase === 'juego';
    m.position.x = s?.franja ?? 0;
    m.scale.x = 1 + Math.sin(clock.elapsedTime * 5) * 0.04;
  });
  return (
    <mesh ref={malla} rotation-x={-Math.PI / 2} position-y={0.035} visible={false} renderOrder={1}>
      <planeGeometry args={[FRANJA.medio * 2, MEDIO * 2]} />
      <meshBasicMaterial color="#ffc83a" transparent opacity={0.6} depthWrite={false} />
    </mesh>
  );
}

export function EscenaDeLanzamiento() {
  const participantes = useMinis((s) => s.participantes);
  const carteles = useMemo(() => [5, 10, 15], []);
  return (
    <>
      <Decorado armar={oficina} />
      <Franja />
      <Gente leer={leer} />
      {participantes.map((p, i) => (
        <Suyo key={p.id} i={i} color={p.color} />
      ))}
      {carteles.map((m) => (
        <group key={m} position={[PISTA.salida + m, 0.35, -MEDIO - 0.3]}>
          <Nombre texto={`${m} m`} color="#f2efe6" />
        </group>
      ))}
      <Efectos<Lanzamiento> donde={(s, i) => s.gente[i]!} />
      <Camara centro={[0.4, 0.3, 0]} medioX={8.7} medioZ={MEDIO} grados={36} />
    </>
  );
}
