/**
 * Calidad automática: si el equipo no llega, baja un escalón (primero resolución, después
 * efectos). Puro: la escena le pasa cuánto tardó cada frame y aplica el nivel que devuelve.
 */
export interface Nivel {
  /** Tope del `devicePixelRatio`. */
  dpr: number;
  /** Brillo, viñeta y suavizado. */
  efectos: boolean;
}

export const NIVELES: readonly Nivel[] = [
  { dpr: 1.5, efectos: true },
  { dpr: 1.25, efectos: true },
  { dpr: 1, efectos: true },
  { dpr: 1, efectos: false },
  { dpr: 0.75, efectos: false },
];

/** Un frame es lento si tarda más que esto (menos de ~45 fps). */
export const FRAME_LENTO = 0.022;
/** Segundos lentos (netos) antes de bajar un escalón. */
export const PACIENCIA = 1.5;

export interface Medidor {
  nivel: number;
  /** Segundos lentos acumulados; los frames rápidos lo descuentan. */
  lento: number;
}

export const MEDIDOR_INICIAL: Medidor = { nivel: 0, lento: 0 };
/** Un celular arranca ya sin efectos: esperar a que se note lento es hacerlo sufrir. */
export const MEDIDOR_DE_TELEFONO: Medidor = { nivel: 3, lento: 0 };

/** `ultimo` es el escalón más bajo al que se puede llegar. */
export function medir(m: Medidor, dt: number, ultimo = NIVELES.length - 1): Medidor {
  // Un salto enorme es una pestaña que volvió o una carga, no un equipo lento.
  if (!Number.isFinite(dt) || dt <= 0 || dt > 0.25) return m;
  const lento = Math.max(0, m.lento + (dt > FRAME_LENTO ? dt : -dt * 2));
  if (lento < PACIENCIA) return { nivel: m.nivel, lento };
  return { nivel: Math.min(ultimo, m.nivel + 1), lento: 0 };
}
