/** Los de guardapolvo, y los disfrazados del acto. */
import type { V3 } from '../../../scenes/encuadres';
import { uno } from '../../escena/calle';
import type { Azar } from '../../escena/calle';
import type { Obra } from '../../escena/obra';

const PIEL = ['#d9a47c', '#c98f66', '#eabf9b', '#9c6b48'];
const PELO = ['#1a120e', '#4a2f1d', '#b98a45', '#2b1d15'];
const MOCHILA = ['#d8372f', '#2f6fae', '#ffd166', '#7a5cff', '#3d7a55'];

/** Chico de guardapolvo blanco y mochila. `brazos` arriba, el que alienta. */
export function alumno(o: Obra, pos: V3, giro: number, r: Azar, alienta = r() < 0.3): void {
  const piel = uno(r, PIEL);
  const pelo = uno(r, PELO);
  o.en(
    pos,
    giro,
    () => {
      for (const x of [-0.1, 0.1]) o.bloque([x, 0, 0], [0.14, 0.5, 0.16], '#2b3a55');
      o.bloque([0, 0.42, 0], [0.48, 0.98, 0.3], '#f7f7f3');
      o.caja([0, 0.9, 0.155], [0.03, 0.9, 0.01], '#c9ccd0');
      for (const x of [-0.31, 0.31])
        if (alienta)
          o.caja([x * 1.1, 1.55, 0], [0.13, 0.6, 0.14], '#f7f7f3', [0, 0, -Math.sign(x) * 0.3]);
        else o.caja([x, 1.1, 0], [0.13, 0.62, 0.14], '#f7f7f3');
      o.bloque([0, 1.42, 0], [0.28, 0.3, 0.28], piel);
      o.bloque([0, 1.68, -0.02], [0.31, 0.12, 0.31], pelo);
      if (r() < 0.45) o.caja([0, 1.5, -0.16], [0.3, 0.42, 0.08], pelo);
      o.caja([0, 1.05, -0.24], [0.36, 0.46, 0.2], uno(r, MOCHILA));
      // Escarapela.
      o.caja([-0.13, 1.22, 0.16], [0.09, 0.09, 0.02], '#74b2e2');
    },
    0.95,
  );
}

/** French y Beruti: galera, frac y paraguas. */
export function patriota(o: Obra, pos: V3, giro: number, frac: string): void {
  o.en(pos, giro, () => {
    for (const x of [-0.12, 0.12]) o.bloque([x, 0, 0], [0.17, 0.8, 0.19], '#f0e8d4');
    o.bloque([0, 0.75, 0], [0.5, 0.72, 0.3], frac);
    o.caja([0, 1.15, 0.16], [0.2, 0.5, 0.02], '#ffffff');
    o.caja([-0.34, 1.15, 0], [0.14, 0.62, 0.15], frac);
    o.caja([0.34, 1.4, 0.18], [0.14, 0.5, 0.15], frac, [-0.9, 0, 0]);
    o.bloque([0, 1.47, 0], [0.28, 0.3, 0.28], '#d9a47c');
    o.bloque([0, 1.75, 0], [0.5, 0.06, 0.5], '#17181b');
    o.cilindro([0, 1.98, 0], 0.17, 0.16, 0.42, '#17181b', 12);
    o.cilindro([0.36, 2, 0.42], 0.025, 0.025, 1.7, '#8a5a36', 6);
    o.cono([0.36, 2.95, 0.42], 1.05, 0.5, '#23262c', 8);
  });
}
