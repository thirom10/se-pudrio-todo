import { afterEach, describe, expect, it, vi } from 'vitest';
import { personajes } from '../characters/registro';
import { armarGrilla, enUltima, miKart, useCarreras } from './estado';
import { anotarMarca, leerMarcas, marcaDe, mejorar } from './marcas';
import { TICKS_LARGADA } from './motor/constantes';
import type { Suceso } from './motor/tipos';
import { avisoDe, cartelDe } from './ui/avisos';

const e = useCarreras.getState;
afterEach(() => {
  e().volver();
  vi.unstubAllGlobals();
});

describe('la grilla', () => {
  it('corren todos una vez, y la persona sale del medio', () => {
    const g = armarGrilla('juan', 4);
    expect(g.map((c) => c.id).sort()).toEqual(personajes.map((p) => p.id).sort());
    expect(g.filter((c) => c.humano).map((c) => c.id)).toEqual(['juan']);
    expect(g.findIndex((c) => c.humano)).toBe(4);
  });
  it('los rivales cambian de lugar de una carrera a otra', () => {
    const orden = (s: number) =>
      armarGrilla('juan', s)
        .map((c) => c.id)
        .join();
    expect(new Set([1, 2, 3, 4, 5].map(orden)).size).toBeGreaterThan(1);
  });
});

describe('las pantallas', () => {
  it('garage, carrera, pausa, resultados y otra vez', () => {
    e().elegir({ corredor: 'mateo', pista: 'escritorio', dificultad: 'dificil' });
    e().largar(1);
    expect(e()).toMatchObject({ pantalla: 'carrera', pausado: false });
    expect(e().carrera).toMatchObject({ dificultad: 'dificil', pista: { id: 'escritorio' } });
    expect(miKart(e().carrera)?.id).toBe('mateo');
    // Corriendo no se cambia nada.
    e().elegir({ corredor: 'juan' });
    expect(e().corredor).toBe('mateo');
    e().alternarPausa();
    expect(e().pausado).toBe(true);
    e().terminar();
    expect(e()).toMatchObject({ pantalla: 'resultados', pausado: false });
    e().alternarPausa();
    expect(e().pausado).toBe(false);
    const { numero, carrera } = e();
    e().largar(2);
    expect(e().numero).toBe(numero + 1);
    // La misma pista: el decorado no se vuelve a armar.
    expect(e().carrera).not.toBe(carrera);
    expect(e().carrera!.pista).toBe(carrera!.pista);
    e().volver();
    expect(e()).toMatchObject({ pantalla: 'garage', carrera: null });
  });
  it('los sucesos se numeran y se quedan los últimos', () => {
    e().largar(1);
    const verde: Suceso = { tipo: 'verde' };
    e().publicar(0.5, [verde, verde]);
    const [a, b] = e().sucesos;
    expect(b!.id).toBe(a!.id + 1);
    for (let i = 0; i < 100; i++) e().publicar(0, [verde]);
    expect(e().sucesos.length).toBeLessThan(100);
  });
  it('la última vuelta apura la música', () => {
    e().largar(1);
    const c = e().carrera!;
    expect(enUltima(c)).toBe(false);
    miKart(c)!.record = c.pista.largo * 2 + 5;
    expect(enUltima(c)).toBe(true);
    miKart(c)!.llegada = 5000;
    expect(enUltima(c)).toBe(false);
  });
});

describe('los carteles', () => {
  const enCarrera = (tick: number) => {
    e().largar(1);
    const c = e().carrera!;
    c.tick = tick;
    return { c, yo: miKart(c)! };
  };
  it.each([
    [10, null],
    [TICKS_LARGADA - 180, '3'],
    [TICKS_LARGADA - 61, '2'],
    [TICKS_LARGADA - 1, '1'],
    [TICKS_LARGADA, '¡Largaron!'],
    [TICKS_LARGADA + 300, null],
  ])('en el tick %i: %s', (tick, dice) => {
    const { c, yo } = enCarrera(tick);
    expect(cartelDe(c, yo)).toBe(dice);
  });
  it('avisa contramano y con qué te dieron', () => {
    const { c, yo } = enCarrera(900);
    yo.contramano = 80;
    expect(cartelDe(c, yo)).toBe('¡Contramano!');
    const otro = c.karts.find((k) => k !== yo)!;
    const de = personajes.find((p) => p.id === otro.id)!.nombre;
    expect(avisoDe({ tipo: 'golpe', kart: yo.n, autor: otro.n, con: 'barril' }, c, yo)).toBe(
      `${de} te dio con un barril`,
    );
    expect(avisoDe({ tipo: 'golpe', kart: yo.n, autor: yo.n, con: 'barril' }, c, yo)).toMatch(
      /solo/,
    );
    expect(avisoDe({ tipo: 'golpe', kart: otro.n, autor: yo.n, con: 'bug' }, c, yo)).toContain(de);
    expect(avisoDe({ tipo: 'vuelta', kart: yo.n, vuelta: 2, ticks: 1, mejor: true }, c, yo)).toBe(
      '¡Última vuelta!',
    );
  });
});

describe('los récords', () => {
  it('se queda con lo mejor de cada cosa', () => {
    expect(mejorar({}, { carrera: 100, vuelta: 30 })).toMatchObject({
      carrera: true,
      vuelta: true,
    });
    const r = mejorar({ carrera: 100, vuelta: 30 }, { carrera: 90, vuelta: 31 });
    expect(r).toEqual({ marca: { carrera: 90, vuelta: 30 }, carrera: true, vuelta: false });
    expect(mejorar({ carrera: 100 }, { carrera: 100 }).carrera).toBe(false);
  });
  it('lo guardado roto se ignora', () => {
    expect(leerMarcas('{{{')).toEqual({});
    expect(leerMarcas(null)).toEqual({});
    expect(leerMarcas('{"barrio":{"carrera":-3,"vuelta":"x"},"b":null}')).toEqual({
      barrio: {},
      b: {},
    });
  });
  it('se guardan en el navegador, y sin permiso no se rompe', () => {
    const cosas = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => cosas.get(k) ?? null,
      setItem: (k: string, v: string) => void cosas.set(k, v),
    });
    expect(anotarMarca('barrio', { carrera: 500 })).toEqual({ carrera: true, vuelta: false });
    expect(marcaDe('barrio')).toEqual({ carrera: 500 });
    expect(marcaDe('escritorio')).toEqual({});
    vi.stubGlobal('localStorage', undefined);
    expect(anotarMarca('barrio', { carrera: 5 }).carrera).toBe(true);
    expect(marcaDe('barrio')).toEqual({});
  });
});
