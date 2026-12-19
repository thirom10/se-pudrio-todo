/**
 * La embestida de Thiago (especial ↓ → + puño) con las fichas reales, por la API pública.
 * Mide cuánto viaja el rival desde el tick en que conecta hasta que queda quieto en el piso.
 */
import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { createMatch, step } from './match';
import { mkInput } from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { EngineEvent, InputFrame, MatchState } from './types';

const defs = () => ({
  p1: fichaAFighter(obtenerPersonaje('thiago')!),
  p2: fichaAFighter(obtenerPersonaje('juan')!),
});

/** Corre el match; devuelve el x del rival en el golpe y cuando dejó de moverse. */
const medir = (in1: (t: number) => InputFrame, ticks = 300) => {
  let s: MatchState = createMatch(defs());
  let golpe: EngineEvent | undefined;
  let xGolpe = 0;
  let quieto = 0;
  let estadoTrasGolpe: string | undefined;
  for (let t = 0; t < ticks; t++) {
    const antes = s.p2.x;
    s = step(s, in1(t), NEUTRAL_INPUT);
    const hit = s.events.find((e) => e.type === 'hit' && e.player === 1);
    if (!golpe && hit) {
      golpe = hit;
      xGolpe = antes;
      estadoTrasGolpe = s.p2.state;
    }
    if (golpe && s.p2.state === 'knockdown') quieto = s.p2.x;
    if (golpe && s.p2.state !== 'knockdown' && s.p2.state !== 'hit') break;
  }
  return { golpe, estadoTrasGolpe, viaje: Math.abs(quieto - xGolpe) };
};

/** Camina hacia el rival y tira el especial: ↓, ↘, → + puño. */
const embestida = (t: number): InputFrame => {
  if (t < 40) return mkInput({ right: true });
  if (t === 40) return mkInput({ down: true });
  if (t === 41) return mkInput({ down: true, right: true });
  if (t === 42) return mkInput({ right: true, punchLight: true });
  return NEUTRAL_INPUT;
};

/** Patada baja de Thiago (crouch_kick, también tira): otro knockdown que no es la embestida. */
const barridaBaja = (t: number): InputFrame => {
  if (t < 40) return mkInput({ right: true });
  if (t === 40) return mkInput({ down: true, kickLight: true });
  return t < 60 ? mkInput({ down: true }) : NEUTRAL_INPUT;
};

describe('embestida de Thiago: lo tira, pero no lo manda a la otra punta', () => {
  it('conecta, lo tira y el rival viaja ≤ la mitad de lo que viajaba antes', () => {
    const r = medir(embestida);
    expect(r.golpe).toBeDefined();
    expect(r.estadoTrasGolpe).toBe('knockdown');
    // Medido antes del arreglo (sin fricción en knockdown, pushback 1.4): 2.384 m.
    // Tope pedido: viaje ≤ 0.5 × 2.384 = 1.192 m.
    expect(r.viaje).toBeGreaterThan(0.3);
    expect(r.viaje).toBeLessThanOrEqual(0.5 * 2.384);
  });

  // Antes del arreglo la patada baja (pushback 0.6) deslizaba 2.904 m: ahora menos, pero se aleja.
  it('otro knockdown (crouch_kick) sigue tirando y alejando al rival, poco', () => {
    const r = medir(barridaBaja);
    expect(r.golpe).toBeDefined();
    expect(r.estadoTrasGolpe).toBe('knockdown');
    expect(r.viaje).toBeGreaterThan(0.2);
    expect(r.viaje).toBeLessThan(1.5);
  });
});
