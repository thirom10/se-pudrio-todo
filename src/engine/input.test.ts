/**
 * S10: entrada abstracta. El motor solo ve `InputFrame`; el teclado es una tabla pura.
 */

import { describe, expect, it } from 'vitest';
import {
  KEYBOARD_MAP,
  anyAttackPressed,
  attackButtonPressed,
  inputEdges,
  inputFromKeyCodes,
  isAttackCode,
  keyCodesPressed,
  releasedEdges,
} from './input';
import { NEUTRAL_INPUT } from './types';
import { FIXTURE } from './testing/fixtures';
import type { InputFrame } from './types';

const mk = (over: Partial<InputFrame> = {}): InputFrame => ({ ...NEUTRAL_INPUT, ...over });

describe('S10: flancos de input', () => {
  it('detecta la pulsación en el flanco de subida, no mientras se mantiene', () => {
    const edges = inputEdges(mk({ punchLight: true }), NEUTRAL_INPUT);
    expect(edges.punchLight).toBe(true);
    expect(edges.anyAttack).toBe(true);
    const held = inputEdges(mk({ punchLight: true }), mk({ punchLight: true }));
    expect(held.punchLight).toBe(false);
    expect(held.anyAttack).toBe(false);
  });

  it('detecta la liberación de un botón', () => {
    const released = releasedEdges(NEUTRAL_INPUT, mk({ block: true }));
    expect(released.block).toBe(true);
    expect(inputEdges(NEUTRAL_INPUT, NEUTRAL_INPUT).block).toBe(false);
  });

  it('los inputs neutrales no generan flancos', () => {
    const edges = inputEdges(NEUTRAL_INPUT, NEUTRAL_INPUT);
    expect(Object.values(edges).every((v) => v === false)).toBe(true);
  });

  it('los cuatro botones de golpe cuentan como ataque; bloquear y moverse no', () => {
    for (const button of ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy'] as const) {
      const edges = inputEdges(mk({ [button]: true }), NEUTRAL_INPUT);
      expect(anyAttackPressed(edges)).toBe(true);
      expect(attackButtonPressed(edges)).toBe(true);
    }
    const notAttack = inputEdges(mk({ block: true, grab: true, left: true }), NEUTRAL_INPUT);
    expect(anyAttackPressed(notAttack)).toBe(false);
    expect(attackButtonPressed(notAttack)).toBe(false);
    expect(notAttack.grab).toBe(true);
  });

  it('NEUTRAL_INPUT está congelado y cubre los 10 campos', () => {
    expect(Object.isFrozen(NEUTRAL_INPUT)).toBe(true);
    expect(Object.keys(NEUTRAL_INPUT)).toHaveLength(10);
    expect(Object.values(NEUTRAL_INPUT).every((v) => v === false)).toBe(true);
  });
});

describe('S10: mapeo de teclado (docs/PLAN.md)', () => {
  it('A/D mueven, W salta, S agacha, L bloquea', () => {
    expect(KEYBOARD_MAP.KeyA).toBe('left');
    expect(KEYBOARD_MAP.KeyD).toBe('right');
    expect(KEYBOARD_MAP.KeyW).toBe('up');
    expect(KEYBOARD_MAP.KeyS).toBe('down');
    expect(KEYBOARD_MAP.KeyL).toBe('block');
  });

  it('J/K son puño ligero/fuerte, U/I patada ligera/fuerte, H agarre', () => {
    expect(KEYBOARD_MAP.KeyJ).toBe('punchLight');
    expect(KEYBOARD_MAP.KeyK).toBe('punchHeavy');
    expect(KEYBOARD_MAP.KeyU).toBe('kickLight');
    expect(KEYBOARD_MAP.KeyI).toBe('kickHeavy');
    expect(KEYBOARD_MAP.KeyH).toBe('grab');
  });

  it('construye el InputFrame desde un set de códigos', () => {
    const input = inputFromKeyCodes(['KeyD', 'KeyJ']);
    expect(input.right).toBe(true);
    expect(input.punchLight).toBe(true);
    expect(input.left).toBe(false);
    expect(input.block).toBe(false);
  });

  it('ignora teclas que no están en la tabla', () => {
    const input = inputFromKeyCodes(['Space', 'Escape', 'KeyZ']);
    expect(input).toEqual(NEUTRAL_INPUT);
    expect(keyCodesPressed(['Space'])).toEqual(new Set());
  });

  it('sin teclas: exactamente el input neutral', () => {
    expect(inputFromKeyCodes([])).toEqual(NEUTRAL_INPUT);
  });

  it('la tabla es inmutable y solo produce campos de InputFrame', () => {
    expect(Object.isFrozen(KEYBOARD_MAP)).toBe(true);
    const fields: (keyof InputFrame)[] = [
      'left',
      'right',
      'up',
      'down',
      'block',
      'punchLight',
      'punchHeavy',
      'kickLight',
      'kickHeavy',
      'grab',
      'sideIn',
      'sideOut',
      'tag',
    ];
    for (const code of Object.keys(KEYBOARD_MAP)) {
      expect(fields).toContain(KEYBOARD_MAP[code]);
      if (!isAttackCode(code)) continue;
      expect(['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy']).toContain(KEYBOARD_MAP[code]);
    }
  });

  it('la entrada y el motor funcionan sin DOM: el entorno de tests no tiene window ni document', async () => {
    expect(typeof (globalThis as { window?: unknown }).window).toBe('undefined');
    expect(typeof (globalThis as { document?: unknown }).document).toBe('undefined');
    const mod = await import('./input');
    expect(mod.inputFromKeyCodes(['KeyW'])).toEqual(mk({ up: true }));
    // El motor tampoco necesita el DOM para avanzar un tick.
    const engine = await import('./match');
    const s = engine.step(
      engine.createMatch({ p1: FIXTURE, p2: FIXTURE }),
      NEUTRAL_INPUT,
      NEUTRAL_INPUT,
    );
    expect(s.tick).toBe(1);
  });
});
