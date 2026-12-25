/**
 * El paquete que va por el canal rápido, una vez por cuadro. Lleva todos los botones que el otro
 * todavía no confirmó: si se pierde uno, el siguiente lo cubre y no hace falta pedirlo de nuevo.
 *
 * | bytes | qué |
 * |---|---|
 * | 1 | número de pelea (para descartar lo que quedó de la anterior) |
 * | 4 | tick por el que va |
 * | 1 | ventaja: cuántos ticks cree que va adelante |
 * | 4 | cuántos ticks del otro ya tiene |
 * | 4 | tick del primer botón |
 * | 2 × n | botones |
 */
import { TODOS } from './entradas';

export interface Paquete {
  readonly pelea: number;
  readonly tick: number;
  readonly ventaja: number;
  readonly recibidos: number;
  readonly desde: number;
  readonly bits: readonly number[];
}

const CABEZA = 14;
/** Más que esto no puede quedar sin confirmar; si llega algo más largo, no es de este juego. */
export const MAX_BITS = 64;

export function escribirPaquete(p: Paquete): Uint8Array<ArrayBuffer> {
  const bits = p.bits.slice(0, MAX_BITS);
  const v = new DataView(new ArrayBuffer(CABEZA + bits.length * 2));
  v.setUint8(0, p.pelea & 255);
  v.setUint32(1, p.tick);
  v.setInt8(5, Math.max(-128, Math.min(127, p.ventaja)));
  v.setUint32(6, p.recibidos);
  v.setUint32(10, p.desde);
  bits.forEach((b, i) => v.setUint16(CABEZA + i * 2, b));
  return new Uint8Array(v.buffer);
}

/** `null` si no tiene la forma esperada: viene de otra compu, no se le cree nada. */
export function leerPaquete(datos: ArrayBuffer | Uint8Array): Paquete | null {
  const u = datos instanceof Uint8Array ? datos : new Uint8Array(datos);
  const n = (u.byteLength - CABEZA) / 2;
  if (!Number.isInteger(n) || n < 0 || n > MAX_BITS) return null;
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength);
  return {
    pelea: v.getUint8(0),
    tick: v.getUint32(1),
    ventaja: v.getInt8(5),
    recibidos: v.getUint32(6),
    desde: v.getUint32(10),
    bits: Array.from({ length: n }, (_, i) => v.getUint16(CABEZA + i * 2) & TODOS),
  };
}
