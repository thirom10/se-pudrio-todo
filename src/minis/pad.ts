/**
 * El celular como un joystick entero, para los juegos que no son los mini juegos: dos palancas y hasta
 * dieciséis botones, con la misma numeración que un joystick de verdad (`src/ui/mandos.ts`).
 *
 * La pantalla dice qué botones se dibujan (`Pad`); acá está lo que viaja y cómo se lee del otro lado.
 */

/** Dónde va un botón: con el pulgar derecho, arriba con un índice, o chico en el renglón de arriba. */
export type Zona = 'cara' | 'izquierda' | 'derecha' | 'chico';

export interface BotonDePad {
  /** El número que tiene en un joystick estándar. */
  i: number;
  texto: string;
  zona: Zona;
  /** El que más se usa: más grande o de color. */
  fuerte?: boolean;
  /** Queda apretado al soltarlo, hasta que se toca uno que lo suelta. */
  queda?: boolean;
  suelta?: number;
}

export interface Pad {
  /** Si cambia, se suelta todo lo que estaba apretado. */
  id: string;
  /** En los menús, flechas; jugando, la palanca. */
  mueve: 'flechas' | 'palanca';
  /** La segunda palanca, en lugar de los botones del pulgar derecho. Un toque corto aprieta `toque`. */
  mira?: { texto: string; toque: number };
  botones: readonly BotonDePad[];
}

export const BOTONES = 16;
const TIPO = 8;
/** Distinto de los demás paquetes que van por el mismo canal: el del mando simple y los pings. */
const LARGO = 17;

const aByte = (v: number): number => Math.round(Math.max(-1, Math.min(1, v)) * 127);

/** Del lado del celular: lo que se está apretando. Lleva la cuenta de los toques, por si se pierde un paquete. */
export class PadEnMano {
  private readonly ejes = [0, 0, 0, 0];
  private apretados = 0;
  private readonly cuentas = new Uint8Array(BOTONES);
  private readonly alCambiar: () => void;
  constructor(alCambiar: () => void) {
    this.alCambiar = alCambiar;
  }

  boton(i: number, si: boolean): void {
    if (((this.apretados >> i) & 1) === (si ? 1 : 0)) return;
    this.apretados ^= 1 << i;
    if (si) this.cuentas[i] = (this.cuentas[i]! + 1) & 15;
    this.alCambiar();
  }

  /** `cual`: 0, la de moverse; 1, la de mirar. */
  palanca(cual: 0 | 1, x: number, y: number): void {
    this.ejes[cual * 2] = x;
    this.ejes[cual * 2 + 1] = y;
    this.alCambiar();
  }

  soltar(): void {
    this.ejes.fill(0);
    this.apretados = 0;
  }

  empaquetar(numero: number): Uint8Array<ArrayBuffer> {
    const v = new DataView(new ArrayBuffer(LARGO));
    v.setUint8(0, TIPO);
    v.setUint16(1, numero & 0xffff);
    this.ejes.forEach((e, k) => v.setInt8(3 + k, aByte(e)));
    v.setUint16(7, this.apretados);
    for (let k = 0; k < BOTONES / 2; k++)
      v.setUint8(9 + k, (this.cuentas[k * 2]! << 4) | this.cuentas[k * 2 + 1]!);
    return new Uint8Array(v.buffer);
  }
}

/** Lo que se ve de un pad: igual que un `Gamepad`. */
export interface PadLeido {
  readonly buttons: readonly { readonly pressed: boolean }[];
  readonly axes: readonly number[];
}
const SI = Object.freeze({ pressed: true });
const NO = Object.freeze({ pressed: false });
export const PAD_SUELTO: PadLeido = Object.freeze({
  buttons: Object.freeze(Array.from({ length: BOTONES }, () => NO)),
  axes: Object.freeze([0, 0, 0, 0]),
});

/**
 * Lo menos que se ve apretado un botón, y suelto entre dos toques (ms). Los juegos miran el joystick una vez
 * por cuadro, y un toque puede empezar y terminar entre dos miradas: así ninguno se pierde.
 */
const APRETADO = 50;
const SUELTO = 34;
/** Más toques que estos sin mostrar no se guardan: que no siga pegando solo. */
const GUARDADOS = 3;

/** Del lado de la pantalla: junta los paquetes de uno y muestra un joystick. */
export class LectorDePad {
  private ejes = [0, 0, 0, 0];
  private real = 0;
  private numero: number | null = null;
  private cuentas = new Uint8Array(BOTONES);
  private readonly pendientes = new Uint8Array(BOTONES);
  private visible = 0;
  /** Cuándo cambió lo que se ve de cada botón. */
  private readonly desde = new Float64Array(BOTONES).fill(-Infinity);
  /** La última vez que se lo tocó: para saber si alguien juega con este. */
  usado = -Infinity;

  /** `false` si no es de un pad o llegó tarde. */
  recibir(datos: ArrayBuffer, ahora = performance.now()): boolean {
    if (datos.byteLength !== LARGO) return false;
    const v = new DataView(datos);
    if (v.getUint8(0) !== TIPO) return false;
    const numero = v.getUint16(1);
    const nuevas = new Uint8Array(BOTONES);
    for (let k = 0; k < BOTONES; k++) {
      const par = v.getUint8(9 + (k >> 1));
      nuevas[k] = k % 2 ? par & 15 : par >> 4;
    }
    if (this.numero !== null) {
      // Llegan desordenados: uno viejo no pisa al nuevo. La cuenta da la vuelta.
      const avance = (numero - this.numero) & 0xffff;
      if (avance === 0 || avance > 0x8000) return false;
      for (let k = 0; k < BOTONES; k++) {
        const mas = (nuevas[k]! - this.cuentas[k]!) & 15;
        this.pendientes[k] = Math.min(GUARDADOS, this.pendientes[k]! + mas);
      }
    }
    this.numero = numero;
    this.cuentas = nuevas;
    this.ejes = [0, 1, 2, 3].map((k) => Math.max(-1, v.getInt8(3 + k) / 127));
    this.real = v.getUint16(7);
    if (this.real || this.ejes.some((e) => e !== 0)) this.usado = ahora;
    return true;
  }

  /** Se puede llamar las veces que haga falta en un cuadro: todas ven lo mismo. */
  leer(ahora = performance.now()): PadLeido {
    for (let k = 0; k < BOTONES; k++) {
      const bit = 1 << k;
      const hace = ahora - this.desde[k]!;
      const quiere = (this.real & bit) !== 0;
      if (this.visible & bit) {
        if (hace < APRETADO || (quiere && !this.pendientes[k])) continue;
      } else {
        if (hace < SUELTO || (!quiere && !this.pendientes[k])) continue;
        if (this.pendientes[k]) this.pendientes[k]!--;
      }
      this.visible ^= bit;
      this.desde[k] = ahora;
    }
    return {
      buttons: Array.from({ length: BOTONES }, (_, k) => ((this.visible >> k) & 1 ? SI : NO)),
      axes: this.ejes,
    };
  }

  /** Cambió lo que se juega: lo que se apretó antes no cuenta. */
  olvidarToques(): void {
    this.pendientes.fill(0);
  }

  /** Se cortó. */
  soltar(): void {
    this.ejes = [0, 0, 0, 0];
    this.real = 0;
    this.olvidarToques();
  }
}
