import { describe, expect, it } from 'vitest';
import { createMatch } from '../engine/match';
import type { FighterSnapshot, PropSnapshot } from '../engine/types';
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { formaDe, ubicarObjeto } from './objetos';
import { poseDe } from './poses';

const match = () => {
  const t = obtenerPersonaje('thiago')!;
  const j = obtenerPersonaje('juan')!;
  return createMatch({ p1: fichaAFighter(t), p2: fichaAFighter(j) });
};
const prop = (o: Partial<PropSnapshot>): PropSnapshot => ({
  id: 'monitor',
  x: 1,
  y: 0,
  vx: 0,
  vy: 0,
  state: 'ground',
  holder: null,
  ...o,
});

describe('objetos tirables', () => {
  it('forma por nombre, caja genérica si no se conoce', () => {
    expect(formaDe('monitor').tipo).toBe('monitor');
    expect(formaDe('silla_2').tipo).toBe('silla');
    expect(formaDe('taza').tipo).toBe('taza');
    expect(formaDe('abrochadora').tipo).toBe('caja');
  });
  it('en el piso queda donde dice el motor, apoyado', () => {
    const u = ubicarObjeto(prop({ x: 1.5 }), match());
    expect(u).toMatchObject({ visible: true, x: 1.5 });
    expect(u.y).toBeCloseTo(formaDe('monitor').h / 2);
  });
  it('en la mano sigue al que lo tiene, arriba de la cabeza', () => {
    const m = match();
    const u = ubicarObjeto(prop({ state: 'held', holder: 2, x: 99 }), m);
    expect(u.x).toBeCloseTo(m.p2.x + m.p2.facing * 0.15);
    expect(u.y).toBeGreaterThan(1.8);
  });
  it('volando sigue x/y y gira; gone no se ve', () => {
    const u = ubicarObjeto(prop({ state: 'flying', x: 0.3, y: 1.2, vx: 0.2 }), match(), 10);
    expect(u).toMatchObject({ visible: true, x: 0.3 });
    expect(u.giro).not.toBe(0);
    expect(ubicarObjeto(prop({ state: 'gone' }), match()).visible).toBe(false);
  });
});

describe('poses nuevas', () => {
  const base = (): FighterSnapshot => match().p1;
  it('agarrado: boca abierta y brazos sueltos', () => {
    expect(poseDe({ ...base(), state: 'hit', grabbed: true }, undefined, 0).open).toBe(true);
  });
  it('levantarse rodando o con ataque se ve distinto que normal', () => {
    const g = { ...base(), state: 'getup' as const };
    const normal = poseDe({ ...g, getupKind: 'normal' }, undefined, 0);
    const rueda = poseDe({ ...g, getupKind: 'roll', stateTicks: 5 }, undefined, 0);
    const barre = poseDe({ ...g, getupKind: 'attack' }, undefined, 0);
    expect(rueda).not.toEqual(normal);
    expect(barre.rK).toEqual([0]);
    expect(poseDe(g, undefined, 0)).toEqual(normal);
  });
  it('especial: Thiago embiste con el hombro, Juan barre bajo, sin pose queda la patada', () => {
    const thiago = obtenerPersonaje('thiago')!;
    const juan = obtenerPersonaje('juan')!;
    const especial = (attackTick: number): FighterSnapshot => ({
      ...base(),
      state: 'attack',
      attackSlot: 'special',
      attackTick,
    });
    const activo = (f: typeof thiago) => f.ataques.special.frames.startup + 1;

    // Embestida: torso inclinado adelante, hombro de adelante (izq.) girado al frente y bajo,
    // brazos recogidos, piernas empujando; nada de pierna arriba como en la patada.
    for (const t of [2, activo(thiago)]) {
      const p = poseDe(especial(t), thiago, 0);
      expect(p.torso![0]).toBeGreaterThan(0.4);
      expect(p.torso![1]!).toBeLessThan(-0.3);
      expect(p.lE![0]).toBeLessThan(-1.5);
      expect(p.rE![0]).toBeLessThan(-1.5);
      expect(p.rH![0]).toBeGreaterThan(-1.2);
      expect(p.lH![0]).toBeGreaterThan(-1.2);
      expect(p.hy!).toBeLessThan(-0.1);
    }
    // En recovery se endereza.
    const { startup, active, recovery } = thiago.ataques.special.frames;
    const rec = poseDe(especial(startup + active + recovery - 2), thiago, 0);
    expect(rec.torso![0]).toBeLessThan(0.4);

    // Barrida: agachado al ras del piso con una pierna estirada adelante.
    const b = poseDe(especial(activo(juan)), juan, 0);
    expect(b.hy!).toBeLessThan(-0.3);
    expect(b.rK).toEqual([0]);
    expect(b.rH![0]).toBeLessThan(-1.2);

    // Sin `especial.pose` sigue la patada de siempre.
    const sinPose = { ...thiago, especial: { ...thiago.especial, pose: undefined } };
    const kick = poseDe(especial(activo(thiago)), sinPose, 0);
    expect(kick.rH![0]).toBeLessThan(-2);
    expect(kick.torso![0]).toBeLessThan(0);
  });
  it('con un objeto en la mano levanta los brazos', () => {
    const p = poseDe({ ...base(), heldProp: 'taza' }, undefined, 0);
    expect(p.lS?.[0]).toBeLessThan(-2.5);
  });
});
