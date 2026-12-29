/** Qué mini juegos salen y cuántas rondas de cada uno: lo que se elige antes de empezar. */
import { TODOS, miniDe } from './juegos/registro';
import type { IdMini } from './juegos/registro';
import { sortear } from './motor/comun';

/** Cuántas rondas se juega cada uno; con 0, está sacado. */
export type Veces = Readonly<Record<IdMini, number>>;
export const MAX_VECES = 9;
/** Los que deja el sorteo. */
export const SORTEO = 5;
/** Entre cuántos de los que quedan elige el que va último cuál es el del final. */
export const OPCIONES = 3;

const con = (cuantas: (id: IdMini) => number): Veces =>
  Object.fromEntries(TODOS.map((id) => [id, cuantas(id)])) as Record<IdMini, number>;
export const UNA_DE_CADA: Veces = con(() => 1);
export const NINGUNA: Veces = con(() => 0);

/** Cuántos celulares faltan para poder jugarlo; 0, se puede. La CPU no dibuja ni miente. */
export const faltanPara = (id: IdMini, gente: number): number =>
  miniDe(id).conCpu ? 0 : Math.max(0, miniDe(id).min - gente);
const sePuede = (gente: number) => (id: IdMini) => faltanPara(id, gente) === 0;

export const porQueNo = (id: IdMini, gente: number): string => {
  const n = faltanPara(id, gente);
  return n === 0 ? '' : n === 1 ? 'Falta 1 celular' : `Faltan ${n} celulares`;
};

/** Las rondas que se van a jugar de verdad: los que no se pueden no cuentan. */
export const rondasDe = (veces: Veces, gente: number): number =>
  TODOS.filter(sePuede(gente)).reduce((n, id) => n + veces[id], 0);

/** Unos pocos al azar, una ronda de cada uno. */
export function alAzar(gente: number, semilla: number): Veces {
  const azar = { azar: semilla };
  const mazo = TODOS.filter(sePuede(gente));
  const salen = Array.from(
    { length: Math.min(SORTEO, mazo.length) },
    () => mazo.splice(Math.floor(sortear(azar) * mazo.length), 1)[0]!,
  );
  return con((id) => (salen.includes(id) ? 1 : 0));
}

/** Los que tocan, mezclados: cada uno las veces que se pidió y, si alcanza, nunca dos seguidas el mismo. */
export function armarLista(veces: Veces, gente: number, semilla: number): IdMini[] {
  const azar = { azar: semilla };
  const quedan = new Map(TODOS.filter(sePuede(gente)).map((id) => [id, veces[id]]));
  const lista: IdMini[] = [];
  for (let faltan = rondasDe(veces, gente); faltan > 0; faltan--) {
    const hay = [...quedan].filter(([, n]) => n > 0);
    const otros = hay.filter(([id]) => id !== lista.at(-1));
    // Del que quedan demasiadas para separarlas, va una ya.
    const apurado = otros.filter(([, n]) => n * 2 > faltan);
    const mazo = apurado.length ? apurado : otros.length ? otros : hay;
    const [id, n] = mazo[Math.floor(sortear(azar) * mazo.length)]!;
    quedan.set(id, n - 1);
    lista.push(id);
  }
  return lista;
}

const seguidos = (lista: readonly IdMini[]): number =>
  lista.filter((id, i) => i > 0 && id === lista[i - 1]).length;

/** Deja `id` para el final, desde `desde`. Se juegan los mismos, las mismas veces. */
export function dejarAlFinal(lista: readonly IdMini[], desde: number, id: IdMini): IdMini[] {
  const quedan = lista.slice(desde);
  quedan.splice(quedan.indexOf(id), 1);
  const [derecho, reves] = [quedan, [...quedan].reverse()].map((x) => [
    ...lista.slice(0, desde),
    ...x,
    id,
  ]) as [IdMini[], IdMini[]];
  return seguidos(reves) < seguidos(derecho) ? reves : derecho;
}
