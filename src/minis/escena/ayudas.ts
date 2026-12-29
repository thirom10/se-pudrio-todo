/** Lo que usan las escenas y no es un componente. */
import { IcosahedronGeometry } from 'three';
import type { Obra } from '../../carreras/escena/obra';
import { unaVez } from '../../scenes/geometria';
import { poseEscena } from '../../scenes/poses';
import type { Pose } from '../../scenes/poses';
import { useMinis } from '../estado';
import type { Cuerpo } from '../motor/comun';
import type { Partida } from '../motor/tipos';

export interface Encuadre {
  centro: readonly [number, number, number];
  /** Medio ancho y medio fondo de lo que tiene que entrar (m). */
  medioX: number;
  medioZ: number;
  /** Desde qué tan arriba mira: 0 de frente, 90 desde el techo. */
  grados: number;
}

/** Cuánto tiembla la cámara; la escena lo va calmando. */
export const temblor = { ahora: 0 };
export const sacudir = (fuerza: number): void => {
  temblor.ahora = Math.max(temblor.ahora, fuerza);
};

/** Se aleja lo justo para que entre todo, en una tele ancha o en una ventana cuadrada. */
export function distanciaPara(e: Encuadre, fov: number, aspecto: number): number {
  const a = (e.grados * Math.PI) / 180;
  const t = Math.tan((fov * Math.PI) / 360);
  // El borde de adelante está más cerca que el centro, y el de atrás más lejos.
  const cerca = e.medioZ * Math.cos(a);
  const baja = e.medioZ * Math.sin(a);
  const porAncho = (e.medioX + 0.6) / (t * aspecto) + cerca;
  const adelante = (baja + 0.5) / (t * 0.93) + cerca;
  // Atrás tienen que entrar parados, con su nombre, y arriba van las placas.
  const atras = (baja + 2.5 * Math.cos(a)) / (t * 0.8) - cerca;
  return Math.max(porAncho, adelante, atras);
}

/** Camina según lo que avanzó: los pies no patinan. */
export const pasoDe = (c: Pick<Cuerpo, 'andado' | 'vx' | 'vz'>, t: number): Pose =>
  Math.hypot(c.vx, c.vz) > 0.35
    ? poseEscena('stroll', (c.andado * 3.1) / 8)
    : poseEscena('stand', t);

export const bocha = () => unaVez('mini-bocha', () => new IcosahedronGeometry(1, 3));

/** La partida del momento, para leer en un `useFrame`. */
export const partidaDe = <P extends Partida>(): P | null => useMinis.getState().partida as P | null;

/** Un cuarto con su piso, la pared del fondo y dos ventanas. */
export function cuarto(o: Obra, medioX: number, fondo: number, piso: string, y = 0): void {
  o.caja([0, y - 0.1, 0], [medioX * 2 + 14, 0.2, 26], piso);
  o.bloque([0, y, fondo - 0.2], [medioX * 2 + 14, 5, 0.3], '#4a5470');
  o.bloque([0, y, fondo], [medioX * 2 + 14, 0.35, 0.2], '#2b3145');
  for (const x of [-medioX * 0.7, medioX * 0.7]) {
    o.caja([x, y + 2.7, fondo], [2.9, 1.9, 0.12], '#e8e4da');
    o.caja([x, y + 2.7, fondo + 0.05], [2.6, 1.6, 0.1], '#8fc4f0');
    o.caja([x, y + 2.7, fondo + 0.09], [0.1, 1.6, 0.1], '#e8e4da');
  }
}
