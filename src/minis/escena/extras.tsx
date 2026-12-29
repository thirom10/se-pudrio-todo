/** Lo que se suma encima de un mini juego: los bollos de los que quedaron afuera y las cosas para agarrar. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import type { Obra } from '../../carreras/escena/obra';
import { useMinis } from '../estado';
import { BOLLO } from '../motor/bollos';
import { COSA, TIPOS } from '../motor/cosas';
import type { TipoDeCosa } from '../motor/cosas';
import type { Cuerpo } from '../motor/comun';
import type { Partida } from '../motor/tipos';
import { bocha, partidaDe } from './ayudas';
import { Decorado } from './comunes';

type ConGente = Partida & { gente: Cuerpo[] };

/** Cuántos bollos se ven en el aire a la vez. */
const EN_EL_AIRE = 8;

function Bollo({ cual }: { cual: number }) {
  const malla = useRef<Mesh>(null);
  useFrame(() => {
    const { current: m } = malla;
    const b = partidaDe()?.tribuna?.vuelan[cual];
    if (!m) return;
    m.visible = !!b;
    if (!b) return;
    const k = b.hace / BOLLO.vuela;
    m.position.set(
      b.dx + (b.x - b.dx) * k,
      1.3 * (1 - k) + 0.5 * k + Math.sin(k * Math.PI) * 2.2,
      b.dz + (b.z - b.dz) * k,
    );
    m.rotation.set(b.hace * 0.4, b.hace * 0.3, 0);
  });
  return (
    <mesh ref={malla} geometry={bocha()} scale={[0.24, 0.2, 0.22]} visible={false} castShadow>
      <meshLambertMaterial color="#fbf8ee" flatShading />
    </mesh>
  );
}

/** La mira del que quedó afuera, de su color; se achica mientras no puede tirar. */
function Mira({ i, color }: { i: number; color: string }) {
  const grupo = useRef<Group>(null);
  useFrame(() => {
    const p = partidaDe<ConGente>();
    const { current: g } = grupo;
    if (!g) return;
    const m = p?.tribuna?.miras[i];
    g.visible = !!m && p!.fase === 'juego' && p!.gente[i]?.afuera != null;
    if (!m) return;
    g.position.set(m.x, 0.06, m.z);
    g.scale.setScalar(m.espera > 0 ? 0.65 : 1);
  });
  return (
    <group ref={grupo} visible={false}>
      <mesh rotation-x={-Math.PI / 2} renderOrder={3}>
        <ringGeometry args={[BOLLO.radio - 0.09, BOLLO.radio, 36]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} depthTest={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} renderOrder={3}>
        <circleGeometry args={[0.09, 16]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} depthTest={false} />
      </mesh>
    </group>
  );
}

const MODELOS: Readonly<Record<TipoDeCosa, (o: Obra) => void>> = {
  cafe: (o) => {
    o.cilindro([0, 0, 0], 0.24, 0.17, 0.5, '#f4efe4', 18);
    o.cilindro([0, 0, 0], 0.245, 0.2, 0.2, '#8a5a34', 18);
    o.cilindro([0, 0.27, 0], 0.27, 0.27, 0.07, '#4a2c18', 18);
  },
  matafuegos: (o) => {
    o.cilindro([0, 0, 0], 0.2, 0.2, 0.6, '#e02a22', 18);
    o.bocha([0, 0.3, 0], [0.2, 0.14, 0.2], '#e02a22');
    o.cilindro([0, 0.45, 0], 0.06, 0.07, 0.14, '#2a2d36', 10);
    o.caja([0.1, 0.53, 0], [0.3, 0.05, 0.08], '#2a2d36');
    o.caja([0.26, 0.2, 0], [0.06, 0.6, 0.06], '#17181b');
    o.caja([0, 0, 0.19], [0.2, 0.22, 0.03], '#f4efe4');
  },
  cinta: (o) => {
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      o.caja([Math.sin(a) * 0.27, Math.cos(a) * 0.27, 0], [0.15, 0.13, 0.26], '#c99a4e', [
        0,
        0,
        -a,
      ]);
    }
    o.caja([0.32, -0.26, 0], [0.3, 0.02, 0.26], '#e0b769');
  },
};

