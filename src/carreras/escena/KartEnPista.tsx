/** Un kart con su piloto: ruedas que giran, el cuerpo que se inclina, trompos, fuego y firewall. */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ConeGeometry, IcosahedronGeometry, MeshBasicMaterial } from 'three';
import type { Group, Mesh } from 'three';
import type { Ficha } from '../../characters/ficha';
import { unaVez } from '../../scenes/geometria';
import { useCarreras } from '../estado';
import { DT, TICKS_DE_TRUCO } from '../motor/constantes';
import { alturaEn } from '../motor/pista';
import type { Kart } from '../motor/tipos';
import { MATE } from './mate';
import { entre } from './entre';
import { mancha } from './mancha';
import { ASIENTO, ESCAPES, RUEDAS, carroceria, rueda } from './modeloKart';
import { pilotoDe, useHorno } from './pilotos';
import type { PoseDePiloto } from './pilotos';

/** Uno por nivel de turbo. */
const FUEGO = ['#ff9a2e', '#ff9a2e', '#5cc8ff', '#d06bff'].map(
  (color) => new MeshBasicMaterial({ color }),
);
const llama = () =>
  unaVez('kart-llama', () => new ConeGeometry(0.13, 0.7, 8).rotateX(-Math.PI / 2));
const burbuja = () => unaVez('kart-firewall', () => new IcosahedronGeometry(1.45, 1));

const POSES: readonly PoseDePiloto[] = ['maneja', 'golpeado', 'festeja'];

