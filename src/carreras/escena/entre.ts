/** Dónde dibujar un kart: entre el tick anterior y el actual, para que no salte en pantallas rápidas. */
import { vueltaCorta } from '../motor/azar';
import type { Kart } from '../motor/tipos';

export function entre(k: Kart, alfa: number) {
  const { previo: p } = k;
  const m = (a: number, b: number) => a + (b - a) * alfa;
  return {
    x: m(p.x, k.x),
    y: m(p.y, k.y),
    z: m(p.z, k.z),
    rumbo: p.rumbo + vueltaCorta(k.rumbo - p.rumbo) * alfa,
    desvio: m(p.desvio, k.desvio),
  };
}
