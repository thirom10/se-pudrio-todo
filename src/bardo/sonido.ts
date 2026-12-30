/** A qué suena cada cosa que pasa: casi todo son los sonidos de las peleas. */
import { sonarEfecto, sonarEvento } from '../audio/blips';
import type { AttackSlot, EngineEvent, EventType } from '../engine/types';
import type { Suceso } from './motor/tipos';

const evento = (type: EventType, s: Suceso): void =>
  sonarEvento({
    type,
    index: 0,
    tick: 0,
    round: 1,
    player: 1,
    ...(s.slot ? { slot: s.slot as AttackSlot } : {}),
    ...(s.calidad ? { quality: s.calidad } : {}),
    ...(s.que ? { prop: s.que } : {}),
  } satisfies EngineEvent);

/** Más juntos que esto, no se distinguen y aturden. */
const JUNTOS = 4;

/** `quienes` son los que mira cada uno de los de esta compu. */
export function sonarSucesos(sucesos: readonly Suceso[], quienes: readonly number[]): void {
  // Lo mío suena siempre; de los demás, lo que entre.
  const esMio = (s: Suceso) =>
    quienes.includes(s.de) || (s.a !== undefined && quienes.includes(s.a));
  const mios = sucesos.filter(esMio);
  const otros = sucesos.filter((s) => !esMio(s));
  for (const s of [...mios, ...otros].slice(0, Math.max(mios.length, JUNTOS))) sonar(s);
}

function sonar(s: Suceso): void {
  switch (s.tipo) {
    case 'golpe':
      return evento('hit', s);
    case 'bloqueo':
      return evento('block', s);
    case 'guardia_rota':
      return evento('guard_break', s);
    case 'especial':
      return evento('special', s);
    case 'agarre':
      return sonarEfecto('agarre');
    case 'rodillazo':
      return sonarEfecto('pinita');
    case 'lanzar':
    case 'tira':
      return evento('prop_throw', s);
    case 'estampar':
      return evento('throw', s);
    case 'zafar':
      return evento('throw_tech', s);
    case 'atropello':
    case 'choque':
      return evento('crash', s);
    case 'gente':
      return sonarEfecto('grito');
    case 'furia':
      return sonarEfecto('estruendo');
    case 'levanta':
      return evento('prop_pickup', s);
    case 'cosazo':
      return evento('prop_hit', s);
    case 'mancha':
      return evento('hazard_spawn', s);
    case 'resbala':
      return evento('slip', s);
    case 'abolla':
      return evento('object_hit', s);
    case 'rompe':
      return evento('object_break', s);
    case 'contra':
      evento('throw_tech', s);
      return sonarEfecto('golpe');
    case 'gastada':
      return sonarEfecto('madera');
    case 'aparece':
      return sonarEfecto('silbido');
    case 'regalo':
      return sonarEfecto('grito');
    case 'cambia':
      sonarEfecto('grito');
      return sonarEfecto('estruendo');
    case 'cae':
      return sonarEfecto('caida');
    case 'eliminado':
      return evento('ko', s);
    case 'arranca':
      return sonarEfecto('gong');
    case 'fin':
      return sonarEfecto('coro');
  }
}
