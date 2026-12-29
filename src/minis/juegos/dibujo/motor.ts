/** Dibujá y adiviná: uno dibuja en su celular, se ve en la pantalla y los demás escriben qué es. */
import { QUIETO } from '../../mando';
import type { DelCelular } from '../../mando';
import {
  contar,
  empezarTick,
  jugado,
  partida,
  puestosPor,
  sortear,
  terminar,
} from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';
import { PALABRAS } from './palabras';

export const COLORES = ['#1b1b22', '#e5372f', '#2f7bff', '#23a455', '#f2a900', '#8b4a2b'] as const;
/** Lo que dura cada turno, y lo que se ve la respuesta. */
const TURNO = 60 * TICKS;
const RESPUESTA = 4 * TICKS;
/** Cuando ya adivinó uno, a los demás les queda esto como mucho. */
const APURA = 25 * TICKS;
const MAX_PUNTOS = 6000;
const MAX_CHARLA = 7;

export interface Trazo {
  color: number;
  /** x, y, x, y…, de 0 a 1. */
  puntos: number[];
}
export interface Dibujo extends Partida {
  /** En qué orden dibujan, y por cuál van. */
  orden: number[];
  turno: number;
  palabra: string;
  /** Las que ya salieron, por si se cambia. */
  usadas: string[];
  cambio: boolean;
  trazos: Trazo[];
  /** Cambia cuando hay que redibujar. */
  version: number;
  puntos: number[];
  /** Los que ya adivinaron en este turno, en orden. */
  acertaron: number[];
  /** Lo que van diciendo; `null` en `texto`, adivinó. */
  charla: { quien: number; texto: string | null }[];
  /** Mostrando la respuesta. */
  mostrando: number;
  /** El último, por jugador: lo que se le contesta en el celular. */
  dijo: (string | null)[];
}

/** Para comparar: sin acentos, mayúsculas, espacios ni signos. La ñ vale como n: no todos la tienen a mano. */
export const pelar = (t: string): string =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');

/** A una letra de distancia: se le avisa que está cerca. */
export function porPoco(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1 || b.length < 4) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [ra, rb] = [a.slice(i), b.slice(i)];
  return ra.slice(1) === rb.slice(1) || ra.slice(1) === rb || ra === rb.slice(1);
}

function sacarPalabra(s: Dibujo): void {
  const libres = PALABRAS.filter((p) => !s.usadas.includes(p));
  s.palabra = libres[Math.floor(sortear(s) * libres.length)]!;
  s.usadas.push(s.palabra);
}

function empezarTurno(s: Dibujo): void {
  sacarPalabra(s);
  Object.assign(s, {
    cambio: false,
    trazos: [],
    version: s.version + 1,
    acertaron: [],
    charla: [],
    mostrando: 0,
    quedan: TURNO,
    dijo: s.puntos.map(() => null),
  });
  contar(s, { que: 'turno', quien: dibujante(s) });
}

export const dibujante = (s: Dibujo): number => s.orden[s.turno]!;

/** Los renglones de la palabra, con letras de ayuda a medida que pasa el tiempo. */
export function pista(s: Dibujo): string {
  const va = 1 - (s.quedan ?? 0) / TURNO;
  const letras = [...s.palabra];
  const visibles = letras.flatMap((l, i) => (l === ' ' ? [] : [i]));
  const cuantas = va > 0.75 ? 2 : va > 0.5 ? 1 : 0;
  // Siempre las mismas para esa palabra, y nunca más de un tercio.
  const dadas = visibles
    .filter((i) => (i * 7 + s.palabra.length) % 3 === 0)
    .slice(0, Math.min(cuantas, Math.floor(visibles.length / 3)));
  return letras
    .map((l, i) => (l === ' ' ? '\u2003' : dadas.includes(i) ? l.toUpperCase() : '_'))
    .join(' ');
}

function avanzar(s: Dibujo): void {
  if (!empezarTick(s)) return;
  if (jugado(s) === 1) empezarTurno(s);
  if (s.mostrando > 0) {
    s.quedan = 0;
    if (--s.mostrando > 0) return;
    if (++s.turno >= s.orden.length) return terminar(s, puestosPor(s.puntos));
    return empezarTurno(s);
  }
  if (s.quedan === 0 || s.acertaron.length === s.puntos.length - 1) {
    s.mostrando = RESPUESTA;
    contar(s, { que: s.acertaron.length ? 'llega' : 'atrapado' });
  }
}

