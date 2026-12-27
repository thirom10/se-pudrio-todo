/**
 * Los paquetes del canal rápido en un grupo. Como en `paquete.ts`, cada uno lleva todo lo que el otro
 * todavía no confirmó: si se pierde, el siguiente lo cubre.
 *
 * **Ida**, de un invitado al jefe: sus botones y cuántos tiene de cada uno.
 * **Vuelta**, del jefe a un invitado: los botones de todos los demás y quiénes se fueron. Lo de los que se
 * fueron viaja en cada paquete a propósito: así nadie puede enterarse de botones posteriores a una baja
 * sin enterarse de la baja.
 */
import { TODOS } from './entradas';
import { MAX_BITS } from './paquete';

/** Más jugadores que esto no hay en ningún grupo. */
const MAX_JUGADORES = 8;

/** Botones seguidos de un jugador, desde el tick `desde`. */
export interface Tira {
  readonly jugador: number;
  /** Cuántos ticks cree ese jugador que va adelante del otro que está peleando. */
  readonly ventaja: number;
  readonly desde: number;
  readonly bits: readonly number[];
}

export interface Ida {
  readonly pelea: number;
  readonly tick: number;
  readonly ventaja: number;
  /** De cuántos ticks tiene los botones, por jugador. */
  readonly recibidos: readonly number[];
  readonly desde: number;
  readonly bits: readonly number[];
}

export interface Vuelta {
  readonly pelea: number;
  /** Número de paquete, para reconocer a los que llegan tarde. */
  readonly orden: number;
  /** De cuántos ticks tiene el jefe los botones del que recibe esto. */
  readonly recibidos: number;
  readonly bajas: readonly (readonly [jugador: number, desde: number])[];
  readonly tiras: readonly Tira[];
}

const acotar = (v: number) => Math.max(-128, Math.min(127, v));

/** Escribe y lee en fila; al leer, pasarse del final tira. */
function escribir(largo: number) {
  const v = new DataView(new ArrayBuffer(largo));
  let i = 0;
  return {
    u8: (n: number) => (v.setUint8(i, n & 255), (i += 1)),
    i8: (n: number) => (v.setInt8(i, acotar(n)), (i += 1)),
    u16: (n: number) => (v.setUint16(i, n), (i += 2)),
    u32: (n: number) => (v.setUint32(i, n), (i += 4)),
    listo: () => new Uint8Array(v.buffer),
  };
}
function leer(datos: ArrayBuffer | Uint8Array) {
  const u = datos instanceof Uint8Array ? datos : new Uint8Array(datos);
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength);
  let i = 0;
  const corre = (n: number) => (i += n) - n;
  return {
    u8: () => v.getUint8(corre(1)),
    i8: () => v.getInt8(corre(1)),
    u16: () => v.getUint16(corre(2)),
    u32: () => v.getUint32(corre(4)),
    quedan: () => u.byteLength - i,
  };
}
type Lector = ReturnType<typeof leer>;
const lista = <T>(n: number, uno: () => T): T[] => Array.from({ length: n }, uno);
/** Viene de otra compu: si no tiene la forma esperada no se le cree nada. */
function intentar<T>(datos: ArrayBuffer | Uint8Array, como: (l: Lector) => T | null): T | null {
  try {
    const l = leer(datos);
    const r = como(l);
    return l.quedan() === 0 ? r : null;
  } catch {
    return null;
  }
}

export function escribirIda(p: Ida): Uint8Array<ArrayBuffer> {
  const bits = p.bits.slice(0, MAX_BITS);
  const e = escribir(12 + p.recibidos.length * 4 + bits.length * 2);
  e.u8(p.pelea);
  e.u32(p.tick);
  e.i8(p.ventaja);
  e.u8(p.recibidos.length);
  p.recibidos.forEach(e.u32);
  e.u32(p.desde);
  e.u8(bits.length);
  bits.forEach(e.u16);
  return e.listo();
}

export const leerIda = (datos: ArrayBuffer | Uint8Array): Ida | null =>
  intentar(datos, (l) => {
    const [pelea, tick, ventaja, cuantos] = [l.u8(), l.u32(), l.i8(), l.u8()];
    if (cuantos > MAX_JUGADORES) return null;
    const recibidos = lista(cuantos, l.u32);
    const desde = l.u32();
    const bits = lista(l.u8(), () => l.u16() & TODOS);
    return bits.length > MAX_BITS ? null : { pelea, tick, ventaja, recibidos, desde, bits };
  });

export function escribirVuelta(p: Vuelta): Uint8Array<ArrayBuffer> {
  const tiras = p.tiras.map((t) => ({ ...t, bits: t.bits.slice(0, MAX_BITS) }));
  const largo = tiras.reduce((n, t) => n + 7 + t.bits.length * 2, 11 + p.bajas.length * 5);
  const e = escribir(largo);
  e.u8(p.pelea);
  e.u32(p.orden);
  e.u32(p.recibidos);
  e.u8(p.bajas.length);
  for (const [jugador, desde] of p.bajas) {
    e.u8(jugador);
    e.u32(desde);
  }
  e.u8(tiras.length);
  for (const t of tiras) {
    e.u8(t.jugador);
    e.i8(t.ventaja);
    e.u32(t.desde);
    e.u8(t.bits.length);
    t.bits.forEach(e.u16);
  }
  return e.listo();
}

export const leerVuelta = (datos: ArrayBuffer | Uint8Array): Vuelta | null =>
  intentar(datos, (l) => {
    const [pelea, orden, recibidos, cuantasBajas] = [l.u8(), l.u32(), l.u32(), l.u8()];
    if (cuantasBajas > MAX_JUGADORES) return null;
    const bajas = lista(cuantasBajas, () => [l.u8(), l.u32()] as const);
    const cuantas = l.u8();
    if (cuantas > MAX_JUGADORES) return null;
    const tiras = lista(cuantas, () => {
      const [jugador, ventaja, desde] = [l.u8(), l.i8(), l.u32()];
      return { jugador, ventaja, desde, bits: lista(l.u8(), () => l.u16() & TODOS) };
    });
    return { pelea, orden, recibidos, bajas, tiras };
  });
