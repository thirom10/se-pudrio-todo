/**
 * Sacudí la lata: va de mano en mano y cada uno la tiene que agitar antes de pasarla. Nadie sabe cuánto aguanta. El
 * que la agita de más, obliga al que sigue a agitarla más también.
 */
import { QUIETO } from '../../mando';
import type { Entrada } from '../../mando';
import {
  acotar,
  capricho,
  contar,
  empezarTick,
  enRonda,
  entre,
  jugado,
  partida,
  puestosPorCaida,
  siguen,
  terminar,
} from '../../motor/comun';
import type { Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';

/** Lo que se la puede tener, lo que tarda en volar a otro y lo que se espera hasta abrir otra. */
export const TURNO = Math.round(4.5 * TICKS);
export const VUELA = 26;
const OTRA = 110;
/** Entre un sacudón y otro, como mínimo: más rápido no cuenta. */
const RITMO = 7;
export const MINIMO = { menos: 3, mas: 9 };
/** Si no la agitó lo que debía, se calienta sola. */
const CASTIGO = 7;
/** El golpe en la mesa de los que quedaron afuera. */
const GOLPE = 3;
/** Con tantos, van dos latas a la vez. */
const DOS_LATAS = 6;

export interface Convidado extends Cuerpo {
  vidas: number;
  /** Ticks que se lo ve agitando, o empapado. */
  agita: number;
  mojado: number;
  /** Ya golpeó la mesa con esta lata. */
  golpeo: boolean;
}
export interface Lata {
  de: number;
  /** De quién viene, mientras vuela. */
  desde: number;
  vuela: number;
  presion: number;
  limite: number;
  /** Sacudones en este turno, y los que hacen falta para poder pasarla. */
  van: number;
  minimo: number;
  quedan: number;
  espera: number;
}
export interface Latas extends Partida {
  gente: Convidado[];
  latas: Lata[];
  /** Las que se van a abrir: cuánto falta y a partir de quién. */
  vienen: { falta: number; desde: number }[];
}

/** El que sigue en la ronda, que no tenga ya una lata. */
function siguiente(s: Latas, desde: number): number | null {
  const n = s.gente.length;
  for (let k = 1; k <= n; k++) {
    const i = (desde + k) % n;
    if (s.gente[i]!.afuera === null && !s.latas.some((l) => l.de === i)) return i;
  }
  return null;
}

function abrir(s: Latas, desde: number): void {
  const de = siguiente(s, desde);
  if (de === null) return;
  s.latas.push({
    de,
    desde: de,
    vuela: 0,
    presion: 0,
    limite: entre(s, 15, 36),
    van: 0,
    minimo: MINIMO.menos,
    quedan: TURNO,
    espera: 0,
  });
  for (const c of s.gente) c.golpeo = false;
  contar(s, { que: 'turno', quien: de });
}

function pasar(s: Latas, l: Lata): void {
  const a = siguiente(s, l.de);
  // No hay a quién: la agita de nuevo él.
  l.desde = l.de;
  l.de = a ?? l.de;
  l.vuela = VUELA;
  l.minimo = acotar(Math.ceil(l.van * 0.6), MINIMO.menos, MINIMO.mas);
  l.van = 0;
  l.quedan = TURNO;
  contar(s, { que: 'tira', quien: l.desde });
}

function explotar(s: Latas, l: Lata): void {
  const c = s.gente[l.de]!;
  c.mojado = 70;
  contar(s, { que: 'explota', quien: l.de });
  if (--c.vidas === 0) c.afuera = s.tick;
  s.latas = s.latas.filter((o) => o !== l);
  s.vienen.push({ falta: OTRA, desde: l.de });
}

function avanzar(s: Latas, entradas: readonly Entrada[]): void {
  if (!empezarTick(s)) return;
  if (jugado(s) === 1) {
    const n = s.gente.length;
    const primero = Math.floor(entre(s, 0, n));
    abrir(s, primero);
    if (n >= DOS_LATAS) abrir(s, primero + Math.floor(n / 2));
  }
  s.gente.forEach((c, i) => {
    c.agita = Math.max(0, c.agita - 1);
    c.mojado = Math.max(0, c.mojado - 1);
    if (c.afuera === null || c.golpeo || c.mojado > 0 || !entradas[i]?.tocoA) return;
    const [l] = s.latas;
    if (!l) return;
    c.golpeo = true;
    l.presion += GOLPE;
    contar(s, { que: 'golpe', quien: i, fuerza: 0.6 });
  });
  for (const l of [...s.latas]) {
    if (l.vuela > 0) {
      if (--l.vuela === 0) contar(s, { que: 'pasa', quien: l.de });
      continue;
    }
    const e = entradas[l.de] ?? QUIETO;
    l.quedan--;
    l.espera = Math.max(0, l.espera - 1);
    if (e.tocoA && l.espera === 0) {
      l.espera = RITMO;
      l.van++;
      l.presion += entre(s, 0.8, 1.25);
      s.gente[l.de]!.agita = 14;
      contar(s, { que: 'agita', quien: l.de });
    }
    const listo = l.van >= l.minimo;
    if (l.quedan <= 0 && !listo) l.presion += CASTIGO;
    if (l.presion >= l.limite) {
      explotar(s, l);
      if (siguen(s.gente).length <= 1) return terminar(s, puestosPorCaida(s.gente));
    } else if (l.quedan <= 0 || (e.tocoB && listo)) pasar(s, l);
  }
  for (const v of s.vienen) v.falta--;
  const ya = s.vienen.filter((v) => v.falta <= 0);
  s.vienen = s.vienen.filter((v) => v.falta > 0);
  const caben = siguen(s.gente).length >= DOS_LATAS ? 2 : 1;
  for (const v of ya) if (s.latas.length < caben) abrir(s, v.desde);
}

function pilotear(s: Latas, i: number): Entrada {
  const c = s.gente[i]!;
  if (c.afuera !== null) return { ...QUIETO, tocoA: capricho(s, i, 45) < 0.03 };
  const l = s.latas.find((o) => o.de === i && o.vuela === 0);
  if (!l || l.quedan > TURNO - 16) return QUIETO;
  // Si la ve muy hinchada, cumple y la larga; si no, a veces se hace el vivo.
  const susto = l.presion / l.limite > 0.55 + capricho(s, i, 240) * 0.3;
  const quiere = l.minimo + (susto ? 0 : Math.floor(capricho(s, i + 9, 300) * 6));
  if (l.van >= quiere) return { ...QUIETO, tocoB: true };
  return { ...QUIETO, tocoA: s.tick % 10 === i % 10 };
}

export const lata: Mini<Latas> = {
  id: 'lata',
  nombre: 'Sacudí la lata',
  lema: 'Agitala y pasala antes de que te explote.',
  como: [
    'Cuando te toca, agitá el celular. Agarralo bien fuerte',
    'Con tres sacudones ya la podés PASAR',
    'Si la agitás de más, el que sigue la tiene que agitar más también',
    'Mirá cómo se hincha: al que le explota, queda afuera',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  sensor: 'movimiento',
  mando: { palanca: false, a: 'Agitar', b: 'Pasar', gesto: 'agitar' },
  crear: (n, semilla) => ({
    ...partida(semilla),
    gente: enRonda(n, 1.5 + n * 0.17, 1.15 + n * 0.09).map((c) => ({
      ...c,
      // De a pocos, con una sola se terminaba enseguida.
      vidas: n <= 3 ? 2 : 1,
      agita: 0,
      mojado: 0,
      golpeo: false,
    })),
    latas: [],
    vienen: [],
  }),
  avanzar,
  pilotear,
  celular: (s, i) => {
    const c = s.gente[i]!;
    if (s.fase === 'cuenta') return { titulo: 'Agarrá fuerte el celular' };
    if (c.afuera !== null)
      return c.golpeo
        ? {
            titulo: 'Quedaste afuera',
            detalle: 'Con la próxima lata golpeás de nuevo',
            mando: null,
          }
        : {
            titulo: 'Afuera, pero no tanto',
            detalle: 'Un golpe en la mesa le sube la presión: tenés uno por lata',
            mando: { palanca: false, a: 'Golpear la mesa' },
          };
    const l = s.latas.find((o) => o.de === i);
    if (!l || l.vuela > 0)
      return {
        titulo: l ? '¡Ahí te va!' : 'Esperá la lata',
        detalle: l ? 'Agarrá bien el celular' : '',
        mando: { palanca: false },
      };
    const faltan = l.minimo - l.van;
    return {
      titulo: '¡Agitala!',
      detalle:
        faltan > 0
          ? `${faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`} para pasarla`
          : 'Ya la podés pasar',
      mando: {
        palanca: false,
        a: 'Agitar',
        gesto: 'agitar',
        ...(faltan > 0 ? {} : { b: 'Pasar' }),
      },
    };
  },
};
