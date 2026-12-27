/**
 * Los dos paquetes que van por el canal rápido, una vez por cuadro. Cada uno repite todo lo que el otro
 * no confirmó: si se pierde, el siguiente lo cubre.
 *
 * | bytes | qué |
 * |---|---|
 * | 1 | número de carrera (para descartar lo que quedó de la anterior) |
 * | 4 | tick por el que va el que manda |
 * | 2 | ventaja: cuántos ticks cree que le lleva al otro |
 * | 4 | hasta qué tick recibió |
 * | 4 | tick del primer volante |
 * | 1 | volantes por tick: 1 si va para el que creó la sala, uno por persona si viene de él |
 * | 2 × n | volantes |
 */
import { limpiar } from './volantes';

export interface Paquete {
  readonly carrera: number;
  readonly tick: number;
  readonly ventaja: number;
  readonly recibidos: number;
  readonly desde: number;
  /** Por tick, un volante de cada uno. */
  readonly cuadros: readonly (readonly number[])[];
}

const CABEZA = 16;
/** Entra en un paquete de internet sin partirse (6 personas × 90 ticks). */
export const MAX_CUADROS = 90;

export function escribirPaquete(p: Paquete): Uint8Array<ArrayBuffer> {
  const cuadros = p.cuadros.slice(0, MAX_CUADROS);
  const ancho = cuadros[0]?.length ?? 1;
  const v = new DataView(new ArrayBuffer(CABEZA + cuadros.length * ancho * 2));
  v.setUint8(0, p.carrera & 255);
  v.setUint32(1, p.tick);
  v.setInt16(5, Math.max(-32768, Math.min(32767, p.ventaja)));
  v.setUint32(7, p.recibidos);
  v.setUint32(11, p.desde);
  v.setUint8(15, ancho);
  let i = CABEZA;
  for (const c of cuadros) for (const b of c) v.setUint16((i += 2) - 2, b);
  return new Uint8Array(v.buffer);
}

/** `null` si no tiene la forma esperada: viene de otra compu, no se le cree nada. */
export function leerPaquete(datos: ArrayBuffer | Uint8Array, ancho: number): Paquete | null {
  const u = datos instanceof Uint8Array ? datos : new Uint8Array(datos);
  const n = (u.byteLength - CABEZA) / 2 / ancho;
  if (!Number.isInteger(n) || n < 0 || n > MAX_CUADROS) return null;
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength);
  if (n > 0 && v.getUint8(15) !== ancho) return null;
  return {
    carrera: v.getUint8(0),
    tick: v.getUint32(1),
    ventaja: v.getInt16(5),
    recibidos: v.getUint32(7),
    desde: v.getUint32(11),
    cuadros: Array.from({ length: n }, (_, i) =>
      Array.from({ length: ancho }, (_, j) => limpiar(v.getUint16(CABEZA + (i * ancho + j) * 2))),
    ),
  };
}
