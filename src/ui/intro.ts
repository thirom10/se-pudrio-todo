/**
 * Las entradas de antes de la pelea: primero la del jugador 1, después la del 2 y el cartel "¡A
 * PELEAR!" con los dos en su lugar. Cada uno usa la `entrada` de su ficha; el que no trae entra
 * caminando. Puro; el reloj (`tickIntro`) lo avanza `Intro` en `Pantallas.tsx`.
 */
import { ENTRADA_X } from '../characters/ficha';
import type { Ficha, Guion } from '../characters/ficha';
import type { InicioGuion } from '../scenes/guion/evaluar';

/** Ticks del cartel "¡A PELEAR!". */
export const TICKS_A_PELEAR = 78;

/** Entra caminando, se planta y dice su primera frase de `intro`. */
function entradaSimple(ficha: Ficha): Guion {
  const [llega, fin] = [90, 210];
  return {
    duracion: fin,
    pasos: [
      { desde: 0, mover: { a: { x: ENTRADA_X - 2.1, z: -0.25 } } },
      {
        desde: 1,
        duracion: llega - 1,
        mover: { a: { x: ENTRADA_X }, caminando: true },
        sonido: 'pasos',
      },
      {
        desde: 0,
        duracion: llega,
        camara: {
          corte: true,
          pos: [-0.35, 0.55, 1.9],
          mira: [-3.5, 1.25, -0.2],
          hasta: { pos: [-0.2, 0.75, 1.9], mira: [-2, 1.3, 0] },
          fov: 48,
        },
      },
      {
        desde: llega,
        duracion: fin - llega,
        ritmo: 'suave',
        pose: 'point',
        linea: { texto: ficha.frases.intro[0]! },
        camara: {
          corte: true,
          pos: [-0.25, 1.35, 2.0],
          mira: [-1.75, 1.32, 0],
          hasta: { pos: [-0.45, 1.4, 1.75], mira: [-1.8, 1.38, 0] },
          fov: 46,
        },
      },
    ],
  };
}

/** Los dos quietos en su lugar, con la cámara ya donde arranca la pelea. */
const A_PELEAR: Guion = {
  duracion: TICKS_A_PELEAR,
  pasos: [
    {
      desde: 0,
      duracion: TICKS_A_PELEAR,
      ritmo: 'suave',
      sonido: 'anuncio',
      camara: {
        corte: true,
        pos: [0, 1.35, 6.4],
        mira: [0, 1.1, 0],
        hasta: { pos: [0, 1.65, 5.2], mira: [0, 1.2, 0] },
      },
    },
  ],
};

const simples = new WeakMap<Ficha, Guion>();
export function entradaDe(ficha: Ficha): Guion {
  if (ficha.entrada) return ficha.entrada;
  let g = simples.get(ficha);
  if (!g) simples.set(ficha, (g = entradaSimple(ficha)));
  return g;
}

/** Dónde arranca cada uno: en la entrada del primero, el otro todavía no llegó. */
export function inicioDe(turno: 0 | 1 | 2): InicioGuion {
  return {
    yo: { x: ENTRADA_X, pose: 'stand' },
    rival: { x: -ENTRADA_X, pose: 'stand', visible: turno !== 1 },
  };
}

export interface FaseIntro {
  /** De quién es la entrada; 0, el cartel del final. */
  turno: 0 | 1 | 2;
  guion: Guion;
  /** Tick de ese guion. */
  tick: number;
  fin: boolean;
}

/** Qué se ve en el tick `t` de la intro. */
export function faseIntro(p1: Ficha, p2: Ficha, t: number): FaseIntro {
  const [a, b] = [entradaDe(p1), entradaDe(p2)];
  if (t < a.duracion) return { turno: 1, guion: a, tick: t, fin: false };
  const resto = t - a.duracion;
  if (resto < b.duracion) return { turno: 2, guion: b, tick: resto, fin: false };
  const cierre = resto - b.duracion;
  return {
    turno: 0,
    guion: A_PELEAR,
    tick: Math.min(TICKS_A_PELEAR, cierre),
    fin: cierre >= TICKS_A_PELEAR,
  };
}
