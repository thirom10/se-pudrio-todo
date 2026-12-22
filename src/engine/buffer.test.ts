/** Issue #36: lo que se aprieta un instante antes de quedar libre sale, y de cerca siempre conecta. */
import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import { personajesJugables } from '../characters/registro';
import { createMatch, step } from './match';
import { NEUTRAL_INPUT } from './types';
import type { AttackSlot, InputFrame, MatchState } from './types';

const N = NEUTRAL_INPUT;
const BOTONES: readonly (readonly [AttackSlot, Partial<InputFrame>])[] = [
  ['punch_light', { punchLight: true }],
  ['punch_heavy', { punchHeavy: true }],
  ['kick_light', { kickLight: true }],
  ['kick_heavy', { kickHeavy: true }],
  ['crouch_punch', { down: true, punchLight: true }],
  ['crouch_kick', { down: true, kickLight: true }],
];

const nuevo = (a = personajesJugables[0]!, b = personajesJugables[1]!): MatchState =>
  createMatch({ p1: fichaAFighter(a), p2: fichaAFighter(b) });

/** Camina hasta quedar pegado (se frenan las cajas de empuje). */
const acercar = (m: MatchState): MatchState => {
  for (let i = 0; i < 200; i++) m = step(m, { ...N, right: true }, N);
  return step(m, N, N);
};

describe('buffer de golpes', () => {
  it('un golpe apretado al final de la recuperación sale apenas queda libre', () => {
    let m = step(nuevo(), { ...N, punchLight: true }, N);
    while (m.p1.state === 'attack') {
      const { startup, active, recovery } = personajesJugables[0]!.ataques.punch_light.frames;
      const falta = startup + active + recovery - m.p1.attackTick;
      m = step(m, falta === 4 ? { ...N, kickHeavy: true } : N, N);
      if (m.p1.attackSlot === 'kick_heavy') break;
    }
    m = step(m, N, N);
    expect(m.p1.attackSlot).toBe('kick_heavy');
  });
  it('apretado mucho antes no queda guardado', () => {
    let m = step(nuevo(), { ...N, punchHeavy: true }, N);
    m = step(m, { ...N, kickHeavy: true }, N);
    for (let i = 0; i < 80; i++) {
      m = step(m, N, N);
      expect(m.p1.attackSlot).not.toBe('kick_heavy');
    }
  });
});

describe('a distancia de contacto todo golpe conecta', () => {
  for (const a of personajesJugables)
    for (const b of personajesJugables)
      for (const [slot, boton] of BOTONES)
        it(`${a.id} → ${b.id}: ${slot}`, () => {
          let m = acercar(nuevo(a, b));
          m = step(m, { ...N, ...boton }, N);
          let conecto = false;
          for (let i = 0; i < 45 && !conecto; i++) {
            m = step(m, N, N);
            conecto = m.events.some((e) => e.type === 'hit' && e.quality !== 'whiff');
          }
          expect(conecto).toBe(true);
        });
});
