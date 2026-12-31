/** Lo que manda un celular mientras se juega: la palanca y dos botones, en ocho bytes. */

export interface Entrada {
  /** -1 a 1; `y` positivo es para abajo en la pantalla, o sea hacia la cámara. */
  x: number;
  y: number;
  /** Botones apretados. */
  a: boolean;
  b: boolean;
  /** Se apretó recién: vale un solo tick. */
  tocoA: boolean;
  tocoB: boolean;
}
export const QUIETO: Entrada = Object.freeze({
  x: 0,
  y: 0,
  a: false,
  b: false,
  tocoA: false,
  tocoB: false,
});

/** Qué se dibuja en el celular. Lo que no está, no se usa en ese mini juego. */
export interface Mando {
  palanca: boolean;
  /** Qué dice cada botón. */
  a?: string;
  b?: string;
  /** Se maneja moviendo el celular (`celular/Gesto.tsx`). Al que no puede le queda lo de arriba. */
  gesto?: 'inclinar' | 'volante' | 'agitar' | 'lanzar';
}

/** Lo que el celular tiene que prestar en algunos mini juegos, con el permiso de cada uno. */
export type Sensor = 'movimiento' | 'camara';

/** Lo que un mini juego necesita en el celular y no es un joystick. `turno` cambia para empezar de cero. */
export type Extra =
  | { tipo: 'lienzo'; turno: number; colores: readonly string[]; puedeCambiar: boolean }
  | { tipo: 'escribir'; turno: number }
  /** La palabra del impostor, que ve solo su dueño; `null`, es el impostor. */
  | { tipo: 'secreto'; palabra: string | null; categoria: string }
  /** Elegir una. Se contesta con una acción con ese `id`. */
  | {
      tipo: 'elegir';
      turno: number;
      opciones: readonly { id: string; texto: string }[];
      elegida: string | null;
    }
  /**
   * Buscar un color con la cámara. `color` y `pasa` son números de `juegos/color/colores.ts`: el pedido (`null`,
   * todavía no se busca) y, para el que juega sin cámara, el que está pasando ahora. `van`, los que ya cazó.
   */
  | { tipo: 'color'; ronda: number; color: number | null; pasa: number | null; van: number };

/** Lo que manda un celular además de la palanca y los botones. */
export type DelCelular =
  /** Un tramo de trazo: x, y, x, y…, de 0 a 1. `sigue`, es del mismo trazo que el anterior. */
  | { t: 'trazo'; puntos: readonly number[]; color: number; sigue: boolean }
  | { t: 'borrar' }
  | { t: 'texto'; texto: string }
  /** Encontró el color. `foto`, chiquita, solo si habla directo con la pantalla; si no, vacía. */
  | { t: 'hallazgo'; ronda: number; foto: string }
  | { t: 'accion'; id: string };

/** El celular lleva la cuenta de los toques: si un paquete se pierde, el siguiente trae el total. */
export interface EstadoDeMando {
  x: number;
  y: number;
  a: boolean;
  b: boolean;
  toquesA: number;
  toquesB: number;
}
export const mandoSuelto = (): EstadoDeMando => ({
  x: 0,
  y: 0,
  a: false,
  b: false,
  toquesA: 0,
  toquesB: 0,
});

const TIPO = 7;
/** Distinto del largo de un ping (`conexion.ts`), que viaja por el mismo canal. */
const LARGO = 8;

const aByte = (v: number): number => Math.round(Math.max(-1, Math.min(1, v)) * 127);

export function empaquetar(e: EstadoDeMando, numero: number): Uint8Array<ArrayBuffer> {
  const v = new DataView(new ArrayBuffer(LARGO));
  v.setUint8(0, TIPO);
  v.setUint16(1, numero & 0xffff);
  v.setInt8(3, aByte(e.x));
  v.setInt8(4, aByte(e.y));
  v.setUint8(5, (e.a ? 1 : 0) | (e.b ? 2 : 0));
  v.setUint8(6, e.toquesA & 0xff);
  v.setUint8(7, e.toquesB & 0xff);
  return new Uint8Array(v.buffer);
}

/** Más toques que estos sin gastar no se guardan: que nadie quede saltando solo. */
const GUARDADOS = 12;

/** Del lado de la pantalla: junta los paquetes de uno y los convierte en lo que apretó en cada tick. */
export class LectorDeMando {
  private x = 0;
  private y = 0;
  private botones = 0;
  private numero: number | null = null;
  private toques: [number, number] = [0, 0];
  private pendientes: [number, number] = [0, 0];

  /** `false` si no es de un mando o llegó tarde. */
  recibir(datos: ArrayBuffer): boolean {
    if (datos.byteLength !== LARGO) return false;
    const v = new DataView(datos);
    if (v.getUint8(0) !== TIPO) return false;
    const numero = v.getUint16(1);
    const nuevos: [number, number] = [v.getUint8(6), v.getUint8(7)];
    if (this.numero !== null) {
      // Llegan desordenados: uno viejo no pisa al nuevo. La cuenta da la vuelta.
      const avance = (numero - this.numero) & 0xffff;
      if (avance === 0 || avance > 0x8000) return false;
      for (const i of [0, 1] as const) {
        const mas = (nuevos[i] - this.toques[i]) & 0xff;
        this.pendientes[i] = Math.min(GUARDADOS, this.pendientes[i] + mas);
      }
    }
    this.numero = numero;
    this.toques = nuevos;
    this.x = Math.max(-1, v.getInt8(3) / 127);
    this.y = Math.max(-1, v.getInt8(4) / 127);
    this.botones = v.getUint8(5);
    return true;
  }

  /** El número del último que entró. */
  get ultimo(): number {
    return this.numero ?? 0;
  }

  /** Lo de este tick. Cada toque sale una sola vez, aunque hayan llegado varios juntos. */
  leer(): Entrada {
    const toca = (i: 0 | 1): boolean => {
      if (this.pendientes[i] === 0) return false;
      this.pendientes[i]--;
      return true;
    };
    const [tocoA, tocoB] = [toca(0), toca(1)];
    return {
      x: this.x,
      y: this.y,
      a: tocoA || (this.botones & 1) !== 0,
      b: tocoB || (this.botones & 2) !== 0,
      tocoA,
      tocoB,
    };
  }

  /** Lo que se apretó antes de empezar no cuenta. */
  olvidarToques(): void {
    this.pendientes = [0, 0];
  }

  /** Se cortó: suelta todo. `deCero`, además, el próximo paquete es de una conexión nueva. */
  soltar(deCero = false): void {
    this.x = this.y = this.botones = 0;
    this.pendientes = [0, 0];
    if (deCero) this.numero = null;
  }
}
