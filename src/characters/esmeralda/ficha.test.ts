import { describe, expect, it } from 'vitest';
import { validarFicha } from '../ficha';
import { obtenerPersonaje, personajes, personajesJugables } from '../registro';

describe('fichas del prototipo', () => {
  it.each(['thiago', 'juan', 'esmeralda'])('la ficha de %s valida', (id) => {
    const f = obtenerPersonaje(id);
    expect(f).toBeDefined();
    expect(validarFicha(f!, { carpeta: id })).toEqual([]);
  });

  it('Esmeralda existe pero no se puede elegir', () => {
    expect(personajes.map((f) => f.id)).toContain('esmeralda');
    expect(personajesJugables.map((f) => f.id)).not.toContain('esmeralda');
    expect(obtenerPersonaje('esmeralda')!.jugable).toBe(false);
  });

  it('el final de Juan trae a Esmeralda', () => {
    expect(obtenerPersonaje('juan')!.final.personajes).toEqual(['esmeralda']);
  });

  it.each(['thiago', 'juan'])('los fuertes de %s tardan, pegan, empujan y recuperan más', (id) => {
    const a = obtenerPersonaje(id)!.ataques;
    for (const [fuerte, liviano] of [
      ['punch_heavy', 'punch_light'],
      ['kick_heavy', 'kick_light'],
    ] as const) {
      expect(a[fuerte].frames.startup).toBeGreaterThan(a[liviano].frames.startup);
      expect(a[fuerte].damage).toBeGreaterThan(a[liviano].damage);
      expect(a[fuerte].pushback).toBeGreaterThan(a[liviano].pushback);
      expect(a[fuerte].frames.recovery).toBeGreaterThan(a[liviano].frames.recovery);
    }
  });
});
