/**
 * Lo que aprieta uno en un tick, en un número de 15 bits: es lo único que viaja mientras se juega. Hay dos formas:
 *
 * - **Con la torreta al frente** (teclado o joystick solos): los primeros 2048, con el acelerador en 15 posiciones y
 *   el giro en 63.
 * - **Apuntando aparte** (mouse o stick derecho): el resto. El acelerador y el giro van más gruesos, y lo que sobra
 *   es para la puntería, que queda en pasos de menos de un grado.
 */
export interface Mando {
  /** De -1 (marcha atrás) a 1. */
  avanza: number;
  /** De -1 (derecha) a 1 (izquierda). */
  gira: number;
  dispara: boolean;
  /** Para dónde apuntar (radianes, como `rumbo`). `null`, para donde mira el tanque. */
  mira: number | null;
}

const AVANCE = 7;
const GIRO = 31;
/** Las mismas dos, cuando también viaja la puntería. */
const AVANCE_GRUESO = 2;
const GIRO_GRUESO = 3;
const [AVANCES, GIROS] = [AVANCE_GRUESO * 2 + 1, GIRO_GRUESO * 2 + 1];
/** En cuántas direcciones se puede apuntar: las que entran. */
export const DIRECCIONES = 438;
const APARTE = 2048;
const TOPE = APARTE + 2 * AVANCES * GIROS * DIRECCIONES;
const VUELTA = Math.PI * 2;

const entero = (v: number, pasos: number) =>
  Math.round(Math.max(-1, Math.min(1, v || 0)) * pasos) + pasos;

export function aBits({
  avanza,
  gira,
  dispara,
  mira = null,
}: Omit<Mando, 'mira'> & { mira?: number | null }): number {
  const tira = dispara ? 1 : 0;
  if (mira === null || !Number.isFinite(mira))
    return tira | (entero(avanza, AVANCE) << 1) | (entero(gira, GIRO) << 5);
  const pasos = Math.round((mira / VUELTA) * DIRECCIONES) % DIRECCIONES;
  const cual = (pasos + DIRECCIONES) % DIRECCIONES;
  return (
    APARTE +
    tira +
    2 * (entero(avanza, AVANCE_GRUESO) + AVANCES * (entero(gira, GIRO_GRUESO) + GIROS * cual))
  );
}

export const SUELTO = aBits({ avanza: 0, gira: 0, dispara: false, mira: null });
/** No hay noticias de esa persona: la maneja la CPU. */
export const CPU = 0x8000;

export function deBits(bits: number): Mando {
  const dispara = (bits & 1) === 1;
  if (bits < APARTE)
    return {
      avanza: (((bits >> 1) & 15) - AVANCE) / AVANCE,
      gira: ((bits >> 5) - GIRO) / GIRO,
      dispara,
      mira: null,
    };
  const v = (bits - APARTE) >> 1;
  const resto = Math.floor(v / AVANCES);
  const cual = Math.floor(resto / GIROS);
  return {
    avanza: ((v % AVANCES) - AVANCE_GRUESO) / AVANCE_GRUESO,
    gira: ((resto % GIROS) - GIRO_GRUESO) / GIRO_GRUESO,
    dispara,
    // De -π a π, como todos los rumbos.
    mira: ((cual > DIRECCIONES / 2 ? cual - DIRECCIONES : cual) / DIRECCIONES) * VUELTA,
  };
}

/** Lo que llega de afuera se recorta a algo que exista. */
export function limpiar(bits: number): number {
  if (bits === CPU) return CPU;
  if (!Number.isInteger(bits) || bits < 0 || bits >= TOPE) return SUELTO;
  if (bits >= APARTE) return bits;
  return ((bits >> 1) & 15) <= AVANCE * 2 && bits >> 5 <= GIRO * 2 ? bits : SUELTO;
}
