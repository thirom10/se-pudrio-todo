/**
 * El selector de personajes, puro: la grilla (personajes, "al azar" y casilleros bloqueados), cómo
 * se mueve el cursor de cada jugador y qué se elige. Lo guarda `useSeleccion.ts`.
 */
import { elegirRival } from './flujo';
import type { Modo } from './flujo';

export type Casilla =
  | { readonly tipo: 'personaje'; readonly id: string }
  | { readonly tipo: 'azar' }
  | { readonly tipo: 'bloqueado' };

export type Direccion = 'izquierda' | 'derecha' | 'arriba' | 'abajo';

/** Fila y columna de una casilla. */
export type Lugar = readonly [fila: number, columna: number];

/** Los de siempre van primero: Juan a la izquierda y Thiago a la derecha del signo de pregunta. */
const PRIMEROS = ['juan', 'thiago'];
/** Casilleros por fila; "al azar" va en el medio de la segunda. */
const FILAS = [2, 3, 3];
const FILA_CENTRAL = 1;
const AZAR: Casilla = { tipo: 'azar' };
const BLOQUEADO: Casilla = { tipo: 'bloqueado' };

/**
 * Arma la grilla. Los dos primeros van a los costados de "al azar" y los que se sumen van ocupando
 * los casilleros bloqueados; si no alcanzan, se agregan filas de tres.
 */
export function armarGrilla(ids: readonly string[]): Casilla[][] {
  const orden = [
    ...PRIMEROS.filter((id) => ids.includes(id)),
    ...ids.filter((id) => !PRIMEROS.includes(id)),
  ];
  const filas = [...FILAS];
  const lugares = () => filas.reduce((a, n) => a + n, 0) - 1;
  while (lugares() < orden.length) filas.push(3);
  const siguiente = (): Casilla => {
    const id = orden.shift();
    return id ? { tipo: 'personaje', id } : BLOQUEADO;
  };
  // Primero la fila del medio, después el resto de arriba hacia abajo.
  const central = [siguiente(), AZAR, siguiente()];
  return filas.map((n, f) => (f === FILA_CENTRAL ? central : Array.from({ length: n }, siguiente)));
}

export const casillaEn = (grilla: readonly Casilla[][], [f, c]: Lugar): Casilla =>
  grilla[f]?.[c] ?? BLOQUEADO;

export function lugarDe(grilla: readonly Casilla[][], id: string): Lugar {
  for (const [f, fila] of grilla.entries())
    for (const [c, casilla] of fila.entries())
      if (casilla.tipo === 'personaje' && casilla.id === id) return [f, c];
  return [FILA_CENTRAL, 1];
}

/** Un paso del cursor, dando la vuelta en los bordes. Entre filas va a la casilla más cercana. */
export function mover(grilla: readonly Casilla[][], [f, c]: Lugar, hacia: Direccion): Lugar {
  const ancho = grilla[f]!.length;
  if (hacia === 'izquierda') return [f, (c - 1 + ancho) % ancho];
  if (hacia === 'derecha') return [f, (c + 1) % ancho];
  const fila = (f + (hacia === 'abajo' ? 1 : -1) + grilla.length) % grilla.length;
  const nuevo = grilla[fila]!.length;
  // Las filas están centradas: se compara la distancia al medio.
  const x = c - (ancho - 1) / 2;
  let mejor = 0;
  let puntaje = Infinity;
  for (let i = 0; i < nuevo; i++) {
    const xi = i - (nuevo - 1) / 2;
    // A igual distancia, la de más afuera: así no se cruza de lado.
    const p = Math.abs(xi - x) - Math.abs(xi) * 0.001;
    if (p < puntaje) {
      puntaje = p;
      mejor = i;
    }
  }
  return [fila, mejor];
}

export interface Seleccion {
  grilla: Casilla[][];
  modo: Modo;
  /** Cursor de cada lado; el segundo no se usa contra la CPU. */
  cursor: readonly [Lugar, Lugar];
  /** Personaje confirmado de cada lado. */
  elegido: readonly [string | null, string | null];
  /** "Al azar" todavía está dando vueltas. */
  girando: readonly [boolean, boolean];
  /** Contra la CPU: con quién te toca pelear. */
  rival: string;
  /** Cuántas veces se quiso elegir uno bloqueado, para sacudir la casilla. */
  rechazos: number;
}

type Azar = () => number;

export const idsDe = (grilla: readonly Casilla[][]): string[] =>
  grilla.flat().flatMap((c) => (c.tipo === 'personaje' ? [c.id] : []));

export function empezar(ids: readonly string[], modo: Modo, azar: Azar = Math.random): Seleccion {
  const grilla = armarGrilla(ids);
  // Arrancan uno a cada lado del signo de pregunta.
  const primero = casillaEn(grilla, [FILA_CENTRAL, 0]);
  const segundo = casillaEn(grilla, [FILA_CENTRAL, 2]);
  return {
    grilla,
    modo,
    cursor: [
      [FILA_CENTRAL, 0],
      [FILA_CENTRAL, segundo.tipo === 'personaje' ? 2 : 1],
    ],
    elegido: [null, null],
    girando: [false, false],
    rival: primero.tipo === 'personaje' ? elegirRival(idsDe(grilla), primero.id, azar) : '',
    rechazos: 0,
  };
}

