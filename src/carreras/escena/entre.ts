/**
 * Dónde dibujar un kart: entre el tick anterior y el actual, para que no salte en pantallas rápidas.
 * Online, además, corrido lo que falta disimular de una corrección.
 */
import { vueltaCorta } from '../motor/azar';
import type { Kart } from '../motor/tipos';
import type { Corrimiento } from '../../online/enVivo/linea';

export function entre(k: Kart, alfa: number, c?: Corrimiento) {
  const { previo: p } = k;
  const m = (a: number, b: number) => a + (b - a) * alfa;
  return {
    x: m(p.x, k.x) + (c?.x ?? 0),
    y: m(p.y, k.y) + (c?.y ?? 0),
    z: m(p.z, k.z) + (c?.z ?? 0),
    rumbo: p.rumbo + vueltaCorta(k.rumbo - p.rumbo) * alfa + (c?.rumbo ?? 0),
    desvio: m(p.desvio, k.desvio),
  };
}
