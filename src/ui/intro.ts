/**
 * Guion de la cinemática de la oficina (prototipo): plano general, y después cada uno dice
 * sus frases de intro intercaladas (p1, p2, p1, p2...) con la cámara sobre quien habla,
 * y cierra con "¡A PELEAR!". Tiempos en segundos.
 */
import type { Ficha } from '../characters/ficha';

export interface LineaGuion {
  /** 0 = narrador / cartel. */
  hablante: 0 | 1 | 2;
  texto: string;
  desde: number;
  hasta: number;
}

export interface Guion {
  lineas: LineaGuion[];
  duracion: number;
  /** Segundos del plano general antes de la primera frase. */
  apertura: number;
}

const APERTURA = 2;
const CIERRE = 1.4;
const segundosDe = (texto: string) => Math.min(3.6, 1.2 + texto.length * 0.045);

export function armarGuion(p1: Ficha, p2: Ficha): Guion {
  const lineas: LineaGuion[] = [];
  let t = APERTURA;
  const total = Math.max(p1.frases.intro.length, p2.frases.intro.length);
  for (let i = 0; i < total; i++) {
    for (const [hablante, ficha] of [
      [1, p1],
      [2, p2],
    ] as const) {
      const texto = ficha.frases.intro[i];
      if (!texto) continue;
      const d = segundosDe(texto);
      lineas.push({ hablante, texto, desde: t, hasta: t + d });
      t += d;
    }
  }
  lineas.push({ hablante: 0, texto: '¡A PELEAR!', desde: t, hasta: t + CIERRE });
  return { lineas, duracion: t + CIERRE, apertura: APERTURA };
}

export function lineaEn(guion: Guion, t: number): LineaGuion | null {
  return guion.lineas.find((l) => t >= l.desde && t < l.hasta) ?? null;
}
