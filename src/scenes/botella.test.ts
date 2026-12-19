import { describe, expect, it } from 'vitest';
import { createMatch } from '../engine/match';
import type { EngineEvent, FighterSnapshot, MatchState } from '../engine/types';
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { textoDeEvento } from '../ui/practica';
import { listaDeMovimientos } from '../ui/movimientos';
import { encuadrePelea, entraEnCuadro } from './encuadres';
import { efectoDeBotella, formaDe, formaDeObjeto, opacidadMancha, ubicarObjeto } from './objetos';
import { poseDe } from './poses';

const thiago = obtenerPersonaje('thiago')!;
const juan = obtenerPersonaje('juan')!;
const match = (): MatchState => createMatch({ p1: fichaAFighter(thiago), p2: fichaAFighter(juan) });
const ev = (o: Partial<EngineEvent>): EngineEvent =>
  ({ index: 0, player: 1, tick: 0, round: 1, type: 'hit', ...o }) as EngineEvent;

describe('cámara con salto (S2)', () => {
  it('un salto de 1.6 m entra entero en cuadro (pies y cabeza)', () => {
    const m = match();
    for (const dist of [0.8, 2, 4]) {
      for (const y of [0, 0.8, 1.6]) {
        const p1: FighterSnapshot = { ...m.p1, x: -dist / 2, y, airborne: y > 0 };
        const e = encuadrePelea({ ...m, p1, p2: { ...m.p2, x: dist / 2 } });
        expect(entraEnCuadro(e, y), `pies ${dist}/${y}`).toBe(true);
        expect(entraEnCuadro(e, y + 1.95), `cabeza ${dist}/${y}`).toBe(true);
        expect(entraEnCuadro(e, 0), `piso ${dist}/${y}`).toBe(true);
      }
    }
  });
  it('sin salto el encuadre de siempre', () => {
    const e = encuadrePelea(match());
    expect(e.mira[1]).toBeCloseTo(1.2);
    expect(e.pos[1]).toBeCloseTo(1.65);
  });
});

describe('botella (S4, S5)', () => {
  it('kind botella tiene forma de botella, aunque el id no lo diga', () => {
    expect(formaDe('botella_3').tipo).toBe('botella');
    expect(formaDeObjeto({ id: 'p9', kind: 'botella' }).tipo).toBe('botella');
    expect(formaDeObjeto({ id: 'monitor' }).tipo).toBe('monitor');
  });
  it('volando gira', () => {
    const p = {
      id: 'p9',
      kind: 'botella',
      x: 0,
      y: 1,
      vx: 0.1,
      vy: 0,
      state: 'flying' as const,
      holder: 1 as const,
    };
    expect(ubicarObjeto(p, match(), 1).giro).not.toBe(0);
  });
  it('pose de tiro: brazo atrás y arriba, suelta por arriba, sigue el movimiento', () => {
    const s = (attackTick: number): FighterSnapshot => ({
      ...match().p1,
      state: 'attack',
      attackSlot: 'special',
      attackTick,
      specialId: 'botella',
    });
    const { startup, active } = thiago.ataques.special.frames;
    const atras = poseDe(s(1), thiago, 0);
    const suelta = poseDe(s(startup + 1), thiago, 0);
    const sigue = poseDe(s(startup + active + 6), thiago, 0);
    expect(atras.rS![0]).toBeLessThan(-2.4);
    expect(atras.torso![0]).toBeLessThan(0);
    expect(suelta.rS![0]).toBeGreaterThan(-1.8);
    expect(suelta.rE![0]).toBeGreaterThan(-0.5);
    expect(sigue.rS![0]).toBeGreaterThan(-0.8);
    // Sin specialId sigue la embestida.
    const emb = poseDe({ ...s(1), specialId: null }, thiago, 0);
    expect(emb.torso![0]).toBeGreaterThan(0.4);
  });
  it('vidrio: al dejar la mancha salpica en el piso; al pegar, a la altura del pecho', () => {
    const m: MatchState = {
      ...match(),
      hazards: [{ id: 'h1', kind: 'cerveza', x: 0.7, halfWidth: 0.4, ticksLeft: 180 }],
      props: [{ id: 'b1', kind: 'botella', x: 1, y: 1, vx: 0, vy: 0, state: 'gone', holder: 1 }],
    };
    expect(efectoDeBotella(ev({ type: 'hazard_spawn', prop: 'h1' }), m)).toMatchObject({
      x: 0.7,
      salpica: true,
    });
    const g = efectoDeBotella(ev({ type: 'prop_hit', prop: 'b1', target: 2 }), m);
    expect(g?.salpica).toBe(false);
    expect(g?.y).toBeGreaterThan(1);
    expect(efectoDeBotella(ev({ type: 'prop_hit', prop: 'nada', target: 2 }), m)).toBeNull();
  });
});

describe('mancha de cerveza (S6)', () => {
  it('opaca entera y se desvanece en los últimos 30 ticks', () => {
    expect(opacidadMancha({ ticksLeft: 180 })).toBeCloseTo(0.6);
    expect(opacidadMancha({ ticksLeft: 30 })).toBeCloseTo(0.6);
    expect(opacidadMancha({ ticksLeft: 15 })).toBeCloseTo(0.3);
    expect(opacidadMancha({ ticksLeft: 0 })).toBe(0);
  });
  it('carteles: resbaló y cerveza en el piso', () => {
    expect(textoDeEvento(ev({ type: 'slip', target: 1 }), thiago, juan)).toBe('¡RESBALÓ!');
    expect(textoDeEvento(ev({ type: 'hazard_spawn', prop: 'h1' }), thiago, juan)).toBe(
      '¡CERVEZA EN EL PISO!',
    );
  });
  it('lista de movimientos muestra especiales extra si se pasan', () => {
    const l = listaDeMovimientos(thiago, 1, [
      { nombre: 'Botellazo', entrada: { motion: ['down', 'back'], button: 'punch' } },
    ]);
    expect(l.movimientos.find((m) => m.nombre === 'Botellazo')?.teclas).toBe('↓ ← + J/K');
    // Sin tercer argumento toma `ficha.especiales`: la botella de Thiago aparece igual.
    expect(listaDeMovimientos(thiago).movimientos.some((m) => m.nombre === 'Botellazo')).toBe(true);
  });
});