function CosaEnElPiso({ cual }: { cual: number }) {
  const grupo = useRef<Group>(null);
  const cosas = useRef<Group>(null);
  const luz = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const c = partidaDe()?.cosas?.lista[cual];
    if (!grupo.current || !cosas.current || !luz.current) return;
    const seVa = c ? COSA.cae + COSA.queda - c.hace : 0;
    grupo.current.visible = !!c && (seVa > 110 || seVa % 14 < 8);
    if (!c) return;
    const falta = Math.max(0, 1 - c.hace / COSA.cae);
    const t = clock.elapsedTime;
    grupo.current.position.set(c.x, 0, c.z);
    cosas.current.position.y = 0.55 + falta * falta * 7 + Math.sin(t * 4) * 0.06;
    cosas.current.rotation.y = t * 2.2;
    cosas.current.children.forEach((g, k) => (g.visible = TIPOS[k] === c.tipo));
    luz.current.scale.setScalar(1 + Math.sin(t * 6) * 0.1);
  });
  return (
    <group ref={grupo} visible={false}>
      <group ref={cosas} scale={1.15}>
        {TIPOS.map((tipo) => (
          <group key={tipo}>
            <Decorado armar={MODELOS[tipo]} />
          </group>
        ))}
      </group>
      <mesh ref={luz} rotation-x={-Math.PI / 2} position-y={0.05} renderOrder={1}>
        <circleGeometry args={[COSA.alcance * 0.75, 28]} />
        <meshBasicMaterial color="#ffe27a" transparent opacity={0.5} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** En los pies de cada uno: la cinta que lo pegó, o lo que le dura el café. */
function Encima({ i }: { i: number }) {
  const cinta = useRef<Mesh>(null);
  const cafe = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const p = partidaDe<ConGente>();
    if (!cinta.current || !cafe.current) return;
    const c = p?.gente[i];
    const esta = !!c && c.afuera === null && p!.fase === 'juego';
    cinta.current.visible = esta && p!.cosas!.pegado[i]! > 0;
    cafe.current.visible = esta && p!.cosas!.cafe[i]! > 0;
    if (!c) return;
    cinta.current.position.set(c.x, c.y + 0.16, c.z);
    cafe.current.position.set(c.x, c.y + 0.12, c.z);
    cafe.current.rotation.z = clock.elapsedTime * 9;
  });
  return (
    <>
      <mesh ref={cinta} rotation-x={-Math.PI / 2} visible={false}>
        <torusGeometry args={[0.36, 0.13, 8, 22]} />
        <meshLambertMaterial color="#c99a4e" />
      </mesh>
      <mesh ref={cafe} rotation-x={-Math.PI / 2} visible={false} renderOrder={2}>
        <ringGeometry args={[0.6, 0.72, 5]} />
        <meshBasicMaterial color="#ffc83a" transparent opacity={0.9} depthWrite={false} />
      </mesh>
    </>
  );
}

export function Extras({ cosas = false }: { cosas?: boolean }) {
  const participantes = useMinis((s) => s.participantes);
  return (
    <>
      {Array.from({ length: EN_EL_AIRE }, (_, k) => (
        <Bollo key={k} cual={k} />
      ))}
      {participantes.map((p, i) => (
        <Mira key={p.id} i={i} color={p.color} />
      ))}
      {cosas && Array.from({ length: COSA.juntas }, (_, k) => <CosaEnElPiso key={k} cual={k} />)}
      {cosas && participantes.map((p, i) => <Encima key={p.id} i={i} />)}
    </>
  );
}
