/** Cómo se reparte la pantalla. Puro: en partes de 0 a 1, desde arriba a la izquierda. */
export interface Recuadro {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** De a dos: uno arriba del otro (`filas`), que muestra más para los costados, o al lado (`columnas`). */
export type Forma = 'filas' | 'columnas';

const de = (x: number, y: number, w: number, h: number): Recuadro => ({ x, y, w, h });

export function recuadrosDe(cuantos: number, forma: Forma): Recuadro[] {
  if (cuantos < 2) return [de(0, 0, 1, 1)];
  if (cuantos === 2)
    return forma === 'filas'
      ? [de(0, 0, 1, 0.5), de(0, 0.5, 1, 0.5)]
      : [de(0, 0, 0.5, 1), de(0.5, 0, 0.5, 1)];
  const arriba = [de(0, 0, 0.5, 0.5), de(0.5, 0, 0.5, 0.5)];
  // De a tres, el tercero se queda con todo lo de abajo: mejor que un cuarto vacío.
  return cuantos === 3
    ? [...arriba, de(0, 0.5, 1, 0.5)]
    : [...arriba, de(0, 0.5, 0.5, 0.5), de(0.5, 0.5, 0.5, 0.5)];
}

const GRADOS = 180 / Math.PI;
/** Lo más ancho que se mira sin que los costados se vean estirados (grados). */
const ANCHO_MAXIMO = 114;
/** El ángulo vertical de la cámara: en una parte muy apaisada se cierra. */
export const fovPara = (aspecto: number, fov: number): number =>
  Math.min(fov, 2 * GRADOS * Math.atan(Math.tan(ANCHO_MAXIMO / 2 / GRADOS) / aspecto));

/** Un color por jugador, para el borde de su parte y su lugar en el menú. */
export const COLORES_LOCALES = ['#ff7b39', '#4cc9f0', '#a3e635', '#f472d0'] as const;

/** Lo que se le saca a la imagen cuando la compu no llega. Son varias escenas por cuadro: va sin efectos. */
export const NIVELES_DIVIDIDA = [
  { dpr: 1, sombras: true },
  { dpr: 1, sombras: false },
  { dpr: 0.75, sombras: false },
  { dpr: 0.6, sombras: false },
] as const;
/** Donde cada parte lleva sus propias sombras, de a tres o más se arranca sin ellas. */
export const nivelInicial = (cuantos: number, sombraPorVista: boolean): number =>
  sombraPorVista && cuantos > 2 ? 1 : 0;
