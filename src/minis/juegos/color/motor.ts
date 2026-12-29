/**
 * Buscá el color: la pantalla pide uno y cada uno sale a buscar algo así por la casa, y se lo muestra a la cámara. El
 * que no la usa (el teclado, la CPU, o el que prefiere que no) lo caza en una tira de colores que van pasando.
 */
import { QUIETO } from '../../mando';
import type { DelCelular, Entrada } from '../../mando';
import {
  capricho,
  contar,
  empezarTick,
  partida,
  puestosPor,
  sortear,
  terminar,
} from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';
import { COLORES } from './colores';

export const RONDAS = 3;
const ANUNCIO = 2.4 * TICKS;
const BUSCA = 40 * TICKS;
/** Cuando ya lo encontró uno, a los demás les queda esto como mucho. */
const APURA = 15 * TICKS;
const RESULTADO = 4.5 * TICKS;
/** Sin cámara: cada cuánto pasa otro color, y cuántos hay que cazar. */
export const TIRA = { cada: 54, hacen: 4 };
/** Si toca apenas tarde, vale el que acaba de pasar: es lo que demora el celular. */
const TARDE = 14;

export interface Buscador {
  /** Usa la cámara. */
  camara: boolean;
  /** Ticks que tardó en esta ronda. */
  tardo: number | null;
  /** Lo que encontró, para mostrar al final de la ronda. Se borra al empezar la otra. */
  foto: string;
  /** Sin cámara: cuántos cazó, y en qué paso fue el último. */
  van: number;
  ultimo: number;
}
export interface Colores extends Partida {
  gente: Buscador[];
  puntos: number[];
  ronda: number;
  /** Los que tocan, uno por ronda: números de `COLORES`. */
  tocan: number[];
  momento: 'anuncio' | 'busca' | 'resultado';
  lleva: number;
  /** En el orden en que lo fueron encontrando. */
  encontraron: number[];
}

export const pedido = (s: Colores): number => s.tocan[Math.max(0, s.ronda)]!;

/** El color que le está pasando al que no usa la cámara. */
export function pasando(s: Colores, i: number, paso = Math.floor(s.lleva / TIRA.cada)): number {
  const dado = (k: number) => capricho({ ...s, tick: paso * 3 + k + s.ronda * 977 }, i, 1);
  if (dado(1) < 0.34) return pedido(s);
  // Cualquiera menos ese.
  const otro = Math.floor(dado(2) * (COLORES.length - 1));
  return otro >= pedido(s) ? otro + 1 : otro;
}

function otraRonda(s: Colores): void {
  s.ronda++;
  s.momento = 'anuncio';
  s.lleva = 0;
  s.encontraron = [];
  for (const c of s.gente) Object.assign(c, { tardo: null, foto: '', van: 0, ultimo: -1 });
}

function encontrar(s: Colores, i: number, foto = ''): void {
  const c = s.gente[i]!;
  c.tardo = s.lleva;
  c.foto = foto;
  s.puntos[i]! += s.gente.length - s.encontraron.length;
  s.encontraron.push(i);
  if (s.encontraron.length === 1) s.quedan = Math.min(s.quedan ?? 0, APURA);
  contar(s, { que: 'llega', quien: i });
}

function cazar(s: Colores, i: number): void {
  const c = s.gente[i]!;
  const paso = Math.floor(s.lleva / TIRA.cada);
  const sirve = [paso, ...(s.lleva % TIRA.cada < TARDE ? [paso - 1] : [])].find(
    (k) => k >= 0 && k > c.ultimo && pasando(s, i, k) === pedido(s),
  );
  if (sirve === undefined) {
    // Dos toques sobre el mismo no son un error.
    if (c.ultimo >= paso - 1) return;
    c.van = Math.max(0, c.van - 1);
    return contar(s, { que: 'atrapado', quien: i });
  }
  c.ultimo = sirve;
  if (++c.van >= TIRA.hacen) encontrar(s, i);
  else contar(s, { que: 'acierto', quien: i });
}

