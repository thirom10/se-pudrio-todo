/**
 * Todo lo que hace falta para repetir una pelea online tal cual: quiénes, dónde y los botones de los
 * dos. Si las pantallas se desfasan, se puede bajar y rehacer acá para encontrar en qué tick pasó.
 */
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { createMatch } from '../engine/match';
import { obtenerEscenario } from '../stages/registro';
import { crearPartida } from '../ui/partida';
import type { Partida } from '../ui/partida';
import type { Estilo } from '../ui/flujo';
import type { OpcionesDePelea } from '../ui/opciones';
import { opcionesDePartida } from '../ui/practica';
import { crearCuadro, huella, tickCuadro } from './cuadro';
import type { Cuadro } from './cuadro';
import type { Huella } from './sesion';

export interface Registro {
  readonly version: string;
  readonly p1: string;
  readonly p2: string;
  readonly escenario: string;
  readonly estilo: Estilo;
  readonly opciones: OpcionesDePelea;
  /** Qué jugador lo guardó. */
  readonly yo: 1 | 2;
  /** Botones por tick de J1 y de J2. */
  readonly botones: readonly [readonly number[], readonly number[]];
  /** Lo que le dio a cada compu en el primer tick distinto. */
  readonly desfase: { readonly tick: number; readonly mia: number; readonly suya: number };
}

/** La partida tal como empieza en las dos compus. */
export function partidaDe(
  p1: string,
  p2: string,
  escenario: string,
  estilo: Estilo = 'clasica',
  opciones?: OpcionesDePelea,
): Partida {
  const [a, b, e] = [obtenerPersonaje(p1), obtenerPersonaje(p2), obtenerEscenario(escenario)];
  if (!a || !b || !e) throw new Error(`No se puede armar ${p1} contra ${p2} en ${escenario}`);
  return crearPartida(
    createMatch(
      { p1: fichaAFighter(a), p2: fichaAFighter(b) },
      opcionesDePartida(e, false, estilo, opciones),
    ),
  );
}

/** Juega de nuevo un registro: cómo termina y las huellas de los ticks pedidos. */
export function reproducir(
  r: Pick<Registro, 'p1' | 'p2' | 'escenario' | 'estilo' | 'opciones' | 'botones'>,
  ticks: readonly number[] = [],
): { cuadro: Cuadro; huellas: Huella[] } {
  const [b1, b2] = r.botones;
  let cuadro = crearCuadro(partidaDe(r.p1, r.p2, r.escenario, r.estilo, r.opciones));
  const huellas: Huella[] = [];
  for (let t = 0; t < Math.min(b1.length, b2.length); t++) {
    cuadro = tickCuadro(cuadro, b1[t]!, b2[t]!);
    if (ticks.includes(t + 1)) huellas.push({ tick: t + 1, valor: huella(cuadro) });
  }
  return { cuadro, huellas };
}
