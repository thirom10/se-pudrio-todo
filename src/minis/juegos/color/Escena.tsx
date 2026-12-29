import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import type { Leer } from '../../escena/comunes';
import { useMinis } from '../../estado';
import type { Colores } from './motor';

/** Todo en grises: que nadie encuentre el color apuntándole a la pantalla. */
const deposito = (o: Obra) => {
  o.caja([0, -0.1, 0], [28, 0.2, 26], '#55575c');
  o.bloque([0, 0, -3.2], [28, 7, 0.3], '#4a4c52');
  o.bloque([0, 0, -0.1], [12.4, 0.02, 3], '#6a6c72');
  for (const x of [-5.2, -3.6, 3.7, 5.3]) {
    o.bloque([x, 0, -2.4], [1.1, 0.8, 0.9], '#8b8d92');
    o.bloque([x + 0.15, 0.8, -2.4], [0.8, 0.6, 0.7], '#a3a5aa');
  }
};
const lugar = (s: Colores, i: number) => ({ x: (i - (s.gente.length - 1) / 2) * 1.25, z: 0 });

/** Los que buscan miran para todos lados; el que lo encontró festeja. */
const leer: Leer<Colores> = (s, i, t) => {
  const donde = lugar(s, i);
  if (s.fase === 'fin')
    return s.puestos![i] === 1
      ? { ...donde, rumbo: 0, pose: {}, festeja: true }
      : { ...donde, rumbo: 0, pose: poseEscena('stand', t) };
  if (s.gente[i]!.tardo !== null)
    return { ...donde, rumbo: 0, pose: poseEscena('win', t + i * 0.3) };
  if (s.momento !== 'busca') return { ...donde, rumbo: 0, pose: poseEscena('stand', t) };
  return {
    ...donde,
    x: donde.x + Math.sin(t * 1.7 + i * 2) * 0.22,
    rumbo: Math.sin(t * 1.7 + i * 2 + 0.6) * 1.5,
    pose: poseEscena('stroll', t * 0.45 + i),
  };
};

export function EscenaDeColor() {
  const n = useMinis((s) => s.participantes.length);
  return (
    <>
      <Decorado armar={deposito} />
      <Gente leer={leer} />
      <Efectos<Colores> donde={lugar} />
      {/* Arriba van las fotos: la gente queda en la franja de abajo. */}
      <Camara centro={[0, 3.4, 0]} medioX={Math.max(7.5, n * 1.05)} medioZ={2.2} grados={10} />
    </>
  );
}
