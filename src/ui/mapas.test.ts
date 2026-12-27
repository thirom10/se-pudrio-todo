/** Selector de mapa: la lista, el paso por el flujo y el recorrido de la vista. */
import { describe, expect, it } from 'vitest';
import { encuadreMapa, VUELTA } from '../scenes/recorridoMapa';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { escenarios } from '../stages/registro';
import { ESTADO_INICIAL, siguiente } from './flujo';
import type { EstadoFlujo, Modo } from './flujo';
import { armarMapas, moverMapa } from './mapas';

const inventados = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `mapa${i}` }) as FichaEscenario);

describe('lista de mapas', () => {
  it('la oficina primero, después los demás, y candados hasta completar cinco', () => {
    const filas = armarMapas(escenarios);
    expect(filas[0]?.id).toBe('oficina');
    expect(filas.filter(Boolean)).toHaveLength(escenarios.length);
    expect(filas.length).toBeGreaterThanOrEqual(5);
  });
  it('con muchos mapas entran todos y siempre quedan candados al final', () => {
    const filas = armarMapas(inventados(9));
    expect(filas.filter(Boolean)).toHaveLength(9);
    expect(filas.slice(-2)).toEqual([null, null]);
  });
  it('el cursor da la vuelta', () => {
    expect(moverMapa(5, 0, -1)).toBe(4);
    expect(moverMapa(5, 4, 1)).toBe(0);
  });
});

describe('flujo con mapa', () => {
  const enMapa = (modo: Modo): EstadoFlujo =>
    siguiente(
      { ...ESTADO_INICIAL, pantalla: 'seleccion', modo },
      { tipo: 'verMapas', p1: 'juan', p2: 'thiago' },
    );
  it('de los personajes al mapa y del mapa a la pelea, con el escenario elegido', () => {
    let e = enMapa('versus');
    expect(e).toMatchObject({ pantalla: 'mapa', p1: 'juan', p2: 'thiago' });
    e = siguiente(e, { tipo: 'escenario', id: 'escuela' });
    e = siguiente(e, { tipo: 'elegir', p1: 'juan', p2: 'thiago' });
    expect(e).toMatchObject({ pantalla: 'intro', escenario: 'escuela' });
  });
  it('la modalidad se elige en el menú o con el mapa, y se conserva', () => {
    const e = siguiente(ESTADO_INICIAL, { tipo: 'estilo', valor: '3d' });
    expect(siguiente({ ...e, pantalla: 'seleccion' }, { tipo: 'volver' }).estilo).toBe('3d');
    const enElMapa = siguiente(enMapa('dos'), { tipo: 'estilo', valor: '3d' });
    const peleando = siguiente(enElMapa, { tipo: 'elegir', p1: 'juan', p2: 'thiago' });
    expect(peleando).toMatchObject({ pantalla: 'intro', estilo: '3d' });
    // Con la pelea andando ya no se cambia.
    expect(siguiente(peleando, { tipo: 'estilo', valor: 'clasica' })).toBe(peleando);
    const fin = { ...peleando, pantalla: 'victoria', escenaTerminada: true } as const;
    expect(siguiente(fin, { tipo: 'revancha' }).estilo).toBe('3d');
    expect(siguiente(fin, { tipo: 'elegirPersonaje' }).estilo).toBe('3d');
  });
  it('en práctica va directo a la pelea', () => {
    const e = siguiente(enMapa('practica'), { tipo: 'elegir', p1: 'juan', p2: 'thiago' });
    expect(e.pantalla).toBe('pelea');
  });
  it('volver lleva a los personajes, con el mismo modo', () => {
    const e = siguiente(enMapa('dos'), { tipo: 'volver' });
    expect(e).toMatchObject({ pantalla: 'seleccion', modo: 'dos', p1: null, p2: null });
  });
  it('sin personajes no hay mapa', () => {
    expect(siguiente(ESTADO_INICIAL, { tipo: 'verMapas', p1: 'a', p2: 'b' })).toBe(ESTADO_INICIAL);
  });
});

describe('recorrido de la vista', () => {
  const tiempos = Array.from({ length: 240 }, (_, i) => (i / 240) * VUELTA);
  const rumbo = (t: number) => {
    const { pos, mira } = encuadreMapa(t, 3);
    return Math.atan2(mira[2] - pos[2], mira[0] - pos[0]);
  };
  it('la cámara no sale del centro libre de los escenarios', () => {
    for (const t of tiempos) {
      const [x, y, z] = encuadreMapa(t, 3).pos;
      expect(Math.abs(x)).toBeLessThan(6);
      expect(Math.abs(z)).toBeLessThan(3);
      expect(y).toBeGreaterThan(1);
      expect(y).toBeLessThan(3);
    }
  });
  it('gira siempre para el mismo lado, despacio, y completa los 360º', () => {
    let total = 0;
    for (let i = 1; i <= tiempos.length; i++) {
      const paso = rumbo((i / 240) * VUELTA) - rumbo(((i - 1) / 240) * VUELTA);
      const giro = Math.atan2(Math.sin(paso), Math.cos(paso));
      expect(giro).toBeGreaterThan(0);
      // Nunca más de 25 grados por segundo.
      expect(giro / (VUELTA / 240)).toBeLessThan((25 * Math.PI) / 180);
      total += giro;
    }
    expect(total).toBeCloseTo(Math.PI * 2);
  });
  it('arranca mirando para el fondo', () => {
    const { pos, mira } = encuadreMapa(0, 3);
    expect(mira[2]).toBeLessThan(pos[2]);
  });
});
