/**
 * Un tick de la pelea online: la misma `Partida` de siempre, más lo que se aprieta mientras la pelea
 * está frenada por un golpe. En una sola compu eso lo guarda el teclado (`ui/teclado.ts`); online
 * tiene que ser parte del estado, para que a los dos les dé lo mismo. Puro.
 */
import { NEUTRAL_INPUT } from '../engine/types';
import { tickPartida } from '../ui/partida';
import type { Partida } from '../ui/partida';
import { deBits } from './entradas';

type Par = readonly [number, number];

export interface Cuadro {
  readonly partida: Partida;
  /** Botones del tick anterior, tal como llegaron. */
  readonly crudo: Par;
  /** Lo último que leyó el motor. */
  readonly leido: Par;
  /** Apretados durante la pausa del golpe: salen apenas sigue la pelea. */
  readonly cola: Par;
}

export const crearCuadro = (partida: Partida): Cuadro => ({
  partida,
  crudo: [0, 0],
  leido: [0, 0],
  cola: [0, 0],
});

export function tickCuadro(c: Cuadro, b1: number, b2: number): Cuadro {
  const crudo: Par = [b1, b2];
  if (c.partida.pausa)
    return {
      partida: tickPartida(c.partida, NEUTRAL_INPUT, NEUTRAL_INPUT),
      crudo,
      leido: c.leido,
      cola: [c.cola[0] | (b1 & ~c.crudo[0]), c.cola[1] | (b2 & ~c.crudo[1])],
    };
  // Si el motor lo tenía apretado, este tick va suelto y sale en el próximo: si no, no vería el toque.
  const espera: Par = [c.cola[0] & c.leido[0], c.cola[1] & c.leido[1]];
  const leido: Par = [(b1 | c.cola[0]) & ~espera[0], (b2 | c.cola[1]) & ~espera[1]];
  return {
    partida: tickPartida(c.partida, deBits(leido[0]), deBits(leido[1])),
    crudo,
    leido,
    cola: espera,
  };
}

/** Número que resume todo el estado: si a los dos les da distinto, las pantallas se desfasaron. */
export function huella(c: Cuadro): number {
  const texto = JSON.stringify([c.partida.match, c.partida.pausa ?? 0, c.partida.espera, c.cola]);
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
