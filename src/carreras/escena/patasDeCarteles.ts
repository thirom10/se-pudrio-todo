/** Dónde va cada cartel del costado de la pista, y las patas que lo sostienen. */
import type { Pista } from '../motor/tipos';
import { PISO } from './cinta';
import type { Obra } from './obra';
import { Terreno } from './terreno';

export interface Cartel<N extends string> {
  dibujo: N;
  s: number;
  lado: 1 | -1;
  tam: readonly [ancho: number, alto: number];
  /** Altura de la parte de abajo. */
  alto?: number;
  lejos?: number;
}

/**
 * Dónde va cada cartel, un poco girado hacia los que vienen. Se calcula aparte para que
 * `patasDeCarteles` y el dibujo coincidan.
 */
export function lugar<N extends string>(pista: Pista, c: Cartel<N>) {
  // Girado, un cartel ancho asoma por arriba de la pared: se lo corre para atrás.
  const lejos = Math.max(c.lejos ?? 0.8, c.tam[0] * 0.36 + 0.4);
  const { x, z, giro } = new Terreno(pista).costado(c.s, c.lado, lejos);
  // Los que vienen ven el cartel en diagonal: se lo gira hacia ellos.
  return { x, z, giro: giro - c.lado * 0.75, y: PISO + (c.alto ?? 1.6) };
}

export function patasDeCarteles<N extends string>(
  o: Obra,
  pista: Pista,
  carteles: readonly Cartel<N>[],
): void {
  for (const c of carteles) {
    const { x, y, z, giro } = lugar(pista, c);
    const [w, h] = c.tam;
    o.en([x, 0, z], giro, () => {
      for (const s of [1, -1])
        o.bloque([s * w * 0.36, PISO, -0.16], [0.16, y - PISO + h, 0.16], '#5d636d');
      o.caja([0, y + h / 2, -0.06], [w + 0.24, h + 0.24, 0.1], '#2a2d33');
    });
  }
}
