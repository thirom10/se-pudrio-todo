/** Lo que se suma a los mini juegos: los bollos de los de afuera, las cosas para agarrar y empujar. */
import { describe, expect, it } from 'vitest';
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import { bug } from '../juegos/bug/motor';
import type { Bug } from '../juegos/bug/motor';
import { futbol } from '../juegos/futbol/motor';
import { jefe } from '../juegos/jefe/motor';
import type { Jefe } from '../juegos/jefe/motor';
import { piso } from '../juegos/piso/motor';
import { sumo } from '../juegos/sumo/motor';
import type { Sumo } from '../juegos/sumo/motor';
import { BOLLO } from './bollos';
import { COSA } from './cosas';
import type { TipoDeCosa } from './cosas';
import { CUENTA } from './tipos';
import type { Mini, Partida } from './tipos';

const A: Entrada = { ...QUIETO, a: true, tocoA: true };
const B: Entrada = { ...QUIETO, b: true, tocoB: true };
function empezar<P extends Partida>(m: Mini<P>, n: number): P {
  const p = m.crear(n, 7);
  while (p.tick <= CUENTA) m.avanzar(p, []);
  return p;
}
const pasar = <P extends Partida>(m: Mini<P>, p: P, ticks: number, e: Entrada[] = []) => {
  for (let k = 0; k < ticks; k++) m.avanzar(p, k ? [] : e);
};

describe('los que quedaron afuera', () => {
  it('apuntan y le tiran un bollo al que sigue, que se corre', () => {
    const p = empezar(sumo, 3);
    p.gente[2]!.afuera = p.tick - 200;
    Object.assign(p.gente[0]!, { x: 0, z: 0, vx: 0, vz: 0 });
    Object.assign(p.gente[1]!, { x: -2, z: 1.5 });
    expect(sumo.celular!(p, 2)).toMatchObject({ mando: { a: 'Tirar bollo' } });
    expect(sumo.celular!(p, 0).mando).toBeUndefined();
    pasar(sumo, p, 45);
    Object.assign(p.tribuna!.miras[2]!, { x: p.gente[0]!.x, z: p.gente[0]!.z, espera: 0 });
    const antes = { x: p.gente[0]!.x, z: p.gente[0]!.z };
    pasar(sumo, p, BOLLO.vuela + 20, [QUIETO, QUIETO, A]);
    expect(Math.hypot(p.gente[0]!.x - antes.x, p.gente[0]!.z - antes.z)).toBeGreaterThan(0.3);
    expect(p.gente[0]!.afuera).toBeNull();
  });
  it('los que siguen no pueden tirar', () => {
    const p = empezar(bug, 3);
    pasar(bug, p, 10, [A, A, A]);
    expect(p.tribuna!.vuelan).toHaveLength(0);
  });
});

describe('las cosas para agarrar', () => {
  const con = (tipo: TipoDeCosa) => {
    const p: Sumo = empezar(sumo, 3);
    Object.assign(p.gente[0]!, { x: 0, z: 0 });
    Object.assign(p.gente[1]!, { x: 1.2, z: 0 });
    Object.assign(p.gente[2]!, { x: -2.4, z: -1.6 });
    p.cosas!.lista = [{ tipo, x: 0, z: 0, hace: COSA.cae }];
    sumo.avanzar(p, []);
    expect(p.cosas!.lista).toHaveLength(0);
    return p;
  };
  it('el café apura', () => {
    const p = con('cafe');
    const x = (i: number) => p.gente[i]!.x;
    const [a, c] = [x(0), x(2)];
    for (let k = 0; k < 20; k++)
      sumo.avanzar(p, [{ ...QUIETO, y: -1, x: 0 }, QUIETO, { ...QUIETO, y: 1 }]);
    expect(Math.abs(p.gente[0]!.z)).toBeGreaterThan(0.2);
    expect(p.cosas!.cafe[0]).toBeGreaterThan(0);
    expect([a, c]).toEqual([x(0), x(2)]);
  });
  it('el matafuegos despide al que está cerca y no al que lo agarró', () => {
    const p = con('matafuegos');
    pasar(sumo, p, 15);
    expect(p.gente[1]!.x).toBeGreaterThan(1.6);
    expect(Math.abs(p.gente[0]!.x)).toBeLessThan(0.3);
  });
  it('la cinta deja pegado al más cercano, y se suelta sola', () => {
    const p = con('cinta');
    const { z } = p.gente[1]!;
    for (let k = 0; k < 30; k++) sumo.avanzar(p, [QUIETO, { ...QUIETO, y: 1 }]);
    expect(p.gente[1]!.z).toBeCloseTo(z, 1);
    for (let k = 0; k < 90; k++) sumo.avanzar(p, [QUIETO, { ...QUIETO, y: 1 }]);
    expect(p.gente[1]!.z).toBeGreaterThan(z + 0.4);
  });
});

