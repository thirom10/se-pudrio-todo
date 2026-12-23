/**
 * Física de los pedazos que saltan (papas, tablas, espuma), calculada por fórmula: dado el tiempo
 * desde que salió, dónde está. Así la cámara lenta y volver a ver un tick dan siempre lo mismo.
 * Tiempos en ticks (60/s) y distancias en metros.
 */

/** Gravedad en m/tick². */
export const GRAVEDAD = 9.8 / 3600;

export interface Lanzado {
  /** Altura de salida y del piso. */
  y0: number;
  piso: number;
  /** Velocidad inicial hacia arriba (m/tick). */
  vy: number;
  /** Cuánto rebota: 0 se clava, 1 no pierde nada. */
  rebote: number;
  /** Ticks que sigue rodando después del último rebote. */
  rueda: number;
}

export interface Vuelo {
  y: number;
  /** Avance horizontal en ticks "efectivos": multiplicarlo por la velocidad horizontal. */
  avance: number;
  /** Ya no pica más. */
  quieto: boolean;
}

/** Vuelo con piques: cae, rebota cada vez menos y al final rueda hasta frenar. */
export function vuelo(p: Lanzado, t: number): Vuelo {
  let y = p.y0;
  let v = p.vy;
  let resta = Math.max(0, t);
  let avance = 0;
  let empuje = 1;
  for (let i = 0; i < 8; i++) {
    const cae = (v + Math.sqrt(Math.max(0, v * v + 2 * GRAVEDAD * (y - p.piso)))) / GRAVEDAD;
    if (resta <= cae) {
      return {
        y: Math.max(p.piso, y + v * resta - 0.5 * GRAVEDAD * resta * resta),
        avance: avance + empuje * resta,
        quieto: false,
      };
    }
    resta -= cae;
    avance += empuje * cae;
    v = (GRAVEDAD * cae - v) * p.rebote;
    y = p.piso;
    empuje *= 0.62;
    if (v < 0.008) break;
  }
  const rodado = p.rueda > 0 ? p.rueda * (1 - Math.exp(-resta / p.rueda)) : 0;
  return { y: p.piso, avance: avance + empuje * rodado, quieto: true };
}

/** Azar repetible: siempre los mismos pedazos para la misma semilla. */
export function azar(semilla: number): () => number {
  let s = (semilla * 48271) % 2147483647 || 1;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
