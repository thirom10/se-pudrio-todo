/** Duelo de reflejos: cuando aparece la señal, el último en tocar queda afuera. Y hay señales de mentira. */
import { QUIETO } from '../../mando';
import type { Entrada } from '../../mando';
import {
  capricho,
  contar,
  cuerpo,
  empezarTick,
  entre,
  partida,
  puestosPorCaida,
  siguen,
  sortear,
  terminar,
} from '../../motor/comun';
import type { Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';

export const SENAL = '¡YA!';
/** Parecidas, pero no: el que toca queda afuera. */
export const MENTIRAS = [
  '¡YO!',
  '¡YERBA!',
  '¡YAPA!',
  '¡NO!',
  '¡HOY!',
  '¡CASI!',
  'TODAVÍA NO',
  '¡VA!',
];
/** Lo que se espera desde que toca el primero, y desde la señal si no toca nadie. */
const TOPE = 150;
const SIGUE = 130;
/** Una señal de mentira dura esto. */
const ENGANA = 46;

export interface Pistolero extends Cuerpo {
  /** Ticks que tardó en esta ronda. */
  tardo: number | null;
  /** Tocó antes de tiempo. */
  apurado: boolean;
}
export interface Reflejos extends Partida {
  gente: Pistolero[];
  ronda: number;
  momento: 'espera' | 'senal' | 'resultado';
  /** Ticks en este momento. */
  lleva: number;
  /** Cuándo aparece la señal. */
  cuando: number;
  /** Cuándo va la de mentira, y cuál es. */
  mentira: { cuando: number; texto: string } | null;
  /** Los que ya mandaron su cartel de mentira desde afuera. */
  bromas: boolean[];
  /** Lo que se lee grande. */
  cartel: string;
}

function otraRonda(s: Reflejos): void {
  s.ronda++;
  s.momento = 'espera';
  s.lleva = 0;
  s.cartel = '';
  s.mentira = null;
  s.cuando = Math.round(entre(s, 1.6, 4.2) * TICKS);
  for (const c of s.gente) Object.assign(c, { tardo: null, apurado: false });
  // La primera va derecho, para que se entienda.
  if (s.ronda > 1 && sortear(s) < 0.6) {
    const cuando = s.cuando;
    s.cuando += Math.round(entre(s, 1.2, 2.4) * TICKS);
    s.mentira = { cuando, texto: MENTIRAS[Math.floor(sortear(s) * MENTIRAS.length)]! };
  }
}

function resolver(s: Reflejos): void {
  const jugaban = siguen(s.gente);
  const apurados = jugaban.filter((i) => s.gente[i]!.apurado);
  const lentos = jugaban.filter((i) => !s.gente[i]!.apurado && s.gente[i]!.tardo === null);
  const tiempos = jugaban.flatMap((i) => s.gente[i]!.tardo ?? []);
  // Si se durmió alguno, se va ese; si tocaron todos, el que más tardó.
  const peor = Math.max(...tiempos);
  let afuera = [...apurados, ...lentos];
  if (afuera.length === 0) afuera = jugaban.filter((i) => s.gente[i]!.tardo === peor);
  // Que nunca se vayan todos juntos: esa ronda no vale.
  if (afuera.length === jugaban.length) afuera = [];
  for (const i of afuera) {
    s.gente[i]!.afuera = s.tick;
    contar(s, { que: 'cae', quien: i });
  }
  s.cartel = afuera.length === 0 ? 'Otra vez' : '';
  s.momento = 'resultado';
  s.lleva = 0;
}

/** Los que quedaron afuera tienen un cartel de mentira cada uno, para usar cuando quieran. */
function enganar(s: Reflejos, entradas: readonly Entrada[]): void {
  const libre = !s.mentira || s.lleva > s.mentira.cuando + ENGANA + 20;
  if (!libre || s.lleva < 40 || s.lleva > s.cuando - ENGANA - 25) return;
  const i = s.gente.findIndex((c, k) => c.afuera !== null && !s.bromas[k] && entradas[k]?.tocoA);
  if (i < 0) return;
  s.bromas[i] = true;
  s.mentira = { cuando: s.lleva, texto: MENTIRAS[Math.floor(sortear(s) * MENTIRAS.length)]! };
}

function avanzar(s: Reflejos, entradas: readonly Entrada[]): void {
  if (!empezarTick(s)) return;
  if (s.ronda === 0) otraRonda(s);
  s.lleva++;
  if (s.momento === 'resultado') {
    if (siguen(s.gente).length <= 1 && s.lleva > 50) terminar(s, puestosPorCaida(s.gente));
    else if (s.lleva > SIGUE) otraRonda(s);
    return;
  }
  if (s.momento === 'espera') {
    enganar(s, entradas);
    const m = s.mentira;
    if (m && s.lleva === m.cuando) {
      s.cartel = m.texto;
      contar(s, { que: 'aviso' });
    } else if (m && s.lleva === m.cuando + ENGANA) s.cartel = '';
    if (s.lleva === s.cuando) {
      s.momento = 'senal';
      s.lleva = 0;
      s.cartel = SENAL;
      contar(s, { que: 'senal' });
    }
  }
  const jugaban = siguen(s.gente);
  for (const i of jugaban) {
    const c = s.gente[i]!;
    if (!entradas[i]?.tocoA || c.apurado || c.tardo !== null) continue;
    if (s.momento === 'senal') {
      c.tardo = s.lleva;
      contar(s, { que: 'acierto', quien: i });
    } else {
      c.apurado = true;
      contar(s, { que: 'atrapado', quien: i });
    }
  }
  const faltan = jugaban.filter((i) => !s.gente[i]!.apurado && s.gente[i]!.tardo === null);
  // Con uno solo sin tocar, ya se sabe quién fue el último. Y si se apuraron todos, no hay qué esperar.
  const alguno = jugaban.some((i) => s.gente[i]!.tardo !== null);
  if (
    faltan.length === 0 ||
    (alguno && faltan.length === 1) ||
    (s.momento === 'senal' && s.lleva > TOPE)
  )
    resolver(s);
}

function pilotear(s: Reflejos, i: number): Entrada {
  const c = s.gente[i]!;
  if (c.afuera !== null) return { ...QUIETO, tocoA: capricho(s, i, 60) < 0.02 };
  if (c.tardo !== null || c.apurado) return QUIETO;
  const suerte = capricho({ ...s, tick: s.ronda } as Reflejos, i, 1);
  const demora = 13 + Math.floor(suerte * 16);
  // De vez en cuando muerde el anzuelo.
  const pica = s.mentira && s.lleva === s.mentira.cuando + demora && suerte > 0.88;
  return { ...QUIETO, tocoA: s.momento === 'senal' ? s.lleva >= demora : !!pica };
}

export const reflejos: Mini<Reflejos> = {
  id: 'reflejos',
  nombre: 'Duelo de reflejos',
  lema: 'Tocá cuando diga ¡YA! El último queda afuera.',
  como: [
    'Mirá la pantalla grande y tocá el botón cuando diga ¡YA!',
    'Hay carteles de mentira: si tocás antes, quedás afuera',
    'El que queda afuera tiene un cartel de mentira para engañar a los demás',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  mando: { palanca: false, a: 'Tocar' },
  crear: (n, semilla) => ({
    ...partida(semilla),
    gente: Array.from({ length: n }, (_, i) => ({
      ...cuerpo((i - (n - 1) / 2) * 1.25, i % 2 ? -0.5 : 0.2),
      tardo: null,
      apurado: false,
    })),
    bromas: Array.from({ length: n }, () => false),
    ronda: 0,
    momento: 'espera' as const,
    lleva: 0,
    cuando: 0,
    mentira: null,
    cartel: '',
  }),
  avanzar,
  pilotear,
  celular: (s, i) =>
    s.gente[i]!.afuera === null || s.fase !== 'juego'
      ? {}
      : s.bromas[i]
        ? { titulo: 'Quedaste afuera', detalle: 'Ya usaste tu cartel de mentira', mando: null }
        : {
            titulo: 'Afuera, pero no tanto',
            detalle: 'Engañalos con un cartel de mentira: tenés uno',
            mando: { palanca: false, a: 'Engañar' },
          },
};
