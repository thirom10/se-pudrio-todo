/**
 * La cinemática de antes de cada mini juego: qué dice el relator, qué mira la cámara y cuándo. Puro: la pantalla
 * le pasa cuánto va y dibuja, escribe y dice lo que toca.
 */
import type { Mini } from './motor/tipos';

export interface Toma {
  /** `mapa`: recorre el lugar. `cara`: de frente a uno. `juego`: como se va a ver jugando. */
  plano: 'mapa' | 'cara' | 'juego';
  /** En `cara`, a quién. */
  quien?: number;
  /** Lo que se lee abajo; con el mismo texto que la anterior, la voz no lo repite. */
  texto: string;
  desde: number;
  hasta: number;
}

/** Lo que tarda en decirse (s): el relator habla a este ritmo, y nunca menos de un rato. */
const LETRAS = 14.5;
export const tarda = (texto: string): number => Math.max(1.8, texto.length / LETRAS + 0.7);
/** Cada cara; con muchos, van más rápido. */
const CARAS = { cada: 1, todas: 5.6 };

const enumerar = (nombres: readonly string[]): string =>
  nombres.length < 2
    ? (nombres[0] ?? '')
    : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;

/** Quiénes juegan, sin nombrar una por una a las de la compu. */
export function presentar(gente: readonly { nombre: string; cpu: boolean }[]): string {
  const personas = gente.filter((p) => !p.cpu).map((p) => p.nombre);
  const cpu = gente.length - personas.length;
  const compu = cpu === 0 ? [] : [cpu === 1 ? 'uno de la compu' : `${cpu} de la compu`];
  return `Juegan ${enumerar([...personas, ...compu])}.`;
}

/** `corta`: ese mini juego ya se explicó en esta reunión. */
export function armarGuion(
  mini: Pick<Mini, 'nombre' | 'lema' | 'como'>,
  gente: readonly { nombre: string; cpu: boolean }[],
  corta: boolean,
  aviso = '',
): Toma[] {
  const tomas: Toma[] = [];
  let va = 0;
  const sumar = (plano: Toma['plano'], texto: string, dura: number, quien?: number) => {
    tomas.push({
      plano,
      texto,
      desde: va,
      hasta: va + dura,
      ...(quien === undefined ? {} : { quien }),
    });
    va += dura;
  };
  const entrada = `${aviso ? `${aviso} ` : ''}${mini.nombre}. ${mini.lema}`;
  sumar('mapa', entrada, tarda(entrada) + 0.4);
  if (corta) return tomas;
  const quienes = presentar(gente);
  const cada = Math.max(
    Math.min(CARAS.cada, CARAS.todas / gente.length),
    tarda(quienes) / gente.length,
  );
  gente.forEach((_, i) => sumar('cara', quienes, cada, i));
  for (const c of mini.como) sumar('juego', c, tarda(c));
  return tomas;
}

export const largoDe = (guion: readonly Toma[]): number => guion.at(-1)?.hasta ?? 0;
export const tomaEn = (guion: readonly Toma[], t: number): number =>
  Math.max(0, guion.filter((x) => t >= x.desde).length - 1);