function avanzar(s: Colores, entradas: readonly Entrada[]): void {
  if (!empezarTick(s)) return;
  if (s.ronda < 0) otraRonda(s);
  s.lleva++;
  if (s.momento === 'anuncio') {
    if (s.lleva < ANUNCIO) return;
    s.momento = 'busca';
    s.lleva = 0;
    s.quedan = BUSCA;
    return contar(s, { que: 'senal' });
  }
  if (s.momento === 'resultado') {
    if (s.lleva < RESULTADO) return;
    if (s.ronda + 1 < RONDAS) return otraRonda(s);
    // Terminó: no queda ninguna foto dando vueltas.
    for (const c of s.gente) c.foto = '';
    return terminar(s, puestosPor(s.puntos));
  }
  s.gente.forEach((c, i) => {
    if (!c.camara && c.tardo === null && entradas[i]?.tocoA) cazar(s, i);
  });
  if (s.quedan !== 0 && s.encontraron.length < s.gente.length) return;
  s.momento = 'resultado';
  s.lleva = 0;
  s.quedan = 0;
}

function alCelular(s: Colores, i: number, m: DelCelular): void {
  const c = s.gente[i]!;
  if (m.t === 'accion' && m.id === 'con-camara') c.camara = true;
  else if (m.t === 'accion' && m.id === 'sin-camara') c.camara = false;
  else if (
    m.t === 'hallazgo' &&
    // Uno que llega tarde no vale para el color siguiente.
    m.ronda === s.ronda &&
    s.fase === 'juego' &&
    s.momento === 'busca' &&
    c.camara &&
    c.tardo === null
  )
    encontrar(s, i, m.foto);
}

export const color: Mini<Colores> = {
  id: 'color',
  nombre: 'Buscá el color',
  lema: 'Encontrá en tu casa algo del color que se pide.',
  como: [
    'La pantalla pide un color: buscá algo así y mostráselo a la cámara, bien de cerca',
    'El primero suma más. No vale apuntarle a la pantalla',
    'Sin correr ni subirse a nada: hay tiempo',
    'A la pantalla va solo una fotito de lo que encontraste, y no se guarda',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  sensor: 'camara',
  mando: { palanca: false, a: '¡Ese!' },
  crear: (n, semilla) => {
    const p = partida(semilla);
    const mazo = COLORES.map((_, k) => k);
    const tocan = Array.from(
      { length: RONDAS },
      () => mazo.splice(Math.floor(sortear(p) * mazo.length), 1)[0]!,
    );
    return {
      ...p,
      gente: Array.from({ length: n }, () => ({
        camara: false,
        tardo: null,
        foto: '',
        van: 0,
        ultimo: -1,
      })),
      puntos: Array.from({ length: n }, () => 0),
      ronda: -1,
      tocan,
      momento: 'anuncio' as const,
      lleva: 0,
      encontraron: [],
    };
  },
  avanzar,
  pilotear: (s, i) => {
    const c = s.gente[i]!;
    if (s.momento !== 'busca' || c.camara || c.tardo !== null) return QUIETO;
    // Mira una vez cada color, y a veces se le pasa.
    if (s.lleva % TIRA.cada !== 24 + (i % 9)) return QUIETO;
    return { ...QUIETO, tocoA: pasando(s, i) === pedido(s) && capricho(s, i, 1) < 0.6 };
  },
  celular: (s, i) => {
    const c = s.gente[i]!;
    const busca = s.momento === 'busca' && s.fase === 'juego';
    const nada = { palanca: false };
    if (s.momento === 'resultado' || c.tardo !== null)
      return {
        titulo: c.tardo === null ? 'No llegaste' : '¡Lo encontraste!',
        detalle: `Vas ${s.puntos[i]} en este juego`,
        mando: nada,
      };
    // Durante la cuenta no se cuenta cuál es.
    const cual = s.ronda < 0 ? null : pedido(s);
    return {
      titulo: cual === null ? 'Prepará la cámara' : `Buscá algo ${COLORES[cual]!.nombre}`,
      detalle: c.camara || !busca ? '' : `Tocá cuando pase el ${COLORES[cual!]!.nombre}`,
      mando: c.camara || !busca ? nada : color.mando,
      extra: {
        tipo: 'color',
        ronda: s.ronda,
        color: busca ? cual : null,
        pasa: c.camara || !busca ? null : pasando(s, i),
        van: c.van,
      },
    };
  },
  alCelular,
};
