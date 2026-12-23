import { describe, expect, it } from 'vitest';
import { formaDe } from '../scenes/objetos';
import { ESTADO_INICIAL, siguiente } from '../ui/flujo';
import { fondoDe, frenteDe } from './decorados';
import { ATLAS as ATLAS_ESCUELA } from './escuela/atlas';
import { ATLAS as ATLAS_PLAZA } from './plaza-monte-grande/atlas';
import { escenarioDeUrl, escenarios, obtenerEscenario } from './registro';

describe('decorado de cada escenario', () => {
  it.each(escenarios.map((e) => e.id))('«%s» tiene fondo, frente y luz propia', (id) => {
    expect(fondoDe(id)).toBeTypeOf('function');
    expect(frenteDe(id)).toBeTypeOf('function');
    expect(obtenerEscenario(id)!.limites).toEqual({ xMin: -5, xMax: 5 });
  });
  it('si falta un archivo dice cuál', () => {
    expect(() => fondoDe('baldio')).toThrowError(/baldio.*Fondo\.tsx/);
    expect(() => frenteDe('baldio')).toThrowError(/baldio.*Frente\.tsx/);
  });
  it.each([
    ['escuela', 'La Técnica Nº1'],
    ['plaza-monte-grande', 'Plaza de Monte Grande'],
  ])('«%s» está, y sus objetos tirables tienen forma propia', (id, nombre) => {
    const ficha = obtenerEscenario(id)!;
    expect(ficha.nombre).toBe(nombre);
    for (const p of ficha.props ?? []) expect(formaDe(p.nombre).tipo).toBe(p.nombre);
  });
  it.each([
    ['escuela', ATLAS_ESCUELA],
    ['plaza', ATLAS_PLAZA],
  ])('los dibujos de la %s entran en la textura sin pisarse', (_, atlas) => {
    const l = Object.values(atlas.acomodar());
    l.forEach((a, i) => {
      expect(a.x + a.w).toBeLessThanOrEqual(atlas.lado);
      expect(a.y + a.h).toBeLessThanOrEqual(atlas.lado);
      for (const b of l.slice(i + 1))
        expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(
          true,
        );
    });
  });
});

describe('escenario elegido', () => {
  it('arranca en la oficina y se elige en el menú o en la selección', () => {
    expect(ESTADO_INICIAL.escenario).toBe('oficina');
    const enMenu = siguiente(ESTADO_INICIAL, { tipo: 'escenario', id: 'escuela' });
    expect(enMenu).toEqual({ ...ESTADO_INICIAL, escenario: 'escuela' });
    const seleccion = siguiente(ESTADO_INICIAL, { tipo: 'jugar' });
    expect(siguiente(seleccion, { tipo: 'escenario', id: 'escuela' }).escenario).toBe('escuela');
    expect(siguiente(ESTADO_INICIAL, { tipo: 'escenario', id: 'oficina' })).toBe(ESTADO_INICIAL);
  });
  it('no cambia en medio de la pelea y se conserva en la revancha y al volver', () => {
    let e = siguiente(ESTADO_INICIAL, { tipo: 'escenario', id: 'escuela' });
    e = siguiente(e, { tipo: 'jugar' });
    e = siguiente(e, { tipo: 'elegir', p1: 'thiago', p2: 'juan' });
    e = siguiente(e, { tipo: 'introTerminada' });
    expect(siguiente(e, { tipo: 'escenario', id: 'oficina' })).toBe(e);
    e = siguiente(siguiente(e, { tipo: 'finPartida', ganador: 1 }), { tipo: 'victoriaTerminada' });
    expect(siguiente(e, { tipo: 'revancha' }).escenario).toBe('escuela');
    expect(siguiente(e, { tipo: 'elegirPersonaje' }).escenario).toBe('escuela');
    expect(siguiente(e, { tipo: 'volver' })).toEqual({ ...ESTADO_INICIAL, escenario: 'escuela' });
  });
  it('se puede pedir en la dirección, sólo si existe', () => {
    expect(escenarioDeUrl('?escenario=escuela')).toBe('escuela');
    expect(escenarioDeUrl('?escenario=baldio')).toBeNull();
    expect(escenarioDeUrl('')).toBeNull();
  });
});
