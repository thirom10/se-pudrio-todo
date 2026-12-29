/** Lo que usan las escenas y no es un componente. */
import { IcosahedronGeometry } from 'three';
import type { Obra } from '../../carreras/escena/obra';
import { unaVez } from '../../scenes/geometria';
import { poseEscena } from '../../scenes/poses';
import type { Pose } from '../../scenes/poses';
import { useMinis } from '../estado';
import type { Toma } from '../guion';
import type { Cuerpo } from '../motor/comun';
import type { Partida } from '../motor/tipos';

/** Dónde está dibujado cada uno, para que la cinemática le ponga la cámara adelante. */
export const posiciones: { x: number; y: number; z: number; rumbo: number }[] = [];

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

const suave = (k: number): number => k * k * (3 - 2 * k);
/**
 * Dónde va la cámara en la cinemática: `mira` y `desde`, y si cambia de golpe. `k`, cuánto va de la toma (0 a 1).
 */
export function tomaDeCamara(
  toma: Toma,
  k: number,
  e: Encuadre,
  d: number,
): {
  desde: readonly [number, number, number];
  mira: readonly [number, number, number];
  corte: boolean;
} | null {
  if (toma.plano === 'mapa') {
    // Entra bajito desde un costado y sube dando la vuelta.
    const v = suave(k);
    const lado = -1.05 + v * 0.95;
    const a = ((12 + (e.grados - 12) * v * 0.85) * Math.PI) / 180;
    const lejos = d * (0.62 + v * 0.3);
    const [cx, , cz] = e.centro;
    // Donde se juega mirando para arriba, como en el dibujo, igual muestra a la gente.
    const cy = Math.min(e.centro[1], 1);
    return {
      desde: [
        cx + Math.sin(lado) * Math.cos(a) * lejos,
        cy + 0.9 + Math.sin(a) * lejos,
        cz + Math.cos(lado) * Math.cos(a) * lejos,
      ],
      mira: [cx, cy + 0.6, cz],
      corte: false,
    };
  }
  const p = toma.plano === 'cara' ? posiciones[toma.quien ?? -1] : undefined;
  if (!p) return null;
  // De frente, apenas de costado, y acercándose.
  const a = p.rumbo + 0.3 - k * 0.25;
  const lejos = 2.35 - k * 0.5;
  return {
    desde: [p.x + Math.sin(a) * lejos, p.y + 1.7, p.z + Math.cos(a) * lejos],
    mira: [p.x, p.y + 1.62, p.z],
    corte: true,
  };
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
