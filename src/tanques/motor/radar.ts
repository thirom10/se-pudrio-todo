/** Qué se sabe de los demás sin mirar desde arriba, y qué tiro viene para acá. Puro: lo usan el radar y los avisos. */
import { hipotenusa } from '../../carreras/motor/cuentas';
import { BALA, RADIO, SE_ESCUCHA, TICKS_SIN_ESCONDITE } from './constantes';
import { rayoCirculo, seVen, trazar } from './choques';
import { TIROS } from './poderes';
import type { Partida, Tanque, Tiro } from './tipos';

/** Pasó un minuto: el radar muestra a todos. */
export const sinEscondite = (s: Partida): boolean =>
  s.fase === 'ronda' && s.faseTicks >= TICKS_SIN_ESCONDITE;

/** Aparece el que uno ve, el que tiene cerca (se escucha el motor) y el que acaba de disparar. */
export function seSabeDe(s: Partida, yo: Tanque, otro: Tanque): boolean {
  if (!otro.vive) return false;
  if (otro === yo || !yo.vive || s.fase !== 'ronda' || sinEscondite(s)) return true;
  if (otro.delatado > 0) return true;
  return hipotenusa(otro.x - yo.x, otro.z - yo.z) < SE_ESCUCHA || seVen(s.lab, yo, otro);
}

/** Con cuánta anticipación se avisa de un tiro (segundos). */
const AVISO = 0.95;

export interface Peligro {
  tiro: Tiro;
  /** De dónde viene, mirado desde el tanque: 0 es adelante y crece hacia la izquierda. */
  x: number;
  z: number;
  /** Segundos hasta que pegue. */
  falta: number;
}

/** Los tiros que, si nadie se mueve, le pegan a `t` enseguida, contando los rebotes. */
export function loQueViene(s: Partida, t: Tanque): Peligro[] {
  if (!t.vive) return [];
  const salen: Peligro[] = [];
  for (const b of s.tiros) {
    if (b.duenio === t.n && b.edad < 10) continue;
    const { vel, radio } = TIROS[b.tipo];
    if (hipotenusa(b.x - t.x, b.z - t.z) > vel * AVISO + RADIO + BALA.radio) continue;
    let hecho = 0;
    let pega: number | null = null;
    let ultimo: readonly [number, number] = [b.x, b.z];
    trazar(
      s.lab,
      b,
      b.vx / vel,
      b.vz / vel,
      { largo: vel * AVISO, rebotes: 2, radio },
      (x, z, dx, dz, hasta) => {
        if (pega !== null) return 0;
        const d = rayoCirculo(x, z, dx, dz, t, RADIO + radio);
        if (d !== null && d <= hasta) {
          pega = hecho + d;
          ultimo = [x, z];
          return d;
        }
        hecho += hasta;
        return null;
      },
    );
    // Se avisa por donde va a aparecer, que después de un rebote no es donde está ahora.
    if (pega !== null) salen.push({ tiro: b, x: ultimo[0], z: ultimo[1], falta: pega / vel });
  }
  return salen.sort((a, b) => a.falta - b.falta);
}
