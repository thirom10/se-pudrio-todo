/** Lo que se lee mientras se juega: el cartel del medio, la crónica y la tabla. Puro: del estado al texto. */
import { TICKS, TICKS_CUENTA } from '../motor/constantes';
import { sinEscondite } from '../motor/radar';
import type { Arma, Partida, Suceso } from '../motor/tipos';

export const puestoDe = (n: number): string => `${n}º`;

export function cartelDe(s: Partida, yo: number, nombres: readonly string[]): string | null {
  const gano = (n: number) => (n === yo ? '¡Ganaste la ronda!' : `Ronda para ${nombres[n]}`);
  switch (s.fase) {
    case 'cuenta': {
      const falta = Math.ceil((TICKS_CUENTA - s.faseTicks) / TICKS) || 1;
      return falta >= 3 ? `Ronda ${s.ronda}` : String(falta);
    }
    case 'ronda':
      return s.faseTicks < 45 ? '¡Que se pudra!' : null;
    case 'definida': {
      const vivos = s.tanques.filter((t) => t.vive);
      if (vivos.length === 0) return 'No quedó nadie';
      return vivos.length === 1 && s.faseTicks > 20 ? gano(vivos[0]!.n) : null;
    }
    case 'fin':
      return s.ganador === yo ? '¡Ganaste la partida!' : `Ganó ${nombres[s.ganador ?? 0]}`;
  }
}

/** Un renglón debajo del cartel, para lo que hay que saber en ese momento. */
export function bajadaDe(s: Partida, yo: number): string | null {
  const t = s.tanques[yo]!;
  if (s.fase === 'cuenta') return s.faseTicks < TICKS * 1.3 ? 'Mirá dónde estás' : null;
  if (s.fase === 'definida' && t.vive) return 'Aguantá: que no te agarre ninguna de las que quedan';
  if (s.fase === 'ronda' && sinEscondite(s) && s.faseTicks % 3600 < TICKS * 4)
    return 'Se acabó el escondite: el radar muestra a todos';
  return null;
}

type Frase = (de: string, a: string) => string;
const CON: Readonly<Record<Arma, readonly Frase[]>> = {
  bala: [
    (de, a) => `${de} mandó a ${a} a /dev/null`,
    (de, a) => `${de} le hizo rollback a ${a}`,
    (de, a) => `${de} cerró el ticket de ${a}`,
    (de, a) => `${de} sacó a ${a} de producción`,
  ],
  laser: [(de, a) => `${de} depiló a ${a} con el láser`],
  misil: [(de, a) => `El teledirigido de ${de} encontró a ${a}`],
  rafaga: [(de, a) => `${de} dejó a ${a} como un colador`],
  granada: [(de, a) => `${de} le embocó la granada a ${a}`],
  esquirla: [(de, a) => `A ${a} le tocó una esquirla de ${de}`],
  mina: [(de, a) => `${a} pisó la mina de ${de}`],
};
const SOLO: Readonly<Partial<Record<Arma, (a: string) => string>>> = {
  misil: (a) => `A ${a} le volvió su propio teledirigido`,
  mina: (a) => `${a} pisó su propia mina`,
  laser: (a) => `${a} se afeitó con su propio láser`,
};

/** Un renglón de la crónica, si lo que pasó es para contarlo. */
export function cronicaDe(s: Suceso, nombres: readonly string[], tick: number): string | null {
  if (s.tipo !== 'baja') return null;
  const [de, a] = [nombres[s.de] ?? '', nombres[s.a] ?? ''];
  if (s.de === s.a) return SOLO[s.con]?.(a) ?? `${a} se la dio solo de rebote`;
  const frases = CON[s.con];
  return frases[tick % frases.length]!(de, a);
}

export interface Renglon {
  i: number;
  puesto: number;
  ganadas: number;
  bajas: number;
  propias: number;
}

/** La tabla, del que más rondas ganó al que menos. Con lo mismo comparten puesto. */
export function tablaDe(s: Partida): Renglon[] {
  const filas = s.tanques
    .map(({ n, ganadas, bajas, propias }) => ({ i: n, puesto: 1, ganadas, bajas, propias }))
    .sort((a, b) => b.ganadas - a.ganadas || b.bajas - a.bajas || a.i - b.i);
  filas.forEach((f, k) => {
    const antes = filas[k - 1];
    const igual = antes && antes.ganadas === f.ganadas && antes.bajas === f.bajas;
    f.puesto = igual ? antes.puesto : k + 1;
  });
  return filas;
}
