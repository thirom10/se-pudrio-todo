/** Paloma de bloques, para usar con `Sueltos`. */
import { BoxGeometry } from 'three';
import { unir } from '../../scenes/geometria';
import { saltoPorOnda } from '../../scenes/sismo';
import type { Acomodar } from './Sueltos';

/** Salta, aletea y vuelve a su lugar. */
export const saltoDePaloma: Acomodar = (o, s, i, sismo) => {
  // Las de arriba también se enteran: se mide en el piso, abajo de cada una.
  const { y, k } = saltoPorOnda(sismo, s.x, s.z);
  o.position.set(s.x, s.piso + y * 1.8, s.z);
  o.rotation.set(0, s.giro + k * Math.PI * 2 * (i % 2 ? 1 : -1), Math.sin(k * 22) * 0.35 * (1 - k));
};

export const formaPaloma = () =>
  unir('paloma', () => [
    { g: new BoxGeometry(0.2, 0.11, 0.1), pos: [0, 0.12, 0], rot: [0, 0, 0.25] },
    { g: new BoxGeometry(0.12, 0.03, 0.08), pos: [-0.14, 0.08, 0], rot: [0, 0, 0.3] },
    { g: new BoxGeometry(0.07, 0.08, 0.065), pos: [0.1, 0.21, 0] },
    { g: new BoxGeometry(0.05, 0.02, 0.02), pos: [0.155, 0.205, 0] },
    { g: new BoxGeometry(0.012, 0.07, 0.012), pos: [0.01, 0.035, 0.025] },
    { g: new BoxGeometry(0.012, 0.07, 0.012), pos: [0.01, 0.035, -0.025] },
  ]);
