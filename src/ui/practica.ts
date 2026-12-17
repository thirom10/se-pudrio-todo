/**
 * Piezas puras del modo práctica y de la partida: opciones de `createMatch`, el muñeco y los
 * carteles cortos de eventos (especial, llave, zafó, objeto).
 */
import { NEUTRAL_INPUT } from '../engine/types';
import type { EngineEvent, InputFrame, InputSource, MatchOptions } from '../engine/types';
import type { Ficha } from '../characters/ficha';
import type { FichaEscenario } from '../stages/fichaEscenario';

/** El muñeco nunca ataca: se queda quieto, bloquea parado (L) o bloquea agachado (S + L). */
export type ModoMuneco = 'quieto' | 'bloquea' | 'agachado';

export const NOMBRE_MUNECO: Readonly<Record<ModoMuneco, string>> = {
  quieto: 'Quieto',
  bloquea: 'Bloquea parado',
  agachado: 'Bloquea agachado',
};

const ORDEN: readonly ModoMuneco[] = ['quieto', 'bloquea', 'agachado'];

export function siguienteMuneco(m: ModoMuneco): ModoMuneco {
  return ORDEN[(ORDEN.indexOf(m) + 1) % ORDEN.length] ?? 'quieto';
}

const ENTRADAS: Readonly<Record<ModoMuneco, InputFrame>> = {
  quieto: NEUTRAL_INPUT,
  bloquea: Object.freeze({ ...NEUTRAL_INPUT, block: true }),
  agachado: Object.freeze({ ...NEUTRAL_INPUT, block: true, down: true }),
};

export function crearMuneco(modo: ModoMuneco): InputSource {
  const entrada = ENTRADAS[modo];
  return () => entrada;
}

/**
 * Opciones de `createMatch` para el escenario. ÚNICO lugar donde se arman: acá se conectan
 * los objetos tirables del escenario en la integración (T4).
 */
export function opcionesDePartida(escenario: FichaEscenario, practica: boolean): MatchOptions {
  const { xMin, xMax } = escenario.limites;
  return {
    stageHalfWidth: (xMax - xMin) / 2,
    startDistance: escenario.spawnP2.x - escenario.spawnP1.x,
    // INTEGRACIÓN (T4): props: propsParaMotor(escenario),
    ...(practica ? { practice: true, initialMeter: 1 } : {}),
  };
}

/** Cartel corto para un evento del motor; `null` si no lleva. */
export function textoDeEvento(ev: EngineEvent, p1: Ficha, p2: Ficha): string | null {
  switch (ev.type) {
    case 'special':
      return `¡${(ev.player === 1 ? p1 : p2).especial.nombre.toUpperCase()}!`;
    case 'throw':
      return '¡LLAVE!';
    case 'throw_tech':
      return '¡ZAFÓ!';
    case 'prop_hit':
      return ev.quality === 'blocked' ? '¡BLOQUEADO!' : '¡OBJETAZO!';
    default:
      return null;
  }
}
