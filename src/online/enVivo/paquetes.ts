/**
 * Los dos paquetes que van por el canal rápido, una vez por cuadro. Cada uno repite todo lo que el otro
 * no confirmó: si se pierde, el siguiente lo cubre.
 *
 * | bytes | qué |
 * |---|---|
 * | 1 | número de partida (para descartar lo que quedó de la anterior) |
 * | 4 | tick por el que va el que manda |
 * | 2 | ventaja: cuántos ticks cree que le lleva al otro |
 * | 4 | hasta qué tick recibió |
 * | 4 | tick de los primeros botones |
 * | 1 | cuántos por tick: 1 si va para el que creó la sala, uno por persona si viene de él |
 * | 1 | cuántos ticks están confirmados; los que siguen son lo que el jefe sabe hasta ahora |
 * | 2 × n | botones |
 */

export interface Paquete {
  readonly numero: number;
  readonly tick: number;
  readonly ventaja: number;
  readonly recibidos: number;
  readonly desde: number;
  /** Por tick, los botones de cada uno. */
  readonly cuadros: readonly (readonly number[])[];
  /** Los ticks que siguen a esos, sin confirmar: `NADA` si de alguno todavía no se sabe. */
  readonly adelantados?: readonly (readonly number[])[];
}

/** Todavía no llegó. */
export const NADA = 0xffff;

const CABEZA = 17;
export const MAX_CUADROS = 90;
/** Cuántos ticks entran en un paquete de internet sin que se parta: 6 personas × 90, 8 × 67. */
export const entran = (ancho: number): number => Math.min(MAX_CUADROS, Math.floor(540 / ancho));

export function escribirPaquete(p: Paquete): Uint8Array<ArrayBuffer> {
  const ancho = (p.cuadros[0] ?? p.adelantados?.[0])?.length ?? 1;
  const firmes = p.cuadros.slice(0, entran(ancho));
  // Si no entraron todos los confirmados, lo que sigue no sirve de nada.
  const resto = firmes.length === p.cuadros.length ? (p.adelantados ?? []) : [];
  const cuadros = [...firmes, ...resto].slice(0, entran(ancho));
  const v = new DataView(new ArrayBuffer(CABEZA + cuadros.length * ancho * 2));
  v.setUint8(0, p.numero & 255);
  v.setUint32(1, p.tick);
  v.setInt16(5, Math.max(-32768, Math.min(32767, p.ventaja)));
  v.setUint32(7, p.recibidos);
  v.setUint32(11, p.desde);
  v.setUint8(15, ancho);
  v.setUint8(16, firmes.length);
  let i = CABEZA;
  for (const c of cuadros) for (const b of c) v.setUint16((i += 2) - 2, b);
  return new Uint8Array(v.buffer);
}

/** `null` si no tiene la forma esperada: viene de otra compu, no se le cree nada. */
export function leerPaquete(
  datos: ArrayBuffer | Uint8Array,
  ancho: number,
  limpiar: (bits: number) => number,
): Paquete | null {
  const u = datos instanceof Uint8Array ? datos : new Uint8Array(datos);
  const n = (u.byteLength - CABEZA) / 2 / ancho;
  if (!Number.isInteger(n) || n < 0 || n > entran(ancho)) return null;
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength);
  if (n > 0 && v.getUint8(15) !== ancho) return null;
  const firmes = v.getUint8(16);
  if (firmes > n) return null;
  const todos = Array.from({ length: n }, (_, i) =>
    Array.from({ length: ancho }, (_, j) => {
      const bits = v.getUint16(CABEZA + (i * ancho + j) * 2);
      return i >= firmes && bits === NADA ? NADA : limpiar(bits);
    }),
  );
  return {
    numero: v.getUint8(0),
    tick: v.getUint32(1),
    ventaja: v.getInt16(5),
    recibidos: v.getUint32(7),
    desde: v.getUint32(11),
    cuadros: todos.slice(0, firmes),
    ...(n > firmes ? { adelantados: todos.slice(firmes) } : {}),
  };
}
