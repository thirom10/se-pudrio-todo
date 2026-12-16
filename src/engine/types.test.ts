import { describe, expect, it } from 'vitest';
import { NEUTRAL_INPUT, TICKS_PER_SECOND } from './types';

describe('contrato del motor', () => {
  it('simula a 60 ticks por segundo', () => {
    expect(TICKS_PER_SECOND).toBe(60);
  });

  it('la entrada neutra no aprieta nada y no se puede modificar', () => {
    expect(Object.values(NEUTRAL_INPUT).every((v) => v === false)).toBe(true);
    expect(Object.isFrozen(NEUTRAL_INPUT)).toBe(true);
  });
});
