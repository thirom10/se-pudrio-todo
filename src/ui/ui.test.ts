import { describe, expect, it } from 'vitest';
import { NEUTRAL_INPUT } from '../engine/types';
import type { FighterSnapshot, MatchState } from '../engine/types';
import { createMatch } from '../engine/match';
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje, personajesJugables } from '../characters/registro';
import { MAX_TICKS_POR_FRAME, PASO, avanzar } from './loop';
import { crearTeclado } from './teclado';
import { crearRival } from './rival';
import { ESTADO_INICIAL, elegirRival, siguiente } from './flujo';
import { comboDe, porcentajeBarra, porcentajeVida, segundosRestantes } from './hud';
import { crearPartida, tickPartida } from './partida';
import { entradaDe, faseIntro, inicioDe, TICKS_A_PELEAR } from './intro';
import { useGameStore } from './store';

function partidaDePrueba(): MatchState {
  const thiago = obtenerPersonaje('thiago')!;
  const juan = obtenerPersonaje('juan')!;
  return createMatch({ p1: fichaAFighter(thiago), p2: fichaAFighter(juan) });
}

describe('loop de paso fijo', () => {
  it('acumula tiempo y devuelve ticks enteros de 1/60', () => {
    expect(avanzar(0, PASO * 0.5)).toEqual({ ticks: 0, acumulado: PASO * 0.5 });
    const r = avanzar(PASO * 0.5, PASO * 0.6);
    expect(r.ticks).toBe(1);
    expect(r.acumulado).toBeCloseTo(PASO * 0.1, 10);
    expect(avanzar(0, PASO * 3).ticks).toBe(3);
  });

  it('limita los ticks por frame y descarta el atraso (sin espiral de muerte)', () => {
    const r = avanzar(0, 2);
    expect(r.ticks).toBe(MAX_TICKS_POR_FRAME);
    expect(r.acumulado).toBe(0);
  });

  it('ignora dt negativos o no finitos', () => {
    expect(avanzar(0.001, -1)).toEqual({ ticks: 0, acumulado: 0.001 });
    expect(avanzar(0.001, Number.NaN)).toEqual({ ticks: 0, acumulado: 0.001 });
  });
});

describe('teclado', () => {
  it('convierte las teclas apretadas en InputFrame y las suelta con keyup', () => {
    const t = crearTeclado();
    t.abajo('KeyD');
    t.abajo('KeyJ');
    expect(t.input()).toEqual({ ...NEUTRAL_INPUT, right: true, punchLight: true });
    t.arriba('KeyJ');
    expect(t.input()).toEqual({ ...NEUTRAL_INPUT, right: true });
  });

  it('limpia todo al perder el foco', () => {
    const t = crearTeclado();
    t.abajo('KeyA');
    t.abajo('KeyL');
    t.limpiar();
    expect(t.input()).toEqual(NEUTRAL_INPUT);
  });

  it('ignora teclas que no son del mapa', () => {
    const t = crearTeclado();
    t.abajo('Escape');
    expect(t.input()).toEqual(NEUTRAL_INPUT);
  });
});

describe('rival de la CPU', () => {
  it('camina hacia el jugador cuando está lejos', () => {
    const estado = partidaDePrueba();
    const lejos = { ...estado, p1: { ...estado.p1, x: -4 }, p2: { ...estado.p2, x: 4 } };
    for (const dificultad of ['facil', 'normal', 'dificil'] as const) {
      const rival = crearRival(dificultad, 7);
      let izquierda = 0;
      let derecha = 0;
      for (let i = 0; i < 120; i++) {
        const input = rival(lejos, 2);
        if (input.left) izquierda += 1;
        if (input.right) derecha += 1;
      }
      expect(izquierda).toBeGreaterThan(derecha);
    }
  });

  it('con la misma semilla repite exactamente las mismas entradas', () => {
    const estado = partidaDePrueba();
    const a = crearRival('normal', 42);
    const b = crearRival('normal', 42);
    for (let i = 0; i < 200; i++) expect(a(estado, 2)).toEqual(b(estado, 2));
  });

  it('nunca mantiene un botón de ataque apretado dos ticks seguidos', () => {
    const rival = crearRival('dificil', 3);
    const estado = partidaDePrueba();
    const cerca = { ...estado, p1: { ...estado.p1, x: 0.4 }, p2: { ...estado.p2, x: 1.2 } };
    let previo = NEUTRAL_INPUT;
    let ataques = 0;
    for (let i = 0; i < 300; i++) {
      const input = rival(cerca, 2);
      for (const boton of ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy'] as const) {
        expect(input[boton] && previo[boton]).toBe(false);
        if (input[boton]) ataques += 1;
      }
      previo = input;
    }
    expect(ataques).toBeGreaterThan(0);
  });
});

