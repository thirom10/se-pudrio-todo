/** Cómo se mueve el que maneja: apunta, se inclina en las curvas, se sacude al tirar y sale volando. Puro. */
import type { Lectura } from '../../scenes/LuchadorBloques';
import { poseEscena } from '../../scenes/poses';
import type { Pose } from '../../scenes/poses';
import { GIRO, TICKS, VEL } from '../motor/constantes';
import type { Partida, Tanque } from '../motor/tipos';
import { ESCOTILLA } from './modeloTanque';

/** Lo que se acuerda la escena de cada uno. */
export interface Gestos {
  /** Sacudón del último tiro, de 1 a 0. */
  tiro: number;
  /** Festeja que bajó a alguien (segundos). */
  festeja: number;
}

/** Segundos que está en el aire el que sale volando, y qué tan alto llega (m). */
const VUELO = 1.35;
const ALTO = 3.6;

export function lecturaDe(
  s: Partida,
  t: Tanque,
  g: Gestos,
  reloj: number,
  atras: boolean,
  /** Para dónde está la torreta respecto del tanque: el que maneja gira con ella. */
  gira: number,
): Lectura {
  const [x, y, z] = ESCOTILLA;
  if (!t.vive) {
    const hace = (s.tick - t.cayo) / TICKS;
    const q = Math.min(1, hace / VUELO);
    const volando = q < 1;
    return {
      x,
      // Sube y baja como una piedra; termina en el piso.
      y: volando ? y * (1 - q) + ALTO * 4 * q * (1 - q) : 0,
      z,
      facing: 0,
      rumbo: q * 2.5,
      vuelco: volando ? q * Math.PI * 4 : 0,
      tizne: 1,
      pose: poseEscena(volando ? 'cayendo' : 'ko', hace),
      rapidez: volando ? 14 : 30,
      caida: 60,
    };
  }
  const anda = t.vel / VEL;
  const dobla = t.giro / GIRO;
  const vibra = Math.sin(reloj * 31 + t.n) * 0.012 * Math.abs(anda);
  const base = {
    x: x * Math.cos(gira) + z * Math.sin(gira),
    y,
    z: z * Math.cos(gira) - x * Math.sin(gira),
    facing: 0,
    rumbo: gira,
  } as const;
  if (
    s.fase === 'fin' ||
    g.festeja > 0 ||
    (s.fase === 'definida' && s.tanques.every((q) => q === t || !q.vive))
  )
    return { ...base, pose: poseEscena('win', reloj + t.n) };
  const pose: Pose = {
    // Las manos en el borde de la escotilla.
    lS: [-0.62 - g.tiro * 0.5, 0, 0.28],
    lE: [-0.95 + g.tiro * 0.4],
    rS: [-0.62 - g.tiro * 0.5, 0, -0.28],
    rE: [-0.95 + g.tiro * 0.4],
    // Se va para adelante al frenar y para el lado de la curva.
    torso: [0.12 - anda * 0.1 - g.tiro * 0.32 + vibra, dobla * 0.18, dobla * 0.1],
    head: [-0.06 + g.tiro * 0.2, atras ? 1.15 : dobla * 0.55],
    gesto: s.fase === 'cuenta' ? 'asombro' : 'furia',
    open: g.tiro > 0.4,
  };
  return { ...base, pose, rapidez: 22, destello: g.tiro * 0.35 };
}
