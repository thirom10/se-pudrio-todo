/** Un tanque con su personaje asomado: orugas que andan, torreta que patea y el que lo maneja. */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import { vueltaCorta } from '../../carreras/motor/azar';
import { MATE } from '../../carreras/escena/mate';
import type { Ficha } from '../../characters/ficha';
import { Luchador } from '../../scenes/Luchador';
import { colorDe, crearLector, useTanques } from '../estado';
import { VEL } from '../motor/constantes';
import { PODERES } from '../motor/poderes';
import { TACO, casco, quemado, tacos, torreta } from './modeloTanque';
import { lecturaDe } from './poses';
import type { Gestos } from './poses';
import { dondeSeVe } from './visto';

export function TanqueEnEscena({ n, ficha }: { n: number; ficha: Ficha }) {
  const raiz = useRef<Group>(null);
  const fierros = useRef<Group>(null);
  const cuerpo = useRef<Group>(null);
  const gira = useRef<Group>(null);
  const arriba = useRef<Group>(null);
  const orugas = useRef<(Mesh | null)[]>([]);
  const marca = useRef<Mesh>(null);
  const foco = useRef<Mesh>(null);
  const leer = useMemo(() => crearLector(), []);
  const gestos = useRef<Gestos>({ tiro: 0, festeja: 0 });
  const d = useRef({ corre: [0, 0], cabeceo: 0, vel: 0, torreta: 0 });
  const color = colorDe(n);

  useFrame(({ clock }, delta) => {
    const { partida: s, pausado, vistas } = useTanques.getState();
    const t = s?.tanques[n];
    if (!s || !t || !raiz.current || !fierros.current || !cuerpo.current) return;
    const dt = pausado ? 0 : Math.min(delta, 0.1);
    const v = dondeSeVe(t);
    raiz.current.position.set(v.x, 0, v.z);
    raiz.current.rotation.y = v.rumbo;
    // La de los demás llega un pelito tarde: online, cada corrección la movería de golpe.
    const falta = vueltaCorta(v.torreta - v.rumbo - d.current.torreta);
    const suave =
      vistas.some((v) => v.yo === n) || s.fase === 'cuenta' ? 1 : 1 - Math.exp(-delta * 22);
    d.current.torreta = vueltaCorta(d.current.torreta + falta * suave);
    if (gira.current) gira.current.rotation.y = d.current.torreta;
    fierros.current.visible = t.vive;
    if (marca.current) marca.current.visible = !t.vive;

    const g = gestos.current;
    g.tiro *= Math.exp(-dt * 9);
    g.festeja = Math.max(0, g.festeja - dt);
    leer((x) => {
      if ((x.tipo === 'tiro' || x.tipo === 'laser') && x.de === n)
        g.tiro = x.tipo === 'tiro' && x.que === 'rafaga' ? 0.45 : 1;
      if (x.tipo === 'baja' && x.de === n && x.a !== n) g.festeja = 0.9;
      if (x.tipo === 'arranca') Object.assign(g, { tiro: 0, festeja: 0 });
    });
    if (!t.vive) return;

    // Cada oruga corre según lo que anda y lo que gira.
    orugas.current.forEach((m, i) => {
      const lado = i ? -1 : 1;
      d.current.corre[i] = (d.current.corre[i]! + (t.vel - t.giro * lado * 0.74) * dt) % TACO;
      if (m) m.position.z = (d.current.corre[i]! + TACO) % TACO;
    });
    // Al arrancar levanta la trompa; al frenar, la clava.
    d.current.vel += (t.vel - d.current.vel) * (1 - Math.exp(-dt * 6));
    const empuja = ((d.current.vel - t.vel) / VEL) * 0.09 - g.tiro * 0.05;
    d.current.cabeceo += (empuja - d.current.cabeceo) * (1 - Math.exp(-dt * 14));
    cuerpo.current.rotation.x = d.current.cabeceo;
    cuerpo.current.position.y =
      Math.sin(clock.elapsedTime * 38 + n) * (0.004 + (Math.abs(t.vel) / VEL) * 0.006);
    if (arriba.current) arriba.current.position.z = -g.tiro * 0.16;
    // Una luz con el color del poder que lleva, para que los demás sepan a qué se enfrentan.
    if (foco.current) {
      foco.current.visible = t.poder !== null || t.granada !== null;
      foco.current.position.y = 1.52 + Math.sin(clock.elapsedTime * 6) * 0.03;
      (foco.current.material as MeshBasicMaterial).color.set(PODERES[t.poder ?? 'granada'].color);
    }
  });

  return (
    <group ref={raiz}>
      <group ref={fierros}>
        <group ref={cuerpo}>
          <mesh geometry={casco(color)} material={MATE} castShadow receiveShadow />
          <group ref={gira}>
            <group ref={arriba}>
              <mesh geometry={torreta(color)} material={MATE} castShadow receiveShadow />
            </group>
            <mesh ref={foco} position={[-0.6, 1.5, -0.6]} visible={false}>
              <sphereGeometry args={[0.13, 12, 8]} />
              <meshBasicMaterial />
            </mesh>
          </group>
        </group>
        {[1, -1].map((s, i) => (
          <mesh
            key={s}
            ref={(m) => {
              orugas.current[i] = m;
            }}
            geometry={tacos()}
            material={MATE}
            position-x={s * 0.74}
          />
        ))}
      </group>
      <mesh ref={marca} geometry={quemado()} material={MATE} receiveShadow visible={false} />
      <Luchador
        ficha={ficha}
        // Cada uno con sus materiales: el personaje se puede repetir.
        clave={`tanque-${n}`}
        leer={(reloj) => {
          const { partida: s, vistas } = useTanques.getState();
          const t = s?.tanques[n];
          if (!s || !t) return { x: 0, y: -9, facing: 0, pose: {}, visible: false };
          const atras = vistas.some((v) => v.atras && v.mirando === n);
          return lecturaDe(s, t, gestos.current, reloj, atras, d.current.torreta);
        }}
      />
    </group>
  );
}
