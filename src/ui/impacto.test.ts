import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { createMatch } from '../engine/match';
import { NEUTRAL_INPUT } from '../engine/types';
import type { EngineEvent, InputFrame, MatchState } from '../engine/types';
import { DISTANCIA_KO, PAUSA_KO, leerImpacto, vueloKO } from './impacto';
import { crearPartida, tickPartida } from './partida';
import type { Partida } from './partida';
import { crearTeclado } from './teclado';

const ev = (o: Partial<EngineEvent>): EngineEvent => ({
  index: 0,
  tick: 0,
  round: 1,
  player: 1,
  target: 2,
  type: 'hit',
  quality: 'hit',
  ...o,
});
const match = (): MatchState =>
  createMatch({
    p1: fichaAFighter(obtenerPersonaje('juan')!),
    p2: fichaAFighter(obtenerPersonaje('thiago')!),
  });

describe('leerImpacto', () => {
  it('el fuerte frena más que el liviano, y el bloqueo menos que los dos', () => {
    const liviano = leerImpacto([ev({ slot: 'punch_light' })]).pausa;
    const fuerte = leerImpacto([ev({ slot: 'punch_heavy' })]).pausa;
    const bloqueo = leerImpacto([ev({ type: 'block', quality: 'blocked', slot: 'punch_light' })]);
    expect(fuerte).toBeGreaterThan(liviano);
    expect(bloqueo.pausa).toBeLessThan(liviano);
    expect(bloqueo.impacto?.bloqueado).toBe(true);
  });
  it('el K.O. es la pausa más larga y conserva quién lo recibió', () => {
    const r = leerImpacto([ev({ slot: 'kick_heavy' }), ev({ type: 'ko', player: 2, target: 1 })]);
    expect(r.pausa).toBe(PAUSA_KO);
    expect(r.impacto).toMatchObject({ blanco: 2, fuerza: 1, zona: 'alta' });
  });
  it('un golpe que pasa de largo no frena nada', () => {
    expect(leerImpacto([ev({ quality: 'whiff', slot: 'punch_heavy' })])).toEqual({
      impacto: null,
      pausa: 0,
    });
    expect(leerImpacto([])).toEqual({ impacto: null, pausa: 0 });
  });
});

describe('vueloKO', () => {
  const caido = (x: number): MatchState => {
    const m = match();
    return { ...m, p1: { ...m.p1, x: x - 1 }, p2: { ...m.p2, x, state: 'ko', health: 0 } };
  };
  it('sale para el lado contrario al rival y termina en el piso', () => {
    expect(vueloKO(caido(0), 2, 0)).toEqual({ dx: 0, dy: 0 });
    expect(vueloKO(caido(0), 2, 0.3).dy).toBeGreaterThan(0);
    const fin = vueloKO(caido(0), 2, 5);
    expect(fin.dx).toBeCloseTo(DISTANCIA_KO);
    expect(fin.dy).toBeCloseTo(0);
  });
  it('no lo saca del escenario ni mueve al que está de pie', () => {
    expect(4.5 + vueloKO(caido(4.5), 2, 5).dx).toBeLessThanOrEqual(4.6);
    expect(vueloKO(caido(0), 1, 1)).toEqual({ dx: 0, dy: 0 });
  });
});

describe('pausa del golpe en la partida', () => {
  /** Juan pega pegado a Thiago hasta que conecta. */
  const hastaConectar = (): Partida => {
    let p: Partida = { ...crearPartida(match()), espera: 0, cartel: null };
    for (let i = 0; i < 600 && !p.pausa; i++) {
      const cerca = Math.abs(p.match.p1.x - p.match.p2.x) < 1;
      const in1: InputFrame = {
        ...NEUTRAL_INPUT,
        right: !cerca,
        punchLight: cerca && i % 2 === 0,
      };
      p = tickPartida(p, in1, NEUTRAL_INPUT);
    }
    return p;
  };
  it('congela el motor los ticks de la pausa y después sigue', () => {
    let p = hastaConectar();
    expect(p.pausa).toBeGreaterThan(0);
    expect(p.impactos?.[1]).toMatchObject({ blanco: 2, zona: 'alta' });
    const { tick } = p.match;
    for (let i = p.pausa!; i > 0; i--) {
      p = tickPartida(p, NEUTRAL_INPUT, NEUTRAL_INPUT);
      expect(p.match.tick).toBe(tick);
      expect(p.eventos).toEqual([]);
    }
    p = tickPartida(p, NEUTRAL_INPUT, NEUTRAL_INPUT);
    expect(p.match.tick).toBe(tick + 1);
  });
});

describe('toques cortos de tecla (issue #36)', () => {
  it('apretar y soltar entre dos ticks igual pega', () => {
    const t = crearTeclado();
    t.abajo('KeyJ');
    t.arriba('KeyJ');
    expect(t.input().punchLight).toBe(true);
    expect(t.input().punchLight).toBe(false);
  });
  it('soltar y volver a apretar entre dos ticks cuenta como otro golpe', () => {
    const t = crearTeclado();
    t.abajo('KeyJ');
    expect(t.input().punchLight).toBe(true);
    t.arriba('KeyJ');
    t.abajo('KeyJ');
    expect(t.input().punchLight).toBe(false);
    expect(t.input().punchLight).toBe(true);
  });
  it('la repetición automática del teclado no genera golpes nuevos', () => {
    const t = crearTeclado();
    t.abajo('KeyJ');
    t.input();
    t.abajo('KeyJ');
    expect(t.input().punchLight).toBe(true);
    expect(t.input().punchLight).toBe(true);
  });
});

describe('K.O. con X-ray', () => {
  const xray = { ...NEUTRAL_INPUT, punchHeavy: true, kickHeavy: true };
  const hastaElFin = (vida: number): Partida => {
    const def = {
      p1: fichaAFighter(obtenerPersonaje('juan')!),
      p2: fichaAFighter(obtenerPersonaje('thiago')!),
    };
    const m = createMatch(def, { startDistance: 1, initialMeter: 1 }) as MatchState & {
      internals: { f2: { health: number } };
    };
    const debil = { ...m, internals: { ...m.internals, f2: { ...m.internals.f2, health: vida } } };
    let p: Partida = { ...crearPartida(debil), espera: 0 };
    p = tickPartida(p, xray, NEUTRAL_INPUT);
    expect(p.match.cinematic).not.toBeNull();
    while (p.match.cinematic) p = tickPartida(p, NEUTRAL_INPUT, NEUTRAL_INPUT);
    return p;
  };

  it('marca que ya quedó en el piso (no sale volando) y se borra al round siguiente', () => {
    let p = hastaElFin(10);
    expect(p.match.p2.health).toBe(0);
    expect(p.koDeXray).toBe(true);
    const round = p.match.round;
    for (let i = 0; i < 600 && p.match.round === round; i++)
      p = tickPartida(p, NEUTRAL_INPUT, NEUTRAL_INPUT);
    expect(p.match.round).toBe(round + 1);
    expect(p.koDeXray).toBeUndefined();
  });

  it('si no lo noquea no marca nada', () => {
    expect(hastaElFin(100).koDeXray).toBeUndefined();
  });
});