describe('flujo de pantallas', () => {
  it('menú → selección → intro → pelea → victoria → menú', () => {
    let e = ESTADO_INICIAL;
    expect(e.pantalla).toBe('menu');
    e = siguiente(e, { tipo: 'jugar' });
    expect(e.pantalla).toBe('seleccion');
    e = siguiente(e, { tipo: 'elegir', p1: 'thiago', p2: 'juan' });
    expect(e).toMatchObject({ pantalla: 'intro', p1: 'thiago', p2: 'juan' });
    e = siguiente(e, { tipo: 'introTerminada' });
    expect(e.pantalla).toBe('pelea');
    e = siguiente(e, { tipo: 'finPartida', ganador: 2 });
    expect(e).toMatchObject({ pantalla: 'victoria', ganador: 2 });
    e = siguiente(e, { tipo: 'volver' });
    expect(e).toEqual(ESTADO_INICIAL);
  });

  it('ignora acciones que no corresponden a la pantalla', () => {
    expect(siguiente(ESTADO_INICIAL, { tipo: 'introTerminada' })).toBe(ESTADO_INICIAL);
    expect(siguiente(ESTADO_INICIAL, { tipo: 'finPartida', ganador: 1 })).toBe(ESTADO_INICIAL);
  });

  it('el rival es el otro jugable, o uno al azar si hay varios', () => {
    expect(elegirRival(['juan', 'thiago'], 'thiago', () => 0)).toBe('juan');
    expect(elegirRival(['a', 'b', 'c'], 'a', () => 0.99)).toBe('c');
    expect(elegirRival(['solo'], 'solo', () => 0)).toBe('solo');
  });

  it('el store aplica el flujo y la pausa', () => {
    const s = useGameStore;
    s.getState().reiniciar();
    s.getState().despachar({ tipo: 'jugar' });
    expect(s.getState().flujo.pantalla).toBe('seleccion');
    s.getState().alternarPausa();
    expect(s.getState().pausado).toBe(true);
    s.getState().despachar({ tipo: 'volver' });
    expect(s.getState().flujo.pantalla).toBe('menu');
    expect(s.getState().pausado).toBe(false);
  });
});

describe('derivaciones del HUD', () => {
  const snap = { health: 45, maxHealth: 90 } as FighterSnapshot;
  it('vida en porcentaje, acotada', () => {
    expect(porcentajeVida(snap)).toBe(50);
    expect(porcentajeVida({ ...snap, health: -3 })).toBe(0);
  });
  it('barra de X-ray en porcentaje, 0 si falta', () => {
    expect(porcentajeBarra(snap)).toBe(0);
    expect(porcentajeBarra({ ...snap, meter: 0.37 })).toBe(37);
    expect(porcentajeBarra({ ...snap, meter: 1.4 })).toBe(100);
  });
  it('segundos restantes redondeados hacia arriba', () => {
    const m = partidaDePrueba();
    expect(segundosRestantes(m)).toBe(99);
    expect(segundosRestantes({ ...m, roundTicks: 61 })).toBe(98);
  });
  it('combo del atacante = golpes recibidos seguidos del rival', () => {
    const m = partidaDePrueba();
    expect(comboDe(m, 1)).toBe(0);
    expect(comboDe({ ...m, p2: { ...m.p2, comboCount: 3 } }, 1)).toBe(3);
    expect(comboDe({ ...m, p2: { ...m.p2, comboCount: 1 } }, 1)).toBe(0);
  });
});

describe('partida (rounds y carteles)', () => {
  it('arranca con ROUND 1 congelado y después ¡A PELEAR!', () => {
    let p = crearPartida(partidaDePrueba());
    expect(p.cartel).toBe('ROUND 1');
    const tick0 = p.match.tick;
    p = tickPartida(p, NEUTRAL_INPUT, NEUTRAL_INPUT);
    expect(p.match.tick).toBe(tick0);
    while (p.espera > 0) p = tickPartida(p, NEUTRAL_INPUT, NEUTRAL_INPUT);
    expect(p.cartel).toBe('¡A PELEAR!');
    p = tickPartida(p, NEUTRAL_INPUT, NEUTRAL_INPUT);
    expect(p.match.tick).toBe(tick0 + 1);
  });

  it('muestra TIEMPO al terminar el reloj y termina la partida', () => {
    const base = createMatch(
      {
        p1: fichaAFighter(obtenerPersonaje('thiago')!),
        p2: fichaAFighter(obtenerPersonaje('juan')!),
      },
      { roundSeconds: 0.1 },
    );
    let p = crearPartida(base);
    const carteles = new Set<string>();
    for (let i = 0; i < 2000 && !p.terminada; i++) {
      p = tickPartida(p, NEUTRAL_INPUT, NEUTRAL_INPUT);
      if (p.cartel) carteles.add(p.cartel);
    }
    expect(carteles.has('TIEMPO')).toBe(true);
    expect(carteles.has('ROUND 2')).toBe(true);
    expect(p.terminada).toBe(true);
    expect(p.match.phase).toBe('match_over');
  });
});

describe('cinemática de entrada', () => {
  const ficha = (id: string) => obtenerPersonaje(id)!;

  it('primero entra el 1, después el 2, y cierra con los dos para el ¡A PELEAR!', () => {
    const [a, b] = [ficha('mateo'), ficha('workill')];
    const [da, db] = [a.entrada!.duracion, b.entrada!.duracion];
    expect(faseIntro(a, b, 0)).toMatchObject({ turno: 1, guion: a.entrada, tick: 0, fin: false });
    expect(faseIntro(a, b, da - 1)).toMatchObject({ turno: 1, tick: da - 1 });
    expect(faseIntro(a, b, da)).toMatchObject({ turno: 2, guion: b.entrada, tick: 0 });
    expect(faseIntro(a, b, da + db)).toMatchObject({ turno: 0, tick: 0, fin: false });
    expect(faseIntro(a, b, da + db + TICKS_A_PELEAR).fin).toBe(true);
    // En la entrada del primero el otro todavía no llegó.
    expect(inicioDe(1).rival?.visible).toBe(false);
    expect(inicioDe(2).rival?.visible).toBe(true);
  });

  it('el que no trae entrada propia entra caminando y dice su primera frase', () => {
    const resto = { ...ficha('juan') };
    delete resto.entrada;
    const guion = entradaDe(resto);
    expect(entradaDe(resto)).toBe(guion);
    expect(guion.pasos.find((p) => p.linea)?.linea?.texto).toBe(resto.frases.intro[0]);
  });

  it('las fichas jugables existen', () => {
    expect(personajesJugables.map((f) => f.id)).toEqual([
      'juan',
      'mariano',
      'mateo',
      'thiago',
      'workill',
    ]);
  });
});