const cambiar = <T>(par: readonly [T, T], lado: 0 | 1, valor: T): readonly [T, T] =>
  lado === 0 ? [valor, par[1]] : [par[0], valor];

/**
 * Qué lado maneja un jugador ahora, o `null` si ya eligió. En práctica J1 elige primero el suyo y
 * después el muñeco; contra la CPU solo elige J1.
 */
export function ladoDe(s: Seleccion, jugador: 0 | 1): 0 | 1 | null {
  if (s.modo === 'dos') return s.elegido[jugador] ? null : jugador;
  if (!s.elegido[0]) return 0;
  return s.modo === 'practica' && !s.elegido[1] && !s.girando[0] ? 1 : null;
}

export function ponerCursor(
  s: Seleccion,
  jugador: 0 | 1,
  lugar: Lugar,
  azar: Azar = Math.random,
): Seleccion {
  const lado = ladoDe(s, jugador);
  if (lado === null) return s;
  const [f, c] = s.cursor[lado];
  if (f === lugar[0] && c === lugar[1]) return s;
  const casilla = casillaEn(s.grilla, lugar);
  const nuevoRival = s.modo === 'versus' && casilla.tipo === 'personaje';
  return {
    ...s,
    cursor: cambiar(s.cursor, lado, lugar),
    rival: nuevoRival ? elegirRival(idsDe(s.grilla), casilla.id, azar) : s.rival,
  };
}

export const moverCursor = (
  s: Seleccion,
  jugador: 0 | 1,
  hacia: Direccion,
  azar: Azar = Math.random,
): Seleccion => {
  const lado = ladoDe(s, jugador);
  return lado === null ? s : ponerCursor(s, jugador, mover(s.grilla, s.cursor[lado], hacia), azar);
};

/** Confirma lo que hay bajo el cursor. Un bloqueado no se elige: solo suma un rechazo. */
export function confirmar(s: Seleccion, jugador: 0 | 1, azar: Azar = Math.random): Seleccion {
  const lado = ladoDe(s, jugador);
  if (lado === null) return s;
  const casilla = casillaEn(s.grilla, s.cursor[lado]);
  if (casilla.tipo === 'bloqueado') return { ...s, rechazos: s.rechazos + 1 };
  if (casilla.tipo === 'personaje') return { ...s, elegido: cambiar(s.elegido, lado, casilla.id) };
  const ids = idsDe(s.grilla);
  const id = ids[Math.min(ids.length - 1, Math.floor(azar() * ids.length))]!;
  return {
    ...s,
    elegido: cambiar(s.elegido, lado, id),
    girando: cambiar(s.girando, lado, true),
    rival: s.modo === 'versus' ? elegirRival(ids, id, azar) : s.rival,
  };
}

/** "Al azar" terminó de dar vueltas: el cursor cae en el que salió. */
export function frenar(s: Seleccion, lado: 0 | 1): Seleccion {
  const id = s.elegido[lado];
  if (!id || !s.girando[lado]) return s;
  return {
    ...s,
    girando: cambiar(s.girando, lado, false),
    cursor: cambiar(s.cursor, lado, lugarDe(s.grilla, id)),
  };
}

/** Deshace la última elección; `null` si no había ninguna (hay que volver al menú). */
export function deshacer(s: Seleccion): Seleccion | null {
  if (s.elegido[1]) return { ...s, elegido: [s.elegido[0], null], girando: [s.girando[0], false] };
  if (s.elegido[0]) return { ...s, elegido: [null, null], girando: [false, false] };
  return null;
}

/** Deshace lo que eligió uno solo (online); `null` si no había elegido. */
export const deshacerLado = (s: Seleccion, lado: 0 | 1): Seleccion | null =>
  s.elegido[lado]
    ? {
        ...s,
        elegido: cambiar(s.elegido, lado, null),
        girando: cambiar(s.girando, lado, false),
      }
    : null;

/** Pone un lado tal como lo tiene el rival en su compu. */
export const fijarLado = (
  s: Seleccion,
  lado: 0 | 1,
  { lugar, elegido, girando }: { lugar: Lugar; elegido: string | null; girando: boolean },
): Seleccion => ({
  ...s,
  cursor: cambiar(s.cursor, lado, lugar),
  elegido: cambiar(s.elegido, lado, elegido),
  girando: cambiar(s.girando, lado, girando),
});

/** Los dos luchadores cuando ya está todo decidido, o `null`. */
export function pelea(s: Seleccion): { p1: string; p2: string } | null {
  const p1 = s.elegido[0];
  const p2 = s.modo === 'versus' ? s.rival : s.elegido[1];
  return p1 && p2 && !s.girando[0] && !s.girando[1] ? { p1, p2 } : null;
}

/** Qué se muestra parado de cada lado. */
export function mostrado(s: Seleccion, lado: 0 | 1): Casilla {
  if (s.girando[lado]) return AZAR;
  const id = s.elegido[lado];
  if (id) return { tipo: 'personaje', id };
  if (lado === 1 && s.modo === 'versus') {
    const mio = casillaEn(s.grilla, s.cursor[0]);
    // Con "al azar" tampoco se sabe contra quién va a ser.
    return s.girando[0] || (mio.tipo === 'azar' && !s.elegido[0])
      ? AZAR
      : { tipo: 'personaje', id: s.rival };
  }
  return casillaEn(s.grilla, s.cursor[lado]);
}
