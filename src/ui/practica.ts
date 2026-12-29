/**
 * Piezas puras del modo práctica y de la partida: opciones de `createMatch`, el muñeco y los
 * carteles cortos de eventos (especial, llave, zafó, objeto).
 */
import { NEUTRAL_INPUT } from '../engine/types';
import type { EngineEvent, InputFrame, InputSource, MatchOptions } from '../engine/types';
import type { Ficha } from '../characters/ficha';
import type { Estilo } from './flujo';
import { OPCIONES_DE_SIEMPRE, reglasDelMotor } from './opciones';
import type { OpcionesDePelea } from './opciones';
import { textoXray } from '../scenes/guion/xray';
import { arena3dDe, propsParaMotor, type FichaEscenario } from '../stages/fichaEscenario';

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
 * Opciones de `createMatch` para el escenario. ÚNICO lugar donde se arman, incluidos los
 * objetos tirables del escenario. `peleadores`, entre los dos equipos: con más gente, dura más.
 */
export function opcionesDePartida(
  escenario: FichaEscenario,
  practica: boolean,
  estilo: Estilo = 'clasica',
  opciones: OpcionesDePelea = OPCIONES_DE_SIEMPRE,
  peleadores = 2,
): MatchOptions {
  const en3d = estilo === '3d';
  const { xMin, xMax } = escenario.limites;
  return {
    stageHalfWidth: (xMax - xMin) / 2,
    startDistance: escenario.spawnP2.x - escenario.spawnP1.x,
    props: propsParaMotor(escenario, [], en3d),
    ...(en3d ? { depth: arena3dDe(escenario) } : {}),
    ...(practica ? { practice: true, initialMeter: 1 } : reglasDelMotor(opciones, peleadores)),
  };
}

/** Hay cosas que no se rompen y ya. */
const ROTURAS: Readonly<Record<string, string>> = {
  producción: '¡SE CAYÓ PRODUCCIÓN!',
  'las cajas de producción': '¡DECÍA NO TOCAR!',
  'la parrilla': '¡LOS CHORIS NO!',
  'el dispenser': '¡SE INUNDÓ LA OFICINA!',
};

const textoDeRotura = (que: string): string =>
  ROTURAS[que] ?? `¡SE ${/^(los|las) /.test(que) ? 'ROMPIERON' : 'ROMPIÓ'} ${que.toUpperCase()}!`;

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
    // S6: la botella dejó una mancha de cerveza / alguien la pisó y se cayó.
    case 'hazard_spawn':
      return '¡CERVEZA EN EL PISO!';
    case 'slip':
      return '¡RESBALÓ!';
    // S7: el X-ray no se activó (lejos o rival en el piso) o lo esquivó saltando.
    case 'xray_denied':
    case 'xray_whiff':
      return textoXray(ev);
    case 'tag':
      return `¡ENTRA ${(ev.player === 1 ? p1 : p2).nombre.toUpperCase()}!`;
    case 'crash':
      return `¡CONTRA ${(ev.quality ?? 'algo').toUpperCase()}!`;
    case 'object_break':
      return textoDeRotura(ev.quality ?? 'algo');
    case 'ko':
      return ev.quality === 'retired' ? '¡SE DESCONECTÓ!' : null;
    default:
      return null;
  }
}
