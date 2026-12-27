import { describe, expect, it } from 'vitest';
import { NEUTRAL_INPUT } from '../engine/types';
import type { EngineEvent, MatchState } from '../engine/types';
import { createMatch } from '../engine/match';
import { fichaAFighter } from '../characters/ficha';
import type { Ficha } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { obtenerEscenario } from '../stages/registro';
import { ESTADO_INICIAL, siguiente } from './flujo';
import { crearPartida, tickPartida } from './partida';
import { flechaDe, listaDeMovimientos, teclaDeBoton, teclasDeEntrada } from './movimientos';
import { crearMuneco, opcionesDePartida, textoDeEvento } from './practica';
import { useGameStore } from './store';

const thiago = () => obtenerPersonaje('thiago')!;
const juan = () => obtenerPersonaje('juan')!;

describe('dificultad y modo práctica en el flujo', () => {
  it('la dificultad arranca en normal, se elige en el menú y sobrevive a volver', () => {
    expect(ESTADO_INICIAL.dificultad).toBe('normal');
    let e = siguiente(ESTADO_INICIAL, { tipo: 'dificultad', valor: 'dificil' });
    expect(e.dificultad).toBe('dificil');
    e = siguiente(e, { tipo: 'jugar' });
    e = siguiente(e, { tipo: 'elegir', p1: 'thiago', p2: 'juan' });
    expect(e).toMatchObject({ pantalla: 'intro', modo: 'versus', dificultad: 'dificil' });
    e = siguiente(e, { tipo: 'volver' });
    expect(e).toMatchObject({ pantalla: 'menu', dificultad: 'dificil', p1: null });
  });

  it('la dificultad solo se cambia desde el menú', () => {
    const sel = siguiente(ESTADO_INICIAL, { tipo: 'jugar' });
    expect(siguiente(sel, { tipo: 'dificultad', valor: 'facil' })).toBe(sel);
  });

  it('menú → práctica → selección → pelea, sin intro', () => {
    let e = siguiente(ESTADO_INICIAL, { tipo: 'practicar' });
    expect(e).toMatchObject({ pantalla: 'seleccion', modo: 'practica' });
    e = siguiente(e, { tipo: 'elegir', p1: 'juan', p2: 'juan' });
    expect(e).toMatchObject({ pantalla: 'pelea', p1: 'juan', p2: 'juan', modo: 'practica' });
    e = siguiente(e, { tipo: 'volver' });
    expect(e).toMatchObject({ pantalla: 'menu', modo: 'versus' });
  });

  it('el store guarda la dificultad, el muñeco y la lista de movimientos', () => {
    const s = useGameStore;
    s.getState().reiniciar();
    s.getState().despachar({ tipo: 'dificultad', valor: 'facil' });
    expect(s.getState().flujo.dificultad).toBe('facil');
    expect(s.getState().muneco).toBe('quieto');
    s.getState().alternarMuneco();
    expect(s.getState().muneco).toBe('bloquea');
    s.getState().alternarMuneco();
    expect(s.getState().muneco).toBe('agachado');
    s.getState().alternarMuneco();
    expect(s.getState().muneco).toBe('quieto');
    const antes = s.getState().verMovimientos;
    s.getState().alternarMovimientos();
    expect(s.getState().verMovimientos).toBe(!antes);
    s.getState().reiniciar();
  });
});

describe('muñeco de práctica', () => {
  const m = {} as MatchState;
  it('quieto: siempre neutral, nunca ataca', () => {
    const f = crearMuneco('quieto');
    for (let i = 0; i < 50; i++) expect(f(m, 2)).toEqual(NEUTRAL_INPUT);
  });
  it('bloquea con L, o agachado con S + L', () => {
    expect(crearMuneco('bloquea')(m, 2)).toEqual({ ...NEUTRAL_INPUT, block: true });
    expect(crearMuneco('agachado')(m, 2)).toEqual({ ...NEUTRAL_INPUT, block: true, down: true });
  });
});

describe('opciones de partida', () => {
  const esc = obtenerEscenario('oficina')!;
  it('versus: ancho y distancia del escenario, sin práctica', () => {
    const o = opcionesDePartida(esc, false);
    expect(o.stageHalfWidth).toBe((esc.limites.xMax - esc.limites.xMin) / 2);
    expect(o.startDistance).toBe(esc.spawnP2.x - esc.spawnP1.x);
    expect(o.practice).toBeUndefined();
  });
  it('práctica: practice y barra llena', () => {
    expect(opcionesDePartida(esc, true)).toMatchObject({ practice: true, initialMeter: 1 });
  });
  it('la 3D suma el piso y la clásica queda como estaba', () => {
    const [clasica, tres] = [opcionesDePartida(esc, false), opcionesDePartida(esc, false, '3d')];
    expect(clasica.depth).toBeUndefined();
    expect(clasica.props!.every((p) => p.z === undefined)).toBe(true);
    expect(tres.depth!.obstacles.map((o) => o.name)).toContain('el escritorio');
    expect(tres.props!.some((p) => p.z)).toBe(true);
    expect({ ...tres, depth: undefined, props: undefined }).toEqual({
      ...clasica,
      depth: undefined,
      props: undefined,
    });
  });
  it('pasa los objetos tirables del escenario al motor', () => {
    const ids = (opcionesDePartida(esc, false).props ?? []).map((p) => p.id);
    expect(ids).toEqual(['monitor', 'silla', 'taza']);
    expect(opcionesDePartida(esc, true).props?.length).toBe(3);
  });
});

