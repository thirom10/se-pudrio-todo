/** Un peleador: el muñeco de siempre, con lo que le está pasando en el todos contra todos. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, DoubleSide } from 'three';
import type { Mesh, MeshBasicMaterial } from 'three';
import type { Ficha } from '../../characters/ficha';
import { fighterSnapshot } from '../../engine/fighter';
import { dibujoDeGolpe } from '../../scenes/dibujos';
import { Luchador } from '../../scenes/Luchador';
import type { Lectura } from '../../scenes/LuchadorBloques';
import { PorTirar } from '../../scenes/ObjetosTirables';
import { extremidad, poseDe, poseEscena, tiroDe } from '../../scenes/poses';
import { useBardo } from '../estado';
import { TICKS_TIRADO } from '../motor/constantes';
import { seFue } from '../motor/pelea';
import { fichaDe } from '../motor/golpes';
import type { Peleador } from '../motor/tipos';
import { GESTOS } from './visto';
import type { Visto } from './visto';

const peleador = (i: number): Peleador | undefined => useBardo.getState().pelea?.peleadores[i];

/** El caído titila antes de que lo saquen, como en los juegos de antes. */
const TITILA = 45;

const RAPIDEZ: Readonly<Partial<Record<Peleador['f']['state'], number>>> = {
  attack: 40,
  hit: 38,
  ko: 9,
  knockdown: 9,
};

/** La última pose de cada uno, para dejarla quieta un instante cuando un golpe pesa. */
const poses = new WeakMap<Visto, Lectura['pose']>();

function leer(i: number, ficha: Ficha, v: Visto | undefined, t: number): Lectura {
  const { pelea } = useBardo.getState();
  const p = pelea?.peleadores[i];
  if (!pelea || !p || !v || seFue(p))
    return { x: 0, y: -9, facing: 0, pose: poseEscena('stand', t), visible: false };
  const { f } = p;
  const s = fighterSnapshot(f, fichaDe(p));
  const festeja = pelea.fase === 'fin' && pelea.ganador === i;
  // Clavado en el golpe: la misma pose, temblando.
  const clavado = v.pausa > 0 ? poses.get(v) : undefined;
  const temblor = v.golpe > 0 ? Math.sin(t * 110) * (clavado ? 0.09 : 0.045) * v.golpe : 0;
  const pose =
    clavado ??
    (festeja
      ? poseEscena('win', t)
      : p.gente > 0 && f.state === 'hit'
        ? GESTOS.sujeto
        : v.gesto && f.state !== 'hit' && f.state !== 'knockdown'
          ? GESTOS[v.gesto.pose]
          : poseDe(s, ficha, t, v.zona));
  poses.set(v, pose);
  const queda = TICKS_TIRADO - f.stateTicks;
  return {
    x: v.x + temblor * Math.cos(v.rumbo),
    y: v.y + v.piso,
    z: v.z - temblor * Math.sin(v.rumbo),
    facing: 1,
    rumbo: festeja ? 0 : v.rumbo,
    pose,
    // La furia se nota: late en rojo.
    destello: Math.max(v.golpe * 0.9, p.furia > 0 ? 0.32 + 0.2 * Math.sin(t * 9) : 0),
    estela: extremidad(s, ficha),
    rapidez: f.grabbed ? 40 : (RAPIDEZ[f.state] ?? 16),
    visible: f.state !== 'ko' || queda > TITILA || Math.floor(queda / 4) % 2 === 0,
    agarra: false,
  };
}

export function PeleadorEnEscena({
  i,
  ficha,
  vistos,
}: {
  i: number;
  ficha: Ficha;
  vistos: readonly Visto[];
}) {
  const tipos = [ficha.especial, ...(ficha.especiales ?? [])].flatMap(
    (e) => e.proyectil?.tipo ?? [],
  );
  const porTirar = () => {
    const f = peleador(i)?.f;
    if (!f || f.state !== 'attack') return null;
    const tiro = tiroDe(f, ficha);
    return tiro && f.attackTick < tiro.datos.frames.startup ? tiro.tipo : null;
  };
  return (
    <>
      <Luchador
        ficha={ficha}
        // Cada uno con sus materiales: el personaje se puede repetir.
        clave={`bardo-${i}`}
        leer={(t) => leer(i, ficha, vistos[i], t)}
        enMano={tipos.length ? <PorTirar tipos={tipos} cual={porTirar} /> : undefined}
      />
      <Aura i={i} vistos={vistos} />
    </>
  );
}

const FUEGO = new Color('#ff4a1c');

/** El aro que late en el piso alrededor del que está con la furia. */
function Aura({ i, vistos }: { i: number; vistos: readonly Visto[] }) {
  const malla = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const m = malla.current;
    const v = vistos[i];
    const p = peleador(i);
    if (!m) return;
    m.visible = !!v && !!p && p.furia > 0 && p.f.state !== 'ko';
    if (!m.visible || !v || !p) return;
    const t = clock.elapsedTime;
    const late = (t * 1.6) % 1;
    m.position.set(v.x, v.piso + 0.03, v.z);
    m.scale.setScalar(1.1 + late * 1.3);
    // Los últimos dos segundos se va apagando.
    (m.material as MeshBasicMaterial).opacity = (1 - late) * Math.min(1, p.furia / 120);
  });
  return (
    <mesh ref={malla} rotation-x={-Math.PI / 2} visible={false} renderOrder={2}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={dibujoDeGolpe().aro}
        color={FUEGO}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        side={DoubleSide}
      />
    </mesh>
  );
}
