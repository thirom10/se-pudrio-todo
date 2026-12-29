import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import type { Leer } from '../../escena/comunes';
import { cuarto } from '../../escena/ayudas';
import { RETADO } from '../../escena/poses';
import type { Impostor } from './motor';

const interrogatorio = (o: Obra) => {
  cuarto(o, 7, -4, '#3b3f4c');
  o.cilindro([0, 0.002, 0], 4.2, 4.2, 0.006, '#4a5064', 40);
  o.cilindro([0, 0.72, 0], 1.25, 1.25, 0.09, '#8a5a34', 32);
  o.cilindro([0, 0.35, 0], 0.12, 0.45, 0.7, '#2a2d36', 14);
  // Los papeles del caso.
  for (let k = 0; k < 5; k++) {
    const [x, z] = [Math.cos(k * 1.3) * 0.7, Math.sin(k * 1.3) * 0.6];
    o.caja([x, 0.77, z], [0.36, 0.01, 0.26], '#f4f1e8', [0, k, 0]);
  }
};

const leer: Leer<Impostor> = (s, i, t) => {
  const c = s.gente[i]!;
  const base = { x: c.x, z: c.z, rumbo: c.rumbo };
  if (s.fase === 'fin' && s.puestos![i] === 1)
    return { ...base, rumbo: 0, pose: {}, festeja: true };
  if (s.ganan) {
    const gano = (s.ganan === 'impostor') === c.impostor;
    return { ...base, pose: gano ? poseEscena('win', t + i * 0.3) : RETADO };
  }
  if (c.afuera !== null) return { ...base, x: c.x * 1.3, z: c.z * 1.3, pose: RETADO, aro: null };
  if (s.momento === 'pista' && s.hablan[s.va] === i)
    return { ...base, pose: poseEscena(t % 3 < 1.6 ? 'shout' : 'point', t) };
  if (s.momento === 'voto' && c.voto !== null) return { ...base, pose: poseEscena('point', t) };
  return { ...base, pose: poseEscena('stand', t + i * 0.4) };
};

export function EscenaDelImpostor() {
  return (
    <>
      <Decorado armar={interrogatorio} />
      <Gente leer={leer} />
      <Efectos<Impostor> donde={(s, i) => s.gente[i]!} />
      {/* Arriba va lo que se dice: la gente queda en la mitad de abajo. */}
      <Camara centro={[0, 1.7, 0]} medioX={5.2} medioZ={3} grados={32} />
    </>
  );
}
