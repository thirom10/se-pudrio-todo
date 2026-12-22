/**
 * Balance: CPU contra CPU con semillas fijas y alternando de lado. No busca un 50% exacto, avisa
 * si un cambio de números deja a alguien sin chances. Con personajes nuevos se prueban solos.
 */
import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import type { Ficha } from '../characters/ficha';
import { personajesJugables } from '../characters/registro';
import { createMatch, step } from '../engine/match';
import { crearRival } from './rival';

const PARTIDAS = 80;

function simular(a: Ficha, b: Ficha) {
  let ganaA = 0;
  let especiales = 0;
  let combos = 0;
  for (let i = 0; i < PARTIDAS; i++) {
    const [p1, p2] = i % 2 ? [b, a] : [a, b];
    let m = createMatch({ p1: fichaAFighter(p1), p2: fichaAFighter(p2) });
    const x = crearRival('normal', i * 2 + 1, p1);
    const y = crearRival('normal', i * 2 + 2, p2);
    for (let t = 0; t < 60 * 60 * 6 && m.phase !== 'match_over'; t++) {
      m = step(m, x(m, 1), y(m, 2));
      for (const e of m.events) {
        if (e.type === 'special') especiales++;
        if (e.type === 'hit' && e.quality === 'combo') combos++;
      }
    }
    if ((m.winner === 1 ? p1 : m.winner === 2 ? p2 : null) === a) ganaA++;
  }
  return { ganaA: ganaA / PARTIDAS, especiales: especiales / PARTIDAS, combos: combos / PARTIDAS };
}

describe('balance CPU contra CPU (normal)', () => {
  personajesJugables.forEach((a, i) =>
    personajesJugables.slice(i + 1).forEach((b) =>
      it(`${a.id} contra ${b.id}: los dos tienen chances, y la CPU usa especiales y combos`, () => {
        const r = simular(a, b);
        expect(r.ganaA).toBeGreaterThan(0.3);
        expect(r.ganaA).toBeLessThan(0.7);
        expect(r.especiales).toBeGreaterThan(2);
        expect(r.combos).toBeGreaterThan(2);
      }, 60000),
    ),
  );
});