describe('empujar', () => {
  /** El 0 con el 1 adelante, a un paso. */
  const enfrentar = (p: { gente: { x: number; z: number; rumbo: number }[] }) => {
    const [a, b] = p.gente;
    Object.assign(a!, { x: 0, z: 1, rumbo: Math.PI / 2 });
    Object.assign(b!, { x: 0.9, z: 1 });
  };
  it('en el bug y con el piso cayéndose, corre al de adelante', () => {
    for (const m of [bug, piso] as unknown as Mini<Bug>[]) {
      const p = empezar(m, 3);
      enfrentar(p);
      pasar(m, p, 20, [B]);
      expect(p.gente[1]!.x).toBeGreaterThan(1.35);
      expect(p.gente[0]!.aire).toBeLessThan(1);
    }
  });
  it('con el jefe mirando, al que empujaron lo ven y al que empujó antes no', () => {
    const p: Jefe = empezar(jefe, 3);
    enfrentar(p);
    p.jefe = { mira: 'espaldas', lleva: 0, quedan: 200, amaga: false };
    pasar(jefe, p, 1, [B]);
    expect(p.gente[1]!.patina).toBeGreaterThan(0);
    p.jefe = { mira: 'mirando', lleva: 20, quedan: 60, amaga: false };
    pasar(jefe, p, 6);
    expect(p.gente[1]!.reto).toBeGreaterThan(0);
    expect(p.gente[0]!.reto).toBe(0);
  });
  it('en el fútbol, patear sin la pelota tira al rival, y no lo dejan tirado para siempre', () => {
    const p = empezar(futbol, 2);
    enfrentar(p);
    Object.assign(p.pelota, { x: -7, z: -3 });
    pasar(futbol, p, 1, [A]);
    expect(p.gente[1]!.tumbado).toBeGreaterThan(0);
    pasar(futbol, p, 60);
    expect(p.gente[1]!.tumbado).toBe(0);
    enfrentar(p);
    pasar(futbol, p, 1, [A]);
    expect(p.gente[1]!.tumbado).toBe(0);
  });
});

describe('la pelota en una esquina', () => {
  it('pateada para adentro sale para el centro, y pateada contra la pared no se queda', () => {
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const)
      for (const hacia of [-1, 1]) {
        const p = empezar(futbol, 2);
        Object.assign(p.pelota, { x: sx * 9, z: sz * 5, vx: 0, vz: 0 });
        Object.assign(p.gente[0]!, { x: sx * 8.2, z: sz * 4.4 });
        Object.assign(p.gente[1]!, { x: 0, z: 0 });
        const d = Math.SQRT1_2 * hacia;
        pasar(futbol, p, 35, [{ ...A, x: sx * d, y: sz * d }]);
        const lejos = Math.hypot(p.pelota.x, p.pelota.z);
        expect(lejos, `${sx} ${sz} ${hacia}`).toBeLessThan(8);
      }
  });
});