function alCelular(s: Dibujo, i: number, m: DelCelular): void {
  if (s.fase !== 'juego' || s.mostrando > 0 || !s.palabra) return;
  if (i === dibujante(s)) {
    if (m.t === 'accion' && m.id === 'otra' && !s.cambio && s.trazos.length === 0) {
      s.cambio = true;
      sacarPalabra(s);
    } else if (m.t === 'accion' && m.id === 'deshacer') {
      s.trazos.pop();
      s.version++;
    } else if (m.t === 'borrar') {
      s.trazos = [];
      s.version++;
    } else if (m.t === 'trazo') {
      const van = s.trazos.reduce((n, t) => n + t.puntos.length, 0);
      if (van + m.puntos.length > MAX_PUNTOS) return;
      const ultimo = s.trazos.at(-1);
      if (m.sigue && ultimo) ultimo.puntos.push(...m.puntos);
      else s.trazos.push({ color: m.color % COLORES.length, puntos: [...m.puntos] });
      s.version++;
    }
    return;
  }
  if (m.t !== 'texto' || s.acertaron.includes(i)) return;
  const [dicho, es] = [pelar(m.texto), pelar(s.palabra)];
  if (!dicho) return;
  if (dicho === es) {
    // El primero se lleva más; el que dibuja, algo por cada uno que lo entendió.
    s.puntos[i]! += Math.max(1, s.puntos.length - 1 - s.acertaron.length) + 1;
    s.puntos[dibujante(s)]! += 1;
    s.acertaron.push(i);
    s.quedan = Math.min(s.quedan ?? 0, APURA);
    s.dijo[i] = '¡Adivinaste!';
    contar(s, { que: 'acierto', quien: i });
  } else s.dijo[i] = porPoco(dicho, es) ? '¡Uh, casi!' : `«${m.texto}» no es`;
  s.charla = [...s.charla, { quien: i, texto: dicho === es ? null : m.texto }].slice(-MAX_CHARLA);
}

export const dibujo: Mini<Dibujo> = {
  id: 'dibujo',
  nombre: 'Dibujá y adiviná',
  lema: 'Uno dibuja en su celular y los demás escriben qué es.',
  como: [
    'Cada uno dibuja una vez: la palabra la ve solo el que dibuja',
    'Los demás la escriben en el celular, sin importar los acentos',
    'Cuanto antes adivinás, más sumás',
  ],
  min: 2,
  max: 8,
  // La CPU no sabe dibujar.
  conCpu: false,
  mando: { palanca: false },
  crear: (n, semilla) => {
    const s = partida(semilla);
    const orden = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(sortear(s) * (i + 1));
      [orden[i], orden[j]] = [orden[j]!, orden[i]!];
    }
    return {
      ...s,
      orden,
      turno: 0,
      palabra: '',
      usadas: [],
      cambio: false,
      trazos: [],
      version: 0,
      puntos: orden.map(() => 0),
      acertaron: [],
      charla: [],
      mostrando: 0,
      dijo: orden.map(() => null),
    };
  },
  avanzar,
  pilotear: () => QUIETO,
  celular: (s, i) => {
    if (!s.palabra) return { mando: null };
    if (s.mostrando > 0) return { titulo: `Era: ${s.palabra}`, detalle: '', mando: null };
    if (i === dibujante(s))
      return {
        titulo: s.palabra,
        detalle: 'Dibujala, sin letras ni números',
        mando: null,
        extra: {
          tipo: 'lienzo',
          turno: s.turno,
          colores: COLORES,
          puedeCambiar: !s.cambio && s.trazos.length === 0,
        },
      };
    if (s.acertaron.includes(i))
      return { titulo: '¡Adivinaste!', detalle: `Era: ${s.palabra}`, mando: null };
    return {
      titulo: '¿Qué está dibujando?',
      detalle: s.dijo[i] ?? '',
      mando: null,
      extra: { tipo: 'escribir', turno: s.turno },
    };
  },
  alCelular,
};
