/**
 * El estado de un todos contra todos. Es de datos y nada más: el motor (`pelea.ts`) lo cambia en el lugar
 * y `copiar.ts` lo copia. Los jugadores van por número, desde 0.
 *
 * Cada uno es un `Fighter` del motor de siempre (`src/engine`): camina, pega y se cubre con las mismas
 * reglas y los mismos golpes de su ficha. Lo de acá es lo que hace falta para que sean muchos.
 */
import type { Fighter } from '../../engine/fighter';
import type { DepthArena, FighterDefinition, PropSnapshot } from '../../engine/types';

/** Tiene agarrado a `quien`. */
export interface Agarre {
  quien: number;
  /** Ticks que lleva; el forcejeo del otro los apura. */
  ticks: number;
  golpes: number;
  /** Ticks hasta poder pegarle otra vez. */
  espera: number;
}

/** Va por el aire porque alguien lo tiró. */
export interface Vuelo {
  /** Quién lo tiró. */
  de: number;
  ticks: number;
  /** Velocidad sobre su línea, en m/tick. */
  vx: number;
  /** A quiénes ya se llevó puestos. */
  tocados: number[];
}

/** Lo que se acuerda la CPU entre un tick y otro. */
export interface Piloto {
  plan: 'ir' | 'rodear' | 'cubrirse' | 'zafar' | 'buscar';
  /** Ticks que le quedan a ese plan. */
  hasta: number;
  /** Para qué lado rodea, y ticks hasta poder volver a pegar. */
  lado: number;
  calma: number;
}

export interface Peleador {
  readonly id: string;
  /** La ficha, y la misma con la furia puesta. No cambian: las copias las comparten. */
  readonly def: FighterDefinition;
  readonly furioso: FighterDefinition;
  /** Hay una persona atrás. Si se le corta internet, la CPU lo maneja igual. */
  readonly humano: boolean;
  f: Fighter;
  /** Botones del tick anterior. */
  antes: number;
  /** A quién le apunta, y si lo eligió a mano. */
  blanco: number | null;
  fijo: boolean;
  /** Primer toque de una dirección, esperando el segundo para correr. */
  toque: { dir: number; ticks: number };
  corre: boolean;
  /** Ticks que todavía vale el salto pedido. */
  salto: number;
  agarre: Agarre | null;
  /** Quién lo tiene agarrado. */
  preso: number | null;
  vuelo: Vuelo | null;
  /** Ticks de furia que quedan. */
  furia: number;
  /** El último que le hizo daño y hace cuánto: si se cae solo contra algo, el K.O. es de ese. */
  ultimo: { quien: number; ticks: number } | null;
  /** En qué puesto quedó; `null` mientras sigue en pie. */
  puesto: number | null;
  /** Cuántos bajó y cuánto daño hizo. */
  bajados: number;
  hecho: number;
  piloto: Piloto;
}

export interface Cosa {
  id: string;
  /** Qué es (`src/scenes/objetos.ts`). */
  kind: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  state: PropSnapshot['state'];
  /** Quién la tiene en la mano o la tiró. */
  holder: number | null;
  /** La sacó con un especial: de esas hay una sola por jugador. */
  owner: number | null;
  /** Deja una mancha si toca el piso sin pegarle a nadie. */
  hazard: 'cerveza' | null;
  damage: number;
  speed: number;
  lift: number;
}

export interface Mancha {
  id: string;
  x: number;
  z: number;
  ticksLeft: number;
  /** Los que ya se resbalaron y todavía no salieron. */
  immune: number[];
}

export type TipoDeSuceso =
  | 'golpe'
  | 'bloqueo'
  | 'guardia_rota'
  | 'especial'
  | 'agarre'
  | 'rodillazo'
  | 'lanzar'
  | 'estampar'
  | 'zafar'
  /** Uno que venía volando se llevó puesto a otro. */
  | 'atropello'
  /** Se dio contra algo. `que` dice contra qué. */
  | 'choque'
  /** La gente de alrededor lo empujó de vuelta. */
  | 'gente'
  | 'furia'
  | 'levanta'
  | 'tira'
  | 'cosazo'
  | 'mancha'
  | 'resbala'
  | 'abolla'
  | 'rompe'
  | 'eliminado'
  | 'arranca'
  | 'fin';

export interface Suceso {
  readonly tipo: TipoDeSuceso;
  /** Quién lo hizo. */
  readonly de: number;
  /** A quién. */
  readonly a?: number;
  readonly danio?: number;
  readonly slot?: string;
  readonly calidad?: string;
  readonly que?: string;
}

export type Fase = 'cuenta' | 'pelea' | 'fin';

export interface Pelea {
  tick: number;
  fase: Fase;
  /** Ticks desde que empezó la fase. */
  faseTicks: number;
  /** Cuánto dura la pelea antes de que gane el más entero. */
  readonly limite: number;
  peleadores: Peleador[];
  arena: DepthArena;
  /** El borde es gente parada mirando, no una pared: empuja de vuelta. */
  readonly conGente: boolean;
  cosas: Cosa[];
  manchas: Mancha[];
  /** Para numerar lo que aparece en la pelea. */
  serie: number;
  /** Semilla del azar de la CPU. */
  azar: number;
  /** Quién ganó; `null` si sigue o si cayeron todos juntos. */
  ganador: number | null;
  /** Lo que pasó en este tick. */
  sucesos: Suceso[];
}
