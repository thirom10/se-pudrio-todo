/** Lo que se levanta y se tira, y las manchas del piso. */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh, MeshLambertMaterial } from 'three';
import { HAZARD_HALF_WIDTH } from '../../engine/constants';
import { Dibujo } from '../../scenes/ObjetosTirables';
import { pisoEn } from '../../scenes/marco';
import { formaDe, opacidadMancha } from '../../scenes/objetos';
import type { FichaEscenario } from '../../stages/fichaEscenario';
import { useBardo } from '../estado';
import type { Visto } from './visto';

const lista = (textos: readonly string[]) => textos.join('|');
const partes = (texto: string) => texto.split('|').filter(Boolean);

export function CosasTirables({
  escenario,
  vistos,
}: {
  escenario: FichaEscenario;
  vistos: readonly Visto[];
}) {
  // Textos estables: solo se vuelve a armar si aparece o se va algo.
  const cosas = useBardo((s) =>
    lista(s.pelea?.cosas.filter((c) => c.state !== 'gone').map((c) => `${c.id}~${c.kind}`) ?? []),
  );
  const manchas = useBardo((s) => lista(s.pelea?.manchas.map((m) => m.id) ?? []));
  return (
    <>
      {partes(cosas).map((clave) => {
        const [id, kind] = clave.split('~') as [string, string];
        return <Una key={id} id={id} kind={kind} escenario={escenario} vistos={vistos} />;
      })}
      {partes(manchas).map((id) => (
        <Mancha key={id} id={id} escenario={escenario} />
      ))}
    </>
  );
}

function Una({
  id,
  kind,
  escenario,
  vistos,
}: {
  id: string;
  kind: string;
  escenario: FichaEscenario;
  vistos: readonly Visto[];
}) {
  const grupo = useRef<Group>(null);
  const forma = formaDe(kind);
  useFrame(({ clock }) => {
    const g = grupo.current;
    const c = useBardo.getState().pelea?.cosas.find((x) => x.id === id);
    if (!g) return;
    g.visible = !!c && c.state !== 'gone';
    if (!c) return;
    if (c.state === 'held' && c.holder !== null) {
      // Arriba de la cabeza, listo para revolear.
      const v = vistos[c.holder];
      if (!v) return;
      const [dx, dz] = [Math.sin(v.rumbo), Math.cos(v.rumbo)];
      g.position.set(v.x + dx * 0.15, v.y + v.piso + 1.95 + forma.h / 2, v.z + dz * 0.15);
      g.rotation.set(0, v.rumbo - Math.PI / 2, 0);
      return;
    }
    const y = pisoEn(escenario, c.x, c.z);
    if (c.state === 'flying') {
      g.position.set(c.x, c.y + y + forma.h / 2, c.z);
      g.rotation.set(0, Math.atan2(-c.vz, c.vx), -clock.elapsedTime * 12);
    } else {
      g.position.set(c.x, c.y + y + (forma.plano ? forma.d : forma.h) / 2, c.z);
      g.rotation.set(forma.plano ? -Math.PI / 2 : 0, 0, forma.plano ? 0.7 : 0);
    }
  });
  return (
    <group ref={grupo} visible={false}>
      <Dibujo forma={forma} />
    </group>
  );
}

function Mancha({ id, escenario }: { id: string; escenario: FichaEscenario }) {
  const malla = useRef<Mesh>(null);
  useFrame(() => {
    const m = malla.current;
    const c = useBardo.getState().pelea?.manchas.find((x) => x.id === id);
    if (!m) return;
    m.visible = !!c;
    if (!c) return;
    m.position.set(c.x, 0.006 + pisoEn(escenario, c.x, c.z), c.z);
    (m.material as MeshLambertMaterial).opacity = opacidadMancha(c);
  });
  return (
    <mesh ref={malla} rotation-x={-Math.PI / 2} visible={false} renderOrder={1}>
      <circleGeometry args={[HAZARD_HALF_WIDTH, 24]} />
      <meshLambertMaterial
        color="#e0a526"
        transparent
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </mesh>
  );
}
