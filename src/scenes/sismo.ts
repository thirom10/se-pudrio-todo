/**
 * Onda expansiva de los golpes pesados: qué tan fuerte tiembla el escenario, dónde pegó y hasta
 * dónde llegó la onda. La cinemática lo pone en cada cuadro y lo leen la oficina, las luces, los
 * papeles, la cámara y el posproceso.
 */
import type { V3 } from './encuadres';

export interface Sismo {
  /** Cuánto tiembla ahora: 0 quieto, 1 un gancho de los buenos. */
  fuerza: number;
  /** Tamaño de la onda (`ImpactoGuion.onda`); 0 si no hay. */
  onda: number;
  centro: V3;
  /** Ticks visuales desde el golpe. */
  hace: number;
  /** Hasta dónde llegó la onda, en metros. */
  radio: number;
}

const QUIETO: Sismo = { fuerza: 0, onda: 0, centro: [0, 0, 0], hace: 0, radio: 0 };
let actual: Sismo = QUIETO;

/** Velocidad de la onda (m/tick) y lo que tarda en apagarse el temblor (ticks). */
export const VELOCIDAD_ONDA = 0.17;
const APAGADO = 20;
/** Ticks visuales que se ve la onda. */
export const DURACION_ONDA = 48;

export function leerSismo(): Sismo {
  return actual;
}

export function ponerSismo(s: Sismo | null): void {
  actual = s ?? QUIETO;
}

/** Sismo de un golpe con onda, `hace` ticks visuales después. */
export function sismoDe(onda: number, centro: V3, hace: number): Sismo | null {
  if (onda <= 0 || hace < 0 || hace > DURACION_ONDA * 2) return null;
  return {
    fuerza: onda * Math.exp(-hace / APAGADO),
    onda,
    centro,
    hace,
    radio: hace * VELOCIDAD_ONDA,
  };
}

/** Salto de algo suelto en el piso cuando le pasa la onda por abajo (altura en metros). */
export function saltoPorOnda(s: Sismo, x: number, z: number): { y: number; k: number } {
  if (s.onda <= 0) return { y: 0, k: 0 };
  const lejos = Math.hypot(x - s.centro[0], z - s.centro[2]);
  const t = s.hace - lejos / VELOCIDAD_ONDA;
  const dura = 26;
  if (t <= 0 || t >= dura) return { y: 0, k: 0 };
  const k = t / dura;
  return { y: (4 * k * (1 - k) * 0.55 * s.onda) / (1 + lejos * 0.35), k };
}
