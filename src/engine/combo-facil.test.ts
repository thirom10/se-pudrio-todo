/** Combo fácil: repetir J o U cuando pega encadena solo, con menos daño que a mano. */
import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import { personajesJugables } from '../characters/registro';
import { EASY_COMBO, EASY_COMBO_DAMAGE } from './constants';
import { createMatch, step } from './match';
import { mkInput } from './testing/fixtures';
import type { EngineEvent, FighterDefinition, InputFrame } from './types';

type Boton = 'punchLight' | 'punchHeavy' | 'kickLight' | 'kickHeavy';

function pelear(
  def: FighterDefinition,
  entrada: (t: number) => Partial<InputFrame>,
  p2: Partial<InputFrame> = {},
  ticks = 110,
) {
  let m = createMatch({ p1: def, p2: def }, { startDistance: 0.95 });
  const golpes: EngineEvent[] = [];
  const bloqueos: EngineEvent[] = [];
  for (let t = 0; t < ticks; t++) {
    const aturdido = m.p2.state === 'hit';
    m = step(m, mkInput(entrada(t)), mkInput(p2));
    for (const e of m.events) {
      if (e.player !== 1) continue;
      if (e.type === 'hit') golpes.push(e);
      // El especial que tira algo pega con el objeto; entra en el combo si el otro sigue aturdido.
      if (e.type === 'prop_hit' && e.quality === 'hit')
        golpes.push({ ...e, slot: 'special', quality: aturdido ? 'combo' : 'hit' });
    }
    bloqueos.push(...m.events.filter((e) => e.type === 'block' && e.player === 1));
  }
  return { golpes, bloqueos, m };
}

/** Aprieta `boton` `veces` veces, una cada `cada` ticks. */
const repetir =
  (boton: Boton, cada: number, veces: number) =>
  (t: number): Partial<InputFrame> => ({
    [boton]: t % cada < 2 && Math.floor(t / cada) < veces,
  });

describe.each(personajesJugables.map((f) => [f.id, fichaAFighter(f)] as const))(
  'combo fácil con %s',
  (_, def) => {
    it.each([
      ['punchLight', 'punch_light'],
      ['kickLight', 'kick_light'],
    ] as const)('repetir %s llega hasta el especial, a cualquier ritmo', (boton, slot) => {
      const ruta = EASY_COMBO[slot]!;
      for (const cada of [6, 7, 8, 9, 10]) {
        const { golpes } = pelear(def, repetir(boton, cada, 12));
        expect(golpes.slice(0, ruta.length).map((g) => g.slot)).toEqual(ruta);
        expect(golpes.slice(1, ruta.length).every((g) => g.quality === 'combo')).toBe(true);
      }
    });

    it('para donde uno para: dos toques son dos golpes', () => {
      const { golpes } = pelear(def, repetir('punchLight', 8, 2));
      expect(golpes.map((g) => g.slot)).toEqual(['punch_light', 'kick_light']);
    });

    it('a mano pega más: mismo combo, más daño', () => {
      const dano = (g: EngineEvent[]) => g.slice(0, 3).reduce((a, e) => a + (e.damage ?? 0), 0);
      const facil = pelear(def, repetir('punchLight', 8, 3)).golpes;
      const teclas: Boton[] = ['punchLight', 'kickLight', 'punchHeavy'];
      const mano = pelear(def, (t) => ({ [teclas[Math.floor(t / 8)]!]: t < 24 && t % 8 < 2 }));
      expect(mano.golpes.map((g) => g.slot)).toEqual(facil.map((g) => g.slot));
      expect(dano(facil)).toBeLessThan(dano(mano.golpes));
      // El primero vale entero: todavía no es combo fácil.
      expect(facil[0]!.damage).toBe(mano.golpes[0]!.damage);
      expect(facil[1]!.rawDamage! / mano.golpes[1]!.rawDamage!).toBeCloseTo(EASY_COMBO_DAMAGE, 0);
    });

    it('contra una guardia no sigue solo: no te deja vendido', () => {
      const { bloqueos } = pelear(def, repetir('punchLight', 8, 6), { block: true });
      expect(bloqueos.length).toBeGreaterThan(0);
      expect(bloqueos.every((b) => b.slot === 'punch_light')).toBe(true);
    });
  },
);
