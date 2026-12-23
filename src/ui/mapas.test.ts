/** Selector de mapa: la lista, el paso por el flujo y el recorrido de la vista. */
import { describe, expect, it } from 'vitest';
import {
  avanceEn,
  corredorEn,
  encuadreMapa,
  poseCorrer,
  VENTAJA,
  VUELTA,
} from '../scenes/recorridoMapa';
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
  const pasos = Array.from({ length: 400 }, (_, i) => (i / 400) * VUELTA * 2);
  it('los que corren y la cámara no salen del centro libre de los escenarios', () => {
    for (const d of pasos) {
      const c = corredorEn(d);
      expect(Math.abs(c.x)).toBeLessThan(5);
      expect(Math.abs(c.z)).toBeLessThan(2.5);
    }
    for (let t = 0; t < 60; t += 0.25) {
      const [x, y, z] = encuadreMapa(t, 3).pos;
      expect(Math.abs(x)).toBeLessThan(6);
      expect(Math.abs(z)).toBeLessThan(3);
      expect(y).toBeLessThan(3.6);
    }
  });
  it('corren parejo y giran sin saltos, también al completar la vuelta', () => {
    for (let i = 1; i < pasos.length; i++) {
      const [a, b] = [corredorEn(pasos[i - 1]!), corredorEn(pasos[i]!)];
      const avance = pasos[i]! - pasos[i - 1]!;
      expect(Math.hypot(b.x - a.x, b.z - a.z) / avance).toBeCloseTo(1, 1);
      expect(Math.abs(b.giro - a.giro)).toBeLessThan(0.3);
    }
  });
  it('en una vuelta la cámara mira para los cuatro lados', () => {
    const lados = new Set<string>();
    for (let t = 0; t < 30; t += 0.5) {
      const { pos, mira } = encuadreMapa(t, 3);
      const [dx, dz] = [mira[0] - pos[0], mira[2] - pos[2]];
      lados.add(
        Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'der' : 'izq') : dz > 0 ? 'atras' : 'fondo',
      );
    }
    expect([...lados].sort()).toEqual(['atras', 'der', 'fondo', 'izq']);
  });
  it('arranca en la esquina del fondo a la izquierda y corre hacia la derecha', () => {
    const c = corredorEn(avanceEn(0) + VENTAJA / 2);
    expect(c.x).toBeLessThan(0);
    expect(c.z).toBeLessThan(0);
    expect(corredorEn(avanceEn(3)).x).toBeGreaterThan(corredorEn(avanceEn(0)).x);
  });
  it('las piernas van cruzadas y despega en cada paso', () => {
    const p = poseCorrer(2.3 / 4, false);
    expect(p.lH![0]).toBeLessThan(-1);
    expect(p.rH![0]).toBeGreaterThan(0.4);
    expect(p.alto).toBeGreaterThan(0.1);
    expect(poseCorrer(0, false).alto).toBeCloseTo(0);
  });
});
