/**
 * De lo que mide el acelerómetro a lo que se está haciendo con el celular: inclinarlo, agitarlo o hacer el
 * gesto de tirar. Puro: acá no se toca el sensor (`movimiento.ts`).
 */

/** Una lectura, en m/s², con la gravedad incluida. */
export interface Medida {
  x: number;
  y: number;
  z: number;
}

const largo = (m: Medida): number => Math.hypot(m.x, m.y, m.z);
const acotar = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

/** Hasta acá cuenta la inclinación: con unos 27 grados la palanca está a fondo. */
const TOPE = 0.45;
const MUERTO = 0.1;

/**
 * Cuánto se inclinó respecto de tenerlo plano con la pantalla para arriba, como una palanca: `x` a la derecha,
 * `y` para el lado del que lo tiene. `giro` es cómo está puesta la pantalla (0, 90, 180 o 270).
 */
export function inclinacion(m: Medida, giro = 0): { x: number; y: number } {
  const g = largo(m);
  if (g < 1) return { x: 0, y: 0 };
  // El iPhone informa todo con el signo cambiado. Como acá la pantalla va para arriba, se nota solo.
  const s = m.z < 0 ? -1 : 1;
  const [x, y] = [(-m.x * s) / g / TOPE, (m.y * s) / g / TOPE];
  const a = (giro * Math.PI) / 180;
  const [c, d] = [Math.cos(a), Math.sin(a)];
  // Con 90, el celular está acostado con la parte de arriba para la izquierda: su abajo es la derecha del que mira.
  const [rx, ry] = [x * c + y * d, y * c - x * d];
  const l = Math.hypot(rx, ry);
  const k = l > 1 ? 1 / l : 1;
  return { x: rx * k, y: ry * k };
}

/**
 * Cuánto se bajó un lado del celular: de -1 a 1, positivo a la derecha. Sirve igual como volante, con el celular
 * parado, que acostado en la mano. `enIphone` da vuelta el signo cuando, por estar parado, no se nota solo.
 */
export function volante(m: Medida, giro = 0, enIphone = false): number {
  const g = largo(m);
  if (g < 1) return 0;
  const s = Math.abs(m.z) > g * 0.35 ? Math.sign(m.z) : enIphone ? -1 : 1;
  const a = (giro * Math.PI) / 180;
  const v = ((-m.x * Math.cos(a) + m.y * Math.sin(a)) * s) / g / TOPE;
  // Un pedacito muerto en el medio: nadie lo tiene perfectamente derecho.
  const sin = Math.abs(v) < MUERTO ? 0 : (v - Math.sign(v) * MUERTO) / (1 - MUERTO);
  return acotar(sin, -1, 1);
}

/** Separa el movimiento de la gravedad: lo que cambia despacio es la gravedad. */
export class SinGravedad {
  private g: Medida | null = null;
  private antes = 0;

  /** Lo que se movió, en m/s². `ahora` en milisegundos. */
  leer(m: Medida, ahora: number): number {
    if (!this.g) {
      [this.g, this.antes] = [{ ...m }, ahora];
      return 0;
    }
    const k = 1 - Math.exp(-acotar(ahora - this.antes, 0, 200) / 350);
    this.antes = ahora;
    const resto = largo({ x: m.x - this.g.x, y: m.y - this.g.y, z: m.z - this.g.z });
    for (const eje of ['x', 'y', 'z'] as const) this.g[eje] += (m[eje] - this.g[eje]) * k;
    return resto;
  }
}

/** Cuenta sacudones: cada vez que el movimiento pega un pico y afloja. */
export class Sacudones {
  private arriba = false;
  private ultimo = -Infinity;

  /** `true` una vez por sacudón. */
  pasar(fuerza: number, ahora: number): boolean {
    if (this.arriba) {
      if (fuerza < 5) this.arriba = false;
      return false;
    }
    if (fuerza < 9 || ahora - this.ultimo < 110) return false;
    this.arriba = true;
    this.ultimo = ahora;
    return true;
  }
}

/**
 * El gesto de tirar. No hace falta fuerza: con un movimiento corto de muñeca ya se llega al tope, así nadie
 * revolea el celular.
 */
export const TIRO = { empieza: 10, tope: 24, dura: 260 };

export class Tiro {
  private pico = 0;
  private desde = 0;

  /** La fuerza, de 0,15 a 1, cuando termina el gesto; `null` mientras tanto. */
  pasar(fuerza: number, ahora: number): number | null {
    if (this.pico === 0) {
      if (fuerza >= TIRO.empieza) [this.pico, this.desde] = [fuerza, ahora];
      return null;
    }
    this.pico = Math.max(this.pico, fuerza);
    // Terminó cuando afloja, o al ratito si sigue sacudiéndolo.
    if (fuerza > this.pico * 0.6 && ahora - this.desde < TIRO.dura) return null;
    const cuanto = acotar((this.pico - TIRO.empieza) / (TIRO.tope - TIRO.empieza), 0.15, 1);
    this.pico = 0;
    return cuanto;
  }
  olvidar(): void {
    this.pico = 0;
  }
}
