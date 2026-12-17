import { describe, expect, it } from 'vitest';
import type { AttackData, AttackSlot } from '../engine/types';
import { personajes, personajesJugables, obtenerPersonaje, construirRegistro } from './registro';
import type { Ficha } from './ficha';
import { ataque } from './ficha';

function fichaRelleno(id: string, campos: Partial<Ficha> = {}): Ficha {
  const pesado = ataque({
    startup: 9,
    active: 4,
    recovery: 15,
    damage: 8,
    pushback: 1.2,
    hitstun: 18,
    blockstun: 12,
    heavy: true,
    hitbox: { x: 0.35, y: 1.2, w: 0.9, h: 0.35 },
  });
  // Livianos: más rápidos, pegan menos, empujan menos y castigan menos (docs/PLAN.md).
  const liviano = ataque({
    startup: 5,
    active: 4,
    recovery: 10,
    damage: 4,
    pushback: 0.3,
    hitstun: 12,
    blockstun: 7,
    hitbox: { x: 0.35, y: 1.2, w: 0.8, h: 0.35 },
  });
  const ataques: Record<AttackSlot, AttackData> = {
    punch_light: liviano,
    punch_heavy: pesado,
    kick_light: liviano,
    kick_heavy: pesado,
    crouch_punch: pesado,
    crouch_kick: pesado,
    grab: pesado,
    special: pesado,
  };
  return {
    id,
    nombre: id,
    rol: 'Relleno',
    stats: { velocidad: 5, fuerza: 5, aguante: 5 },
    ataques,
    especial: { nombre: 'Especial', descripcion: 'prueba', ranura: 'special' },
    xray: { nombre: 'X-ray', descripcion: 'prueba', animaciones: ['xray_grab'], daño: 40 },
    frases: { intro: ['a'], victoria: ['b'], derrota: ['c'], golpe: ['d'] },
    final: { texto: 'final de prueba' },
    colores: { primario: '#112233', secundario: '#445566', piel: '#778899' },
    jugable: true,
    ...campos,
  };
}

describe('construirRegistro', () => {
  it('ordena los personajes por id', () => {
    const r = construirRegistro({
      './juan/ficha.ts': { default: fichaRelleno('juan') },
      './thiago/ficha.ts': { default: fichaRelleno('thiago') },
      './darian/ficha.ts': { default: fichaRelleno('darian') },
    });
    expect(r.personajes.map((f) => f.id)).toEqual(['darian', 'juan', 'thiago']);
  });

  it('filtra los no jugables en personajesJugables', () => {
    const r = construirRegistro({
      './juan/ficha.ts': { default: fichaRelleno('juan') },
      './esmeralda/ficha.ts': { default: fichaRelleno('esmeralda', { jugable: false }) },
    });
    expect(r.personajes.map((f) => f.id)).toEqual(['esmeralda', 'juan']);
    expect(r.personajesJugables.map((f) => f.id)).toEqual(['juan']);
  });

  it('busca por id y devuelve undefined si no está', () => {
    const r = construirRegistro({ './juan/ficha.ts': { default: fichaRelleno('juan') } });
    expect(r.obtenerPersonaje('juan')?.id).toBe('juan');
    expect(r.obtenerPersonaje('darian')).toBeUndefined();
  });

  it('avisa con el nombre de la carpeta si hay dos fichas con el mismo id', () => {
    expect(() =>
      construirRegistro({
        './juan/ficha.ts': { default: fichaRelleno('juan') },
        './juan2/ficha.ts': { default: fichaRelleno('juan') },
      }),
    ).toThrowError(/juan2/);
  });

  it('avisa qué carpeta está rota cuando una ficha es inválida', () => {
    let error = '';
    try {
      construirRegistro({
        './darian/ficha.ts': { default: fichaRelleno('otro', { id: 'Darian' }) },
      });
    } catch (e) {
      error = (e as Error).message;
    }
    expect(error).toContain('darian');
    expect(error).toContain('id');
  });

  it('rechaza un módulo sin export por defecto', () => {
    expect(() => construirRegistro({ './darian/ficha.ts': {} })).toThrowError(/darian/);
  });

  it('no deja un registro a medio armar si una carpeta está mal', () => {
    expect(() =>
      construirRegistro({
        './juan/ficha.ts': { default: fichaRelleno('juan') },
        './malo/ficha.ts': { default: null },
      }),
    ).toThrowError(/malo/);
  });

  it('funciona con rutas largas de import.meta.glob', () => {
    const r = construirRegistro({
      '../src/characters/juan/ficha.ts': { default: fichaRelleno('juan') },
    });
    expect(r.personajes.map((f) => f.id)).toEqual(['juan']);
  });
});

describe('registro real (import.meta.glob)', () => {
  it('encuentra a Thiago y a Juan sin tocar el motor', () => {
    expect(personajes.map((f) => f.id)).toContain('thiago');
    expect(personajes.map((f) => f.id)).toContain('juan');
  });

  it('todas las fichas del repo validan', () => {
    for (const f of personajes) {
      expect(f.id).toBeTruthy();
    }
    expect(personajes.length).toBeGreaterThanOrEqual(2);
    // construirRegistro ya tira si algo no valida; acá se comprueba que no tira.
    expect(personajes.every((f) => f.rol.length > 0)).toBe(true);
  });

  it('los roles coinciden con docs/PLAN.md (issue #16)', () => {
    expect(obtenerPersonaje('thiago')?.rol).toBe('Líder de programación full stack');
    expect(obtenerPersonaje('juan')?.rol).toBe('Backend y deploy, trabaja con Thiago');
    const textos = ['thiago', 'juan']
      .map((id) => JSON.stringify(obtenerPersonaje(id)))
      .join(' ')
      .toLowerCase();
    expect(textos).not.toMatch(/front ?-?end/);
  });

  it('los dos son jugables y se obtienen por id', () => {
    expect(personajesJugables.map((f) => f.id)).toEqual(expect.arrayContaining(['thiago', 'juan']));
    expect(obtenerPersonaje('thiago')?.nombre).toBe('Thiago');
    expect(obtenerPersonaje('juan')?.stats.velocidad).toBeGreaterThan(
      obtenerPersonaje('thiago')!.stats.velocidad,
    );
    expect(obtenerPersonaje('darian')).toBeUndefined();
  });

  it('Thiago pega más fuerte y Juan corre más', () => {
    const thiago = obtenerPersonaje('thiago')!;
    const juan = obtenerPersonaje('juan')!;
    expect(thiago.stats.fuerza).toBeGreaterThan(juan.stats.fuerza);
    expect(thiago.ataques.punch_heavy.damage).toBeGreaterThan(thiago.ataques.punch_light.damage);
    expect(juan.ataques.punch_heavy.frames.startup).toBeGreaterThan(
      juan.ataques.punch_light.frames.startup,
    );
  });
});
