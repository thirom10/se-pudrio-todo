/**
 * El impostor: todos ven en su celular la misma palabra, menos uno (o dos, de a siete o más), que ve solo la categoría.
 * Cada uno dice en voz alta algo sobre la palabra, sin regalarla, y después se vota. Al que descubren le queda una
 * chance: adivinar la palabra. A la pantalla grande la palabra no llega hasta el final.
 */
import { QUIETO } from '../../mando';
import type { DelCelular, Entrada } from '../../mando';
import {
  contar,
  empezarTick,
  enRonda,
  partida,
  puestosPor,
  sortear,
  terminar,
} from '../../motor/comun';
import type { Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';
import { CATEGORIAS } from './palabras';

/** Con tantos, los impostores son dos. */
const DOS = 7;
/** Lo que dura cada momento, si nadie lo apura (s). */
const DURA = { palabra: 14, pista: 25, voto: 45, votado: 6, chance: 20, final: 9 };
/** Vueltas de pistas antes de la primera votación; después, una por votación. */
export const VUELTAS = 2;
const OPCIONES = 6;
const MAX_VOTACIONES = 4;

export type Momento = keyof typeof DURA;
export interface Sospechoso extends Cuerpo {
  impostor: boolean;
  /** Ya vio su palabra. */
  listo: boolean;
  /** A quién vota en esta vuelta; `-1`, a nadie. `null`, todavía no votó. */
  voto: number | null;
}
export interface Impostor extends Partida {
  gente: Sospechoso[];
  categoria: number;
  palabra: string;
  momento: Momento;
  /** Los que hablan antes de votar, en orden, por cuál va y cuántas vueltas son. */
  hablan: number[];
  va: number;
  vueltas: number;
  /** Por cuál votación van, desde 1. */
  votaciones: number;
  /** El que quedó afuera en la última votación; `null`, empate o nadie. */
  echado: number | null;
  /** Entre cuáles elige el descubierto, y cuál eligió. */
  opciones: string[];
  eligio: string | null;
  puntos: number[];
  /** Quién ganó, ya en el final. */
  ganan: 'impostor' | 'todos' | null;
}

const vivos = (s: Impostor): number[] => s.gente.flatMap((c, i) => (c.afuera === null ? [i] : []));
const mezclar = <T>(s: Impostor, de: readonly T[]): T[] => {
  const mazo = [...de];
  return de.map(() => mazo.splice(Math.floor(sortear(s) * mazo.length), 1)[0]!);
};

function pasarA(s: Impostor, momento: Momento): void {
  s.momento = momento;
  s.quedan = DURA[momento] * TICKS;
}

function hablar(s: Impostor, vueltas: number): void {
  const orden = mezclar(s, vivos(s));
  s.hablan = Array.from({ length: vueltas }, () => orden).flat();
  s.vueltas = vueltas;
  s.va = 0;
  pasarA(s, 'pista');
  contar(s, { que: 'turno', quien: s.hablan[0]! });
}

function votar(s: Impostor): void {
  for (const c of s.gente) c.voto = null;
  pasarA(s, 'voto');
  contar(s, { que: 'senal' });
}

/** Cuántos votos tiene cada uno. Se mira antes de que se vaya nadie. */
export const votosDe = (s: Impostor): number[] =>
  s.gente.map((_, i) => s.gente.filter((c) => c.voto === i).length);

function contarVotos(s: Impostor): void {
  const votos = votosDe(s);
  const mas = Math.max(...votos);
  const quienes = votos.flatMap((v, i) => (v === mas ? [i] : []));
  // El que le acertó suma, aunque no lo hayan echado.
  s.gente.forEach((c, i) => {
    if (!c.impostor && c.voto !== null && s.gente[c.voto]?.impostor) s.puntos[i]! += 1;
  });
  s.echado = mas > 0 && quienes.length === 1 ? quienes[0]! : null;
  pasarA(s, 'votado');
  if (s.echado === null) return contar(s, { que: 'aviso' });
  const c = s.gente[s.echado]!;
  c.afuera = s.tick;
  contar(s, { que: c.impostor ? 'gol' : 'atrapado', quien: s.echado });
}

function ganar(s: Impostor, quienes: 'impostor' | 'todos'): void {
  s.ganan = quienes;
  s.gente.forEach((c, i) => {
    // Solo contra todos vale más.
    if (c.impostor === (quienes === 'impostor')) s.puntos[i]! += c.impostor ? s.gente.length : 2;
  });
  pasarA(s, 'final');
  contar(s, { que: 'llega' });
}

/** Después de una votación. */
function seguir(s: Impostor): void {
  const quedan = vivos(s);
  const malos = quedan.filter((i) => s.gente[i]!.impostor).length;
  if (malos === 0) {
    const otras = mezclar(
      s,
      CATEGORIAS[s.categoria]!.palabras.filter((p) => p !== s.palabra),
    );
    s.opciones = mezclar(s, [s.palabra, ...otras.slice(0, OPCIONES - 1)]);
    return pasarA(s, 'chance');
  }
  // Son tantos como los demás: ya no hay cómo sacarlos.
  if (malos >= quedan.length - malos) return ganar(s, 'impostor');
  // Que no se haga eterno: a la cuarta votación sin descubrirlos, ganan.
  if (++s.votaciones > MAX_VOTACIONES) return ganar(s, 'impostor');
  hablar(s, 1);
}

function avanzar(s: Impostor, entradas: readonly Entrada[]): void {
  if (!empezarTick(s)) return;
  if (s.quedan === null) return pasarA(s, 'palabra');
  const paso = s.quedan === 0;
  switch (s.momento) {
    case 'palabra':
      s.gente.forEach((c, i) => {
        if (entradas[i]?.tocoA) c.listo = true;
      });
      if (paso || s.gente.every((c) => c.listo)) hablar(s, VUELTAS);
      return;
    case 'pista':
      if (!paso && !entradas[s.hablan[s.va]!]?.tocoA) return;
      if (++s.va >= s.hablan.length) return votar(s);
      s.quedan = DURA.pista * TICKS;
      return contar(s, { que: 'turno', quien: s.hablan[s.va]! });
    case 'voto':
      if (paso || vivos(s).every((i) => s.gente[i]!.voto !== null)) contarVotos(s);
      return;
    case 'votado':
      if (paso) seguir(s);
      return;
    case 'chance':
      if (s.eligio !== null || paso) ganar(s, s.eligio === s.palabra ? 'impostor' : 'todos');
      return;
    case 'final':
      if (paso) terminar(s, puestosPor(s.puntos));
  }
}

function alCelular(s: Impostor, i: number, m: DelCelular): void {
  if (m.t !== 'accion' || s.fase !== 'juego') return;
  const [, que, cual] = /^(voto|palabra):(-?\d+)$/.exec(m.id) ?? [];
  const k = Number(cual);
  if (que === 'voto' && s.momento === 'voto' && s.gente[i]!.afuera === null) {
    if (k === -1 || (k !== i && s.gente[k]?.afuera === null)) s.gente[i]!.voto = k;
  } else if (que === 'palabra' && s.momento === 'chance' && i === s.echado)
    s.eligio ??= s.opciones[k] ?? null;
}

const NADA = { palanca: false };

export const impostor: Mini<Impostor> = {
  id: 'impostor',
  nombre: 'El impostor',
  lema: 'Todos saben la palabra menos uno. ¿Quién es?',
  como: [
    'En tu celular sale la palabra secreta. Al impostor le sale solo la categoría',
    'Por turno, cada uno dice en voz alta algo de la palabra, sin regalarla',
    'Después votan en el celular. Si lo descubren, al impostor le queda una chance de adivinarla',
  ],
  min: 3,
  max: 8,
  // La CPU no sabe mentir.
  conCpu: false,
  mando: NADA,
  crear: (n, semilla) => {
    const p = partida(semilla);
    const categoria = Math.floor(sortear(p) * CATEGORIAS.length);
    const { palabras } = CATEGORIAS[categoria]!;
    const palabra = palabras[Math.floor(sortear(p) * palabras.length)]!;
    const quienes = Array.from({ length: n }, (_, i) => i);
    const malos = Array.from(
      { length: n >= DOS ? 2 : 1 },
      () => quienes.splice(Math.floor(sortear(p) * quienes.length), 1)[0]!,
    );
    return {
      ...p,
      gente: enRonda(n, 1.7 + n * 0.16, 1.25 + n * 0.09).map((c, i) => ({
        ...c,
        impostor: malos.includes(i),
        listo: false,
        voto: null,
      })),
      categoria,
      palabra,
      momento: 'palabra' as const,
      hablan: [],
      va: 0,
      vueltas: 0,
      votaciones: 1,
      echado: null,
      opciones: [],
      eligio: null,
      puntos: Array.from({ length: n }, () => 0),
      ganan: null,
    };
  },
  avanzar,
  pilotear: () => QUIETO,
  celular: (s, i, nombres = []) => {
    const yo = s.gente[i]!;
    const nombre = (k: number) => nombres[k] ?? `Jugador ${k + 1}`;
    // Durante la cuenta todavía no: se están acomodando y se ve todo.
    if (s.fase === 'cuenta') return { titulo: 'Tapá tu celular', mando: NADA };
    if (s.momento === 'final')
      return {
        titulo: (s.ganan === 'impostor') === yo.impostor ? '¡Ganaste!' : 'Perdiste',
        detalle: `La palabra era ${s.palabra}`,
        mando: NADA,
      };
    if (s.momento === 'chance' && i === s.echado)
      return {
        titulo: 'Te descubrieron',
        detalle: 'Si adivinás la palabra, ganás igual',
        mando: null,
        extra: {
          tipo: 'elegir',
          turno: -1,
          opciones: s.opciones.map((texto, k) => ({ id: `palabra:${k}`, texto })),
          elegida: null,
        },
      };
    if (s.momento === 'chance')
      return { titulo: 'Le queda una chance', detalle: 'Está eligiendo la palabra', mando: NADA };
    if (yo.afuera !== null)
      return { titulo: 'Quedaste afuera', detalle: 'No digas nada, eh', mando: NADA };
    const extra = {
      tipo: 'secreto' as const,
      palabra: yo.impostor ? null : s.palabra,
      categoria: CATEGORIAS[s.categoria]!.nombre,
    };
    if (s.momento === 'palabra')
      return {
        titulo: yo.listo ? 'Esperá a los demás' : 'Mirala sin que te vean',
        mando: yo.listo ? NADA : { ...NADA, a: 'Ya la vi' },
        extra,
      };
    if (s.momento === 'pista') {
      const habla = s.hablan[s.va]!;
      return habla === i
        ? {
            titulo: '¡Te toca!',
            detalle: 'Decí algo de la palabra en voz alta',
            mando: { ...NADA, a: 'Ya lo dije' },
            extra,
          }
        : { titulo: `Habla ${nombre(habla)}`, detalle: 'Prestá atención', mando: NADA, extra };
    }
    if (s.momento === 'voto')
      return {
        titulo: '¿Quién es el impostor?',
        detalle: yo.voto === null ? 'Votá a uno' : 'Podés cambiarlo hasta que voten todos',
        mando: null,
        extra: {
          tipo: 'elegir',
          turno: s.votaciones,
          opciones: [
            ...vivos(s).flatMap((k) => (k === i ? [] : [{ id: `voto:${k}`, texto: nombre(k) }])),
            { id: 'voto:-1', texto: 'No sé, paso' },
          ],
          elegida: yo.voto === null ? null : `voto:${yo.voto}`,
        },
      };
    return { titulo: 'Miren la pantalla', mando: NADA };
  },
  alCelular,
};
