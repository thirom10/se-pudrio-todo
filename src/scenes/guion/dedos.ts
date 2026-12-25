import { bloque, unir } from '../geometria';
import type { Pieza } from '../geometria';

/** Radio de lo que agarran: la botella y la lata. */
export const RADIO = 0.043;

/**
 * Dedos cerrados sobre la botella: cuatro que la rodean por adelante y el pulgar del otro lado. La
 * palma es la del luchador, que queda atrás (en -z de la botella).
 */
export const dedos = () =>
  unir('dedos-botella', () => {
    const alto = 0.027;
    const afuera = RADIO + 0.0125;
    const falange = (y: number, a: number, largo: number): Pieza => ({
      g: bloque(largo, alto, 0.026, 0.008),
      pos: [Math.sin(a) * afuera, y, Math.cos(a) * afuera],
      rot: [0, a, 0],
    });
    return [
      // Palma apoyada en el vidrio y el talón de la mano hacia la muñeca.
      { g: bloque(0.112, 0.122, 0.034, 0.014), pos: [-0.006, 0, -(RADIO + 0.014)] },
      { g: bloque(0.098, 0.1, 0.05, 0.02), pos: [0, 0, -(RADIO + 0.045)] },
      ...[-1.5, -0.5, 0.5, 1.5].flatMap((i) => {
        const y = i * (alto + 0.0025);
        const corto = Math.abs(i) > 1 ? 0.92 : 1;
        return [
          falange(y, -2.15, 0.046),
          falange(y, -1.36, 0.047 * corto),
          falange(y, -0.55, 0.047 * corto),
          falange(y, 0.18 * corto, 0.036 * corto),
        ];
      }),
      // Pulgar, cruzado más arriba.
      { ...falange(0.03, 2.2, 0.046), rot: [0, 2.2, 0.3] },
      { ...falange(0.045, 1.42, 0.044), rot: [0, 1.42, 0.25] },
    ];
  });
