import type { Obra } from '../../../carreras/escena/obra';
import { poseEscena } from '../../../scenes/poses';
import { Camara, Decorado, Efectos, Gente } from '../../escena/comunes';
import { cuarto } from '../../escena/ayudas';
import type { Leer } from '../../escena/comunes';
import { useMinis } from '../../estado';
import { dibujante } from './motor';
import type { Dibujo } from './motor';

const aula = (o: Obra) => {
  cuarto(o, 7, -3, '#59654f');
  o.bloque([0, 0, -0.1], [12.4, 0.02, 3], '#7c8a6e');
};
const lugar = (s: Dibujo, i: number) => ({ x: (i - (s.puntos.length - 1) / 2) * 1.25, z: 0 });

/** Abajo del dibujo, todos en fila: el que dibuja señala y el que adivinó festeja. */
const leer: Leer<Dibujo> = (s, i, t) => {
  const gana = s.fase === 'fin' && s.puestos![i] === 1;
  const dibuja = s.fase === 'juego' && i === dibujante(s);
  if (gana) return { ...lugar(s, i), rumbo: 0, pose: {}, festeja: true };
  const que = s.acertaron.includes(i) ? 'win' : dibuja ? 'point' : 'stand';
  return { ...lugar(s, i), rumbo: 0, pose: poseEscena(que, t + i * 0.3) };
};

export function EscenaDeDibujo() {
  const n = useMinis((s) => s.participantes.length);
  return (
    <>
      <Decorado armar={aula} />
      <Gente leer={leer} />
      <Efectos<Dibujo> donde={lugar} />
      {/* El dibujo tapa casi toda la pantalla: la gente queda en la franja de abajo. */}
      <Camara centro={[0, 4.2, 0]} medioX={Math.max(8.5, n * 1.05)} medioZ={2.4} grados={10} />
    </>
  );
}
