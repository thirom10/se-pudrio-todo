/** Dónde se dibuja cada tanque: entre dos ticks y, online, corrido lo que falta disimular de una corrección. */
import { vueltaCorta } from '../../carreras/motor/azar';
import { MAX_LOCALES } from '../../local/controles';
import { useTanques } from '../estado';
import type { Tanque } from '../motor/tipos';

export interface Visto {
  x: number;
  z: number;
  rumbo: number;
  torreta: number;
}

export function dondeSeVe(t: Tanque): Visto {
  const { alfa, enLinea } = useTanques.getState();
  const { previo: p } = t;
  const c = enLinea?.linea.corrimientos[t.n];
  const m = (a: number, b: number) => a + (b - a) * alfa;
  return {
    x: m(p.x, t.x) + (c?.x ?? 0),
    z: m(p.z, t.z) + (c?.z ?? 0),
    rumbo: p.rumbo + vueltaCorta(t.rumbo - p.rumbo) * alfa + (c?.rumbo ?? 0),
    torreta: p.torreta + vueltaCorta(t.torreta - p.torreta) * alfa,
  };
}
/** Los carteles con el nombre de cada uno, por parte de la pantalla: la escena los corre de lugar en cada cuadro. */
export const etiquetas: (HTMLElement | null)[][] = Array.from({ length: MAX_LOCALES }, () => []);
