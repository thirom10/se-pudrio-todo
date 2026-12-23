import { describe, expect, it } from 'vitest';
import type { Guion } from '../../characters/ficha';
import { personajesJugables } from '../../characters/registro';
import type { EngineEvent } from '../../engine/types';
import { evaluarGuion, RITMO_LENTO } from './evaluar';
import { RAYOS_TICKS, rayosDe, textoXray, tickGuionXray, tickVisual } from './xray';

const ev = (type: EngineEvent['type']): EngineEvent => ({ type, player: 1 }) as EngineEvent;

const guion: Guion = {
  duracion: 120,
  pasos: [
    { desde: 0, pose: 'stand' },
    {
      desde: 30,
      golpe: { peso: 8, hueso: 'craneo' },
      efectos: ['flash', 'camara_lenta', 'temblor'],
      duracion: 20,
    },
    { desde: 80, golpe: { peso: 22, hueso: 'costillas' } },
  ],
};

describe('S1/S7: carteles del X-ray', () => {
  it('xray_start → X-RAY, xray_denied → ¡ACERCATE!, xray_whiff → ¡ESQUIVÓ!, otros nada', () => {
    expect(textoXray(ev('xray_start'))).toBe('X-RAY');
    expect(textoXray(ev('xray_denied'))).toBe('¡ACERCATE!');
    expect(textoXray(ev('xray_whiff'))).toBe('¡ESQUIVÓ!');
    expect(textoXray(ev('xray_strike'))).toBeNull();
    expect(textoXray(ev('hit'))).toBeNull();
  });
});

describe('S3: tiempo del guion y cámara lenta', () => {
  it('el tick del guion es el tick de la cinemática del motor (golpes alineados con xray_strike)', () => {
    expect(tickGuionXray({ kind: 'xray', attacker: 1, tick: 37, length: 120 })).toBe(37);
  });

  it('el tick visual avanza al 40% durante camara_lenta y normal fuera', () => {
    expect(tickVisual(guion, 30)).toBe(30);
    expect(tickVisual(guion, 50)).toBeCloseTo(30 + 20 * RITMO_LENTO);
    expect(tickVisual(guion, 60)).toBeCloseTo(30 + 20 * RITMO_LENTO + 10);
  });
});

describe('S3: hueso que se pone rojo', () => {
  it('rayos X en el rival mientras dura el golpe, con el hueso golpeado', () => {
    expect(rayosDe(evaluarGuion(guion, 29), 'rival')).toBeNull();
    expect(rayosDe(evaluarGuion(guion, 31), 'rival')).toBe('craneo');
    expect(rayosDe(evaluarGuion(guion, 31), 'yo')).toBeNull();
    expect(rayosDe(evaluarGuion(guion, 30 + RAYOS_TICKS), 'rival')).toBeNull();
    expect(rayosDe(evaluarGuion(guion, 81), 'rival')).toBe('costillas');
  });
});

describe('el que hace el X-ray mira al rival, estén a la distancia que estén', () => {
  /** Para dónde miran los dos en cada tick, arrancando a `distancia` metros. */
  const miradas = (g: Guion, distancia: number, lado: 1 | -1): string[] =>
    Array.from({ length: g.duracion + 1 }, (_, t) => {
      const { actores } = evaluarGuion(
        g,
        t,
        { yo: { pose: 'stand' }, rival: { x: distancia, pose: 'stand', mira: -1 } },
        lado,
      );
      return `${actores.yo!.mira} ${actores.rival!.mira}`;
    });

  // De 0,8 (pegados) a 2,5: lo que arma `XrayActuado`.
  const distancias = Array.from({ length: 35 }, (_, i) => 0.8 + i * 0.05);

  it.each(personajesJugables.map((f) => [f.id, f.xray.guion!] as const))('%s', (_, g) => {
    const lejos = miradas(g, 1.6, 1);
    expect(lejos[0]).toBe('1 -1');
    const malas = distancias.filter((d) =>
      ([1, -1] as const).some((lado) => miradas(g, d, lado).join() !== lejos.join()),
    );
    expect(malas.map((d) => d.toFixed(2))).toEqual([]);
  });
});
