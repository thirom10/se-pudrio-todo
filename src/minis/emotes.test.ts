import { describe, expect, it } from 'vitest';
import { personajesJugables } from '../characters/registro';
import { emotesDe } from './emotes';
import { gestoDe } from './escena/festejos';

describe('los emotes', () => {
  it('cada personaje tiene varios, sin repetir, con lo suyo primero, y todos se pueden dibujar', () => {
    for (const { id } of [...personajesJugables, { id: 'uno-nuevo' }]) {
      const suyos = emotesDe(id);
      expect(suyos.length).toBeGreaterThanOrEqual(5);
      expect(new Set(suyos.map((x) => x.id)).size).toBe(suyos.length);
      for (const x of suyos)
        for (const t of [0, 0.7, 2.7, 5]) {
          const { pose } = gestoDe(id, x.id, t);
          expect(Object.keys(pose).length).toBeGreaterThan(3);
          expect(JSON.stringify(pose)).not.toContain('null');
        }
    }
    const lo = (id: string) => emotesDe(id)[0]!.nombre;
    expect([lo('thiago'), lo('juan'), lo('mateo')]).toEqual(['Birra', 'Paf', 'Biblia']);
  });
});
