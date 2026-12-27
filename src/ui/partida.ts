/**
 * Partida en curso: el `MatchState` más los carteles entre rounds ("ROUND 2", "K.O.",
 * "TIEMPO", "¡A PELEAR!"). Pura: la UI la avanza un tick por vez desde el loop.
 *
 * Al empezar cada round la pelea queda congelada `ESPERA_ROUND` ticks con el cartel del round;
 * el motor ya hace su propia pausa corta tras el K.O. (fase `round_over`).
 */
import { step } from '../engine/match';
import type { EngineEvent, InputFrame, MatchState } from '../engine/types';
import { leerImpacto } from './impacto';
import type { Impacto } from './impacto';

export const ESPERA_ROUND = 75;
export const DURACION_PELEEN = 45;
/** Ticks que se ve el cartel final antes de pasar a la fase de victoria. */
export const ESPERA_FINAL = 150;

export interface Partida {
  match: MatchState;
  /** Ticks que quedan con la pelea congelada (cartel de round). */
  espera: number;
  cartel: string | null;
  cartelTicks: number;
  /** Ticks que faltan para dar por terminada la partida tras el `match_end`. */
  final: number;
  terminada: boolean;
  /** Eventos del último tick avanzado. */
  eventos: readonly EngineEvent[];
  /** Ticks que quedan de la pausa del golpe: la pelea se frena un instante al conectar. */
  pausa?: number;
  /** Último golpe que recibió cada uno (p1, p2), para la reacción y los efectos. */
  impactos?: readonly [Impacto | null, Impacto | null];
  /** El golpe que está frenando la pelea ahora. */
  impacto?: Impacto | null;
  /** El K.O. fue con un X-ray: el que perdió ya quedó en el piso, no sale volando. */
  koDeXray?: boolean;
  /** Práctica: sin carteles ni espera entre rounds. */
  practica?: boolean;
}

export function crearPartida(match: MatchState, practica = false): Partida {
  if (practica) {
    return {
      match,
      espera: 0,
      cartel: null,
      cartelTicks: 0,
      final: -1,
      terminada: false,
      eventos: [],
      practica,
    };
  }
  const [a, b] = match.teams?.map((t) => t.members.length) ?? [1, 1];
  return {
    match,
    espera: ESPERA_ROUND,
    // Con compañeros hay un solo round: se anuncia cuántos son.
    cartel: a! + b! > 2 ? `${a} CONTRA ${b}` : `ROUND ${match.round}`,
    cartelTicks: ESPERA_ROUND,
    final: -1,
    terminada: false,
    eventos: [],
  };
}

function cartelDeFin(ev: EngineEvent): string {
  if (ev.winner === 0 || ev.reason === 'draw') return 'EMPATE';
  return ev.reason === 'time' ? 'TIEMPO' : 'K.O.';
}

export function tickPartida(p: Partida, in1: InputFrame, in2: InputFrame): Partida {
  if (p.terminada) return { ...p, eventos: [] };
  if (p.espera > 0) {
    const espera = p.espera - 1;
    if (espera === 0) {
      return { ...p, espera, cartel: '¡A PELEAR!', cartelTicks: DURACION_PELEEN, eventos: [] };
    }
    return { ...p, espera, eventos: [] };
  }
  if (p.pausa) return { ...p, pausa: p.pausa - 1, eventos: [] };
  if (p.final >= 0) {
    const final = p.final - 1;
    return { ...p, final, terminada: final <= 0, eventos: [] };
  }

  const match = step(p.match, in1, in2);
  let { cartel, cartelTicks, espera, final } = p;
  cartelTicks = Math.max(0, cartelTicks - 1);
  if (cartelTicks === 0) cartel = null;

  for (const ev of match.events) {
    if (ev.type === 'round_end') {
      cartel = cartelDeFin(ev);
      cartelTicks = 90;
    }
    if (ev.type === 'match_end') final = ESPERA_FINAL;
  }
  // Por equipos: cayó uno, pero sigue otro.
  if (match.phase === 'tag' && p.match.phase !== 'tag') {
    cartel = 'K.O.';
    cartelTicks = 55;
  }
  if (match.round !== p.match.round) {
    espera = ESPERA_ROUND;
    cartel = `ROUND ${match.round}`;
    cartelTicks = ESPERA_ROUND;
  }
  if (p.practica) {
    cartel = null;
    espera = 0;
  }
  const { impacto, pausa } = leerImpacto(match.events);
  const antes = p.impactos ?? [null, null];
  const termino = match.events.some((e) => e.type === 'xray_end' && (e.health ?? 1) <= 0);
  const entro = match.events.some((e) => e.type === 'tag' && e.quality === 'ko');
  const koDeXray = termino || (!!p.koDeXray && match.round === p.match.round && !entro);
  return {
    match,
    pausa,
    impacto: impacto ?? p.impacto ?? null,
    impactos: impacto ? (impacto.blanco === 1 ? [impacto, antes[1]] : [antes[0], impacto]) : antes,
    espera,
    cartel,
    cartelTicks,
    final,
    terminada: false,
    eventos: match.events,
    ...(koDeXray ? { koDeXray } : {}),
    ...(p.practica ? { practica: true } : {}),
  };
}
