/** Issue #7 (S1): lector de secuencias puro. */
import { describe, expect, it } from 'vitest';
import {
  MOTION_BUTTON_TICKS,
  MOTION_STEP_TICKS,
  motionMatched,
  relativeDirection,
  specialTriggered,
  type RelativeDirection,
} from './motion';
import { mkInput } from './testing/fixtures';

const DF = ['down', 'forward'] as const;
const neutral = (n: number): RelativeDirection[] => Array.from({ length: n }, () => 'neutral');

describe('S1: lector de secuencias', () => {
  it('traduce las direcciones según el facing', () => {
    expect(relativeDirection(mkInput({ right: true }), 1)).toBe('forward');
    expect(relativeDirection(mkInput({ right: true }), -1)).toBe('back');
    expect(relativeDirection(mkInput({ left: true, down: true }), -1)).toBe('down-forward');
    expect(relativeDirection(mkInput({ left: true, down: true }), 1)).toBe('down-back');
    expect(relativeDirection(mkInput(), 1)).toBe('neutral');
  });

  it('reconoce ↓ → en orden, con o sin diagonal en el medio', () => {
    expect(motionMatched(['down', 'forward'], DF)).toBe(true);
    expect(motionMatched(['down', 'down-forward', 'forward'], DF)).toBe(true);
    // Diagonal tolerante: ↓ ↘ cuenta como ↓ →, y ↘ → también.
    expect(motionMatched(['down', 'down-forward'], DF)).toBe(true);
    expect(motionMatched(['down-forward', 'forward'], DF)).toBe(true);
  });

  it('rechaza el orden inverso y un paso diagonal que no se hizo exacto', () => {
    expect(motionMatched(['forward', 'down'], DF)).toBe(false);
    expect(motionMatched(['down', 'forward'], ['down', 'down-forward', 'forward'])).toBe(false);
    expect(
      motionMatched(['down', 'down-forward', 'forward'], ['down', 'down-forward', 'forward']),
    ).toBe(true);
  });

  it(`cada paso a lo sumo ${MOTION_STEP_TICKS} ticks después del anterior`, () => {
    expect(motionMatched(['down', ...neutral(MOTION_STEP_TICKS - 1), 'forward'], DF)).toBe(true);
    expect(motionMatched(['down', ...neutral(MOTION_STEP_TICKS), 'forward'], DF)).toBe(false);
  });

  it(`el botón a lo sumo ${MOTION_BUTTON_TICKS} ticks después del último paso`, () => {
    expect(motionMatched(['down', 'forward', ...neutral(MOTION_BUTTON_TICKS)], DF)).toBe(true);
    expect(motionMatched(['down', 'forward', ...neutral(MOTION_BUTTON_TICKS + 1)], DF)).toBe(false);
  });

  it('punch acepta J o K, kick acepta U o I, y hace falta flanco de subida', () => {
    const h: RelativeDirection[] = ['down', 'forward'];
    const sp = { motion: DF, button: 'punch' } as const;
    const n = mkInput();
    expect(specialTriggered(sp, h, mkInput({ punchLight: true }), n)).toBe(true);
    expect(specialTriggered(sp, h, mkInput({ punchHeavy: true }), n)).toBe(true);
    expect(specialTriggered(sp, h, mkInput({ kickLight: true }), n)).toBe(false);
    const held = mkInput({ punchLight: true });
    expect(specialTriggered(sp, h, held, held)).toBe(false);
    expect(
      specialTriggered({ motion: DF, button: 'kick' }, h, mkInput({ kickHeavy: true }), n),
    ).toBe(true);
  });
});
