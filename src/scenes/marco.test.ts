/** Pelea 3D: la cámara de costado puesta en el mundo, mirando siempre a los dos. */
import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import { personajesJugables } from '../characters/registro';
import { createMatch, step } from '../engine/match';
import { NEUTRAL_INPUT } from '../engine/types';
import type { MatchState } from '../engine/types';
import { obtenerEscenario } from '../stages/registro';
import { opcionesDePartida } from '../ui/practica';
import { encuadrePelea, encuadrePelea3d, entraEnCuadro } from './encuadres';
import { alMundo, DE_FRENTE, marcoDe, rumboDe, vueltaCorta } from './marco';

const [a, b] = personajesJugables.map(fichaAFighter);
const pelea = (estilo: 'clasica' | '3d') =>
  createMatch({ p1: a!, p2: b! }, opcionesDePartida(obtenerEscenario('oficina')!, false, estilo));

/** J1 rodea a J2 un rato. */
function rodear(ticks: number): MatchState {
  let m = pelea('3d');
  for (let t = 0; t < ticks; t++) m = step(m, { ...NEUTRAL_INPUT, sideIn: true }, NEUTRAL_INPUT);
  return m;
}

describe('marco de la pelea 3D', () => {
  it('en la clásica no cambia nada', () => {
    expect(marcoDe(pelea('clasica'))).toBe(DE_FRENTE);
    expect(alMundo(DE_FRENTE, 2, -1)).toEqual({ x: 2, z: -1 });
    expect(rumboDe(pelea('clasica').p1)).toBeUndefined();
  });

  it('de frente, la 3D arranca mirando igual que la clásica', () => {
    const m = pelea('3d');
    expect(marcoDe(m)).toMatchObject({ eje: { x: 1, z: 0 }, corrida: 0 });
    expect(rumboDe(m.p1)).toBeCloseTo(Math.PI / 2);
    expect(rumboDe(m.p2)).toBeCloseTo(-Math.PI / 2);
    expect(encuadrePelea3d(m).pos[2]).toBeCloseTo(encuadrePelea(pelea('clasica')).pos[2]);
  });

  it('después de rodear, cada uno está sobre la línea que dice el marco y mira al otro', () => {
    const m = rodear(150);
    const marco = marcoDe(m);
    expect(Math.abs(marco.giro)).toBeGreaterThan(0.5);
    for (const f of [m.p1, m.p2]) {
      const x = f.x * marco.eje.x + f.depth!.z * marco.eje.z;
      const p = alMundo(marco, x);
      expect(p.x).toBeCloseTo(f.x, 1);
      expect(p.z).toBeCloseTo(f.depth!.z, 1);
    }
    const e = encuadrePelea3d(m);
    expect(e.mira[0]).toBeCloseTo(0);
    for (const y of [0, 1.9]) expect(entraEnCuadro(e, y)).toBe(true);
    const rumbo = rumboDe(m.p1)!;
    const hacia = Math.atan2(m.p2.x - m.p1.x, m.p2.depth!.z - m.p1.depth!.z);
    expect(Math.abs(vueltaCorta(rumbo, hacia))).toBeLessThan(0.1);
  });

  it('gira por el camino más corto', () => {
    expect(vueltaCorta(3, -3)).toBeCloseTo(Math.PI * 2 - 6);
    expect(vueltaCorta(0.2, 0.5)).toBeCloseTo(0.3);
  });
});