export function KartEnPista({ ficha, n }: { ficha: Ficha; n: number }) {
  const raiz = useRef<Group>(null);
  const cuerpo = useRef<Group>(null);
  const ruedas = useRef<(Group | null)[]>([]);
  const pilotos = useRef<(Group | null)[]>([]);
  const cabezas = useRef<(Group | null)[]>([]);
  const llamas = useRef<Group>(null);
  const escudo = useRef<Mesh>(null);
  const sombra = useRef<Mesh>(null);
  /** Inclinación suavizada: de costado, adelante y golpe al caer. */
  const pose = useRef({ lado: 0, trompa: 0, hundido: 0, antesEnPiso: true, vel: 0 });
  const chasis = useMemo(() => carroceria(ficha), [ficha]);

  useFrame(({ clock }, dt) => {
    const { carrera, alfa, pausado, enLinea } = useCarreras.getState();
    const k = carrera?.karts[n];
    if (!k || !raiz.current || !cuerpo.current) return;
    const t = clock.elapsedTime;
    const p = entre(k, alfa, enLinea?.linea.corrimientos[n]);
    const paso = pausado ? 0 : Math.min(dt, 0.1);
    const s = pose.current;
    const suave = (r: number) => 1 - Math.exp(-paso * r);

    raiz.current.position.set(p.x, p.y, p.z);
    // Apenas empieza el trompo gira rápido y termina derecho.
    const giros = k.trompo > 0 ? (k.trompo / 12) ** 1.15 : 0;
    raiz.current.rotation.y = p.rumbo + p.desvio + giros + vueltaDeTruco(k);

    const lado = -k.giro * 0.05 * Math.min(1, Math.abs(k.vel) / 12) - k.derrape * 0.07;
    s.lado += (lado - s.lado) * suave(9);
    const empuje = Math.max(-0.05, Math.min(0.07, (k.vel - s.vel) * 0.02));
    s.vel += (k.vel - s.vel) * suave(5);
    const trompa = k.enPiso
      ? -empuje - pendiente(k)
      : Math.max(-0.35, Math.min(0.3, -k.vy * 0.045));
    s.trompa += (trompa - s.trompa) * suave(k.enPiso ? 14 : 6);
    if (k.enPiso && !s.antesEnPiso) s.hundido = 0.09;
    s.antesEnPiso = k.enPiso;
    s.hundido *= Math.exp(-paso * 9);
    const vibra = carrera.fase === 'largada' || k.afuera ? Math.sin(t * 60 + n) * 0.006 : 0;
    cuerpo.current.rotation.set(s.trompa, 0, s.lado);
    cuerpo.current.position.y =
      vibra - s.hundido + (k.afuera && k.enPiso ? Math.abs(Math.sin(t * 23)) * 0.04 : 0);

    ruedas.current.forEach((g, i) => {
      if (!g) return;
      const r = RUEDAS[i]!;
      const giran = g.children[0]!;
      giran.rotation.x += ((k.trompo > 0 ? 0 : k.vel) * paso) / r.r;
      if (r.dobla) g.rotation.y = k.giro * 0.38 - k.desvio * 0.5;
    });

    const cual: PoseDePiloto =
      k.trompo > 0 ? 'golpeado' : k.llegada !== null && k.puesto <= 3 ? 'festeja' : 'maneja';
    pilotos.current.forEach((g, i) => {
      if (g) g.visible = POSES[i] === cual;
    });
    const cabeza = cabezas.current[POSES.indexOf(cual)];
    if (cabeza) {
      cabeza.rotation.y = k.giro * 0.35 - k.desvio * 0.6;
      cabeza.rotation.z = -s.lado * 0.8;
    }

    if (llamas.current) {
      const con = k.turbo > 0;
      llamas.current.visible = con;
      if (con) {
        const largo =
          0.75 + Math.sin(t * 47 + n) * 0.25 + Math.min(0.6, k.turbo / 120) + k.nivel * 0.2;
        for (const m of llamas.current.children) {
          m.scale.set(1, 1, largo);
          (m as Mesh).material = FUEGO[k.nivel]!;
        }
      }
    }
    if (escudo.current) {
      // Cuando está por terminar, titila.
      escudo.current.visible = k.escudo > 0 && (k.escudo > 100 || k.escudo % 16 > 6);
      escudo.current.rotation.y = t * 1.4;
    }
    // Recién golpeado, titila mientras no le pueden pegar.
    raiz.current.visible =
      k.fuera === null && (!(k.intocable > 0 && k.trompo === 0) || Math.floor(t * 14) % 3 !== 0);
    if (sombra.current) {
      const piso = alturaEn(carrera.pista, k.s, k.d);
      const alto = Math.max(0, p.y - piso);
      sombra.current.position.y = piso - p.y + 0.035;
      sombra.current.scale.setScalar(1 / (1 + alto * 0.25));
      (sombra.current.material as MeshBasicMaterial).opacity = 0.55 / (1 + alto * 0.7);
    }
  });

  return (
    <group ref={raiz}>
      <mesh ref={sombra} rotation-x={-Math.PI / 2} renderOrder={1}>
        <planeGeometry args={[2.3, 3]} />
        <meshBasicMaterial map={mancha()} transparent depthWrite={false} />
      </mesh>
      <group ref={cuerpo}>
        <mesh geometry={chasis} material={MATE} castShadow />
        <group position={[...ASIENTO]}>
          {POSES.map((que, i) => (
            <group
              key={que}
              visible={que === 'maneja'}
              ref={(g) => {
                pilotos.current[i] = g;
              }}
            >
              <Piloto
                id={ficha.id}
                pose={que}
                alto={(g) => {
                  cabezas.current[i] = g;
                }}
              />
            </group>
          ))}
        </group>
        <group ref={llamas} visible={false}>
          {ESCAPES.map((e) => (
            <mesh
              key={e[0]}
              position={[e[0], e[1], e[2] - 0.35]}
              geometry={llama()}
              material={FUEGO[1]}
            />
          ))}
        </group>
      </group>
      {RUEDAS.map((r, i) => (
        <group
          key={i}
          position={[r.x, r.r, r.z]}
          ref={(g) => {
            ruedas.current[i] = g;
          }}
        >
          <mesh geometry={rueda()} material={MATE} scale={[r.ancho, r.r, r.r]} castShadow />
        </group>
      ))}
      <mesh ref={escudo} geometry={burbuja()} position-y={0.75} visible={false}>
        <meshBasicMaterial color="#ff8a3c" wireframe transparent opacity={0.7} />
      </mesh>
    </group>
  );
}

/** El truco es una vuelta entera en el aire, que arranca rápido y termina suave. */
function vueltaDeTruco(k: Kart): number {
  if (!k.truco || k.enPiso) return 0;
  const falta = 1 - Math.min(1, k.truco / TICKS_DE_TRUCO);
  return (k.n % 2 ? -1 : 1) * 2 * Math.PI * (1 - falta * falta);
}

/** Cuánto sube o baja la trompa según el piso que está pisando. */
const pendiente = (k: Kart): number => Math.atan2(k.vy * DT, Math.max(3, Math.abs(k.vel)) * DT);

function Piloto({
  id,
  pose,
  alto,
}: {
  id: string;
  pose: PoseDePiloto;
  alto: (g: Group | null) => void;
}) {
  // El horno los va terminando de a uno durante la cuenta regresiva.
  const p = useHorneado(id, pose);
  if (!p) return null;
  return (
    <>
      <mesh geometry={p.cuerpo} material={MATE} castShadow />
      {p.calcos.map((c, i) => (
        <mesh key={i} geometry={c.geometria} material={c.material} />
      ))}
      <group ref={alto} position={p.cuello}>
        <mesh geometry={p.cabeza} material={MATE} castShadow />
      </group>
    </>
  );
}

function useHorneado(id: string, pose: PoseDePiloto) {
  // Se vuelve a dibujar cuando el horno avisa que salió otro.
  useHorno((s) => s.listos);
  return pilotoDe(id, pose);
}
