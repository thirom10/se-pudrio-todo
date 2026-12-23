import type { Ficha } from '../../characters/ficha';

/** Lo que recibe cada modelo de utilería. */
export interface PropsModelo {
  /** Se rompió (`accion: 'romper'`). */
  roto: boolean;
  /**
   * Ticks "visuales" desde que se rompió, leídos en cada cuadro (en cámara lenta avanzan más
   * despacio).
   */
  reloj?: () => number;
  /** Altura del centro del objeto sobre el piso: hasta ahí caen los pedazos. */
  altura?: () => number;
  /** Colores de `yo`, para lo que es parte de su cuerpo. */
  colores?: Ficha['colores'] | undefined;
}
