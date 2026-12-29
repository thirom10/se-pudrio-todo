import { afterEach, describe, expect, it, vi } from 'vitest';
import { miKart, useCarreras } from './estado';
import { crearGrabador, fantasmaDe, guardarFantasma, leerFantasma, lugarDe } from './fantasma';
import type { Fantasma } from './fantasma';
import { avanzarCarrera } from './motor/carrera';
import { manejar } from './motor/cpu';

afterEach(() => {
  useCarreras.getState().volver();
  useCarreras.setState({ modo: 'carrera' });
  vi.unstubAllGlobals();
});

describe('el fantasma', () => {
  it('graba cada vuelta y después pasa por donde pasó el kart', () => {
    useCarreras.setState({ modo: 'contrarreloj' });
    useCarreras.getState().largar(3);
    const c = useCarreras.getState().carrera!;
    const yo = miKart(c)!;
    expect(c.karts).toHaveLength(1);
    const g = crearGrabador();
    const vueltas: Fantasma[] = [];
    /** Por dónde anduvo de verdad, por tick. */
    const paso = new Map<number, [number, number]>();
    const arranques: number[] = [];
    while (yo.llegada === null && c.tick < 60 * 200) {
      avanzarCarrera(c, { [yo.n]: manejar(c, yo) });
      if (c.fase !== 'carrera') continue;
      if (arranques.at(-1) !== yo.desdeVuelta) arranques.push(yo.desdeVuelta);
      paso.set(c.tick, [yo.x, yo.z]);
      const hecha = g.anotar(yo, c.tick);
      if (hecha) vueltas.push(hecha);
    }
    expect(vueltas).toHaveLength(3);
    expect(Math.min(...vueltas.map((v) => v.ticks))).toBe(yo.mejorVuelta);
    const [, segunda] = vueltas;
    for (let t = 0; t < segunda!.ticks - 5; t += 13) {
      const p = lugarDe(segunda!, t)!;
      const [x, z] = paso.get(arranques[1]! + t)!;
      expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.2);
    }
    expect(lugarDe(segunda!, segunda!.ticks)).toBeNull();
    expect(JSON.stringify(segunda).length).toBeLessThan(40_000);
  });

  it('se guarda por pista, y lo roto se ignora', () => {
    const cosas = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => cosas.get(k) ?? null,
      setItem: (k: string, v: string) => void cosas.set(k, v),
    });
    const f = { corredor: 'juan', ticks: 10, puntos: [0, 0, 0, 0, 0, 1, 0, 1, 0, 0] };
    guardarFantasma('barrio', f);
    expect(fantasmaDe('barrio')).toEqual(f);
    expect(fantasmaDe('escritorio')).toBeNull();
    for (const malo of [
      '{{',
      'null',
      JSON.stringify({ ...f, corredor: 'nadie' }),
      JSON.stringify({ ...f, puntos: [1, 2, 3] }),
      JSON.stringify({ ...f, puntos: [...f.puntos.slice(1), 'x'] }),
      JSON.stringify({ ...f, ticks: -1 }),
    ])
      expect(leerFantasma(malo)).toBeNull();
  });
});