describe('partida de práctica', () => {
  it('arranca sin cartel ni espera y avanza desde el primer tick', () => {
    const match = createMatch({ p1: fichaAFighter(thiago()), p2: fichaAFighter(juan()) });
    let p = crearPartida(match, true);
    expect(p).toMatchObject({ cartel: null, espera: 0, practica: true });
    p = tickPartida(p, NEUTRAL_INPUT, NEUTRAL_INPUT);
    expect(p.match.tick).toBe(match.tick + 1);
    expect(p.cartel).toBeNull();
  });
  it('versus sigue con el cartel de ROUND 1', () => {
    const match = createMatch({ p1: fichaAFighter(thiago()), p2: fichaAFighter(juan()) });
    expect(crearPartida(match).cartel).toBe('ROUND 1');
  });
});

describe('lista de movimientos', () => {
  it('flechas para cada dirección, espejadas mirando a la izquierda', () => {
    const d = ['down', 'forward', 'back', 'up', 'down-forward', 'down-back'] as const;
    expect(d.map((x) => flechaDe(x))).toEqual(['↓', '→', '←', '↑', '↘', '↙']);
    expect(d.map((x) => flechaDe(x, -1))).toEqual(['↓', '←', '→', '↑', '↙', '↘']);
  });
  it('teclas de cada botón', () => {
    expect(teclaDeBoton('punchLight')).toBe('J');
    expect(teclaDeBoton('punchHeavy')).toBe('K');
    expect(teclaDeBoton('kickLight')).toBe('U');
    expect(teclaDeBoton('kickHeavy')).toBe('I');
    expect(teclaDeBoton('punch')).toBe('J/K');
    expect(teclaDeBoton('kick')).toBe('U/I');
    expect(teclasDeEntrada({ motion: ['down', 'down-forward', 'forward'], button: 'punch' })).toBe(
      '↓ ↘ → + J/K',
    );
  });
  it('los ocho ataques con su frame data, el especial con su entrada y el X-ray', () => {
    const base = thiago();
    const ficha: Ficha = {
      ...base,
      especial: { ...base.especial, entrada: { motion: ['down', 'forward'], button: 'kick' } },
      cadenas: { punch_light: ['punch_heavy', 'kick_heavy'] },
      // Sin especiales extra: este caso mira solo los 8 ataques, el especial y el X-ray.
      especiales: [],
    };
    const l = listaDeMovimientos(ficha);
    const teclas = l.movimientos.map((m) => m.teclas);
    expect(teclas).toEqual(['J', 'K', 'U', 'I', 'S + J', 'S + U', 'H', '↓ → + U/I', 'K + I']);
    const pl = l.movimientos[0]!;
    const datos = base.ataques.punch_light;
    expect(pl).toMatchObject({
      inicio: datos.frames.startup,
      activo: datos.frames.active,
      recuperacion: datos.frames.recovery,
      dano: datos.damage,
    });
    const esp = l.movimientos[7]!;
    expect(esp.nombre).toBe(base.especial.nombre);
    const datosEsp = base.especial.datos ?? base.ataques[base.especial.ranura];
    expect(esp.dano).toBe(datosEsp.damage);
    expect(l.movimientos[8]!.nombre).toContain(base.xray.nombre);
    expect(l.movimientos[8]!.dano).toBeUndefined();
    expect(l.cadenas).toEqual(['Puño → Puño fuerte, Patada fuerte']);
  });
  it('sin entrada ni cadenas no inventa nada', () => {
    const base = thiago();
    const l = listaDeMovimientos({
      ...base,
      especial: { ...base.especial, entrada: undefined },
      cadenas: undefined,
    });
    expect(l.movimientos[7]!.teclas).toBe('—');
    expect(l.cadenas).toEqual([]);
  });
});

describe('carteles de eventos', () => {
  const ev = (type: EngineEvent['type'], extra: Partial<EngineEvent> = {}): EngineEvent => ({
    type,
    index: 0,
    player: 2,
    tick: 1,
    round: 1,
    ...extra,
  });
  it('especial, llave, zafó y objeto; el resto nada', () => {
    const p1 = thiago();
    const p2 = juan();
    expect(textoDeEvento(ev('special'), p1, p2)).toBe(`¡${p2.especial.nombre.toUpperCase()}!`);
    expect(textoDeEvento(ev('throw'), p1, p2)).toBe('¡LLAVE!');
    expect(textoDeEvento(ev('throw_tech'), p1, p2)).toBe('¡ZAFÓ!');
    expect(textoDeEvento(ev('prop_hit'), p1, p2)).toBe('¡OBJETAZO!');
    expect(textoDeEvento(ev('prop_hit', { quality: 'blocked' }), p1, p2)).toBe('¡BLOQUEADO!');
    expect(textoDeEvento(ev('hit'), p1, p2)).toBeNull();
    expect(textoDeEvento(ev('xray_denied'), p1, p2)).toBe('¡ACERCATE!');
    expect(textoDeEvento(ev('xray_whiff'), p1, p2)).toBe('¡ESQUIVÓ!');
    expect(textoDeEvento(ev('xray_start'), p1, p2)).toBeNull();
  });
});

describe('lista de movimientos con especiales extra', () => {
  it('Thiago muestra la botella con su secuencia ↓ ← + puño', () => {
    const l = listaDeMovimientos(obtenerPersonaje('thiago')!);
    const botella = l.movimientos.find((m) => m.nombre === 'Botellazo');
    expect(botella).toBeDefined();
    expect(botella!.teclas).toContain('↓ ←');
  });
});
