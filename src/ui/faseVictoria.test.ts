import { describe, expect, it } from 'vitest';
import type { Guion } from '../characters/ficha';
import { ESTADO_INICIAL, siguiente } from './flujo';
import type { EstadoFlujo } from './flujo';
import { useGameStore } from './store';
import { TICKS_CARTEL, duracionVictoria, faseVictoria } from './faseVictoria';

const enPelea = (o: Partial<EstadoFlujo> = {}): EstadoFlujo => ({
  ...ESTADO_INICIAL,
  pantalla: 'pelea',
  p1: 'thiago',
  p2: 'juan',
  dificultad: 'dificil',
  ...o,
});

describe('fase victoria (issue #31)', () => {
  it('S10: al terminar la pelea con ganador pasa a victoria, sin botones todavía', () => {
    const e = siguiente(enPelea(), { tipo: 'finPartida', ganador: 1 });
    expect(e).toMatchObject({ pantalla: 'victoria', ganador: 1, escenaTerminada: false });
    expect(siguiente(e, { tipo: 'revancha' })).toBe(e);
    expect(siguiente(e, { tipo: 'elegirPersonaje' })).toBe(e);
  });

  it('empate: sin escena, los botones de una', () => {
    const e = siguiente(enPelea(), { tipo: 'finPartida', ganador: 0 });
    expect(e).toMatchObject({ pantalla: 'victoria', ganador: 0, escenaTerminada: true });
  });

  it('S14/S15: al terminar (o saltar) la escena aparecen los botones', () => {
    const e = siguiente(siguiente(enPelea(), { tipo: 'finPartida', ganador: 2 }), {
      tipo: 'victoriaTerminada',
    });
    expect(e.escenaTerminada).toBe(true);
    expect(siguiente(ESTADO_INICIAL, { tipo: 'victoriaTerminada' })).toBe(ESTADO_INICIAL);
  });

  it('S14 Revancha: misma pelea y dificultad, directo a la pelea sin intro', () => {
    let e = siguiente(enPelea(), { tipo: 'finPartida', ganador: 2 });
    e = siguiente(e, { tipo: 'victoriaTerminada' });
    const r = siguiente(e, { tipo: 'revancha' });
    expect(r).toEqual({ ...enPelea(), ganador: null, escenaTerminada: false });
  });

  it('S14 Elegir personaje: vuelve a la selección conservando modo y dificultad', () => {
    let e = siguiente(enPelea(), { tipo: 'finPartida', ganador: 1 });
    e = siguiente(e, { tipo: 'victoriaTerminada' });
    expect(siguiente(e, { tipo: 'elegirPersonaje' })).toEqual({
      ...ESTADO_INICIAL,
      pantalla: 'seleccion',
      modo: 'versus',
      dificultad: 'dificil',
    });
  });

  it('el store reinicia el reloj de la victoria al entrar y limpia la partida en la revancha', () => {
    const s = useGameStore;
    s.getState().reiniciar();
    s.setState({ flujo: enPelea() });
    s.getState().fijarTickVictoria(55);
    s.getState().despachar({ tipo: 'finPartida', ganador: 1 });
    expect(s.getState().flujo.pantalla).toBe('victoria');
    expect(s.getState().tickVictoria).toBe(0);
    s.getState().despachar({ tipo: 'victoriaTerminada' });
    s.getState().despachar({ tipo: 'revancha' });
    expect(s.getState().flujo).toMatchObject({ pantalla: 'pelea', p1: 'thiago', p2: 'juan' });
    expect(s.getState().partida).toBeNull();
    s.getState().reiniciar();
  });
});

describe('línea de tiempo de la victoria', () => {
  const g: Guion = { duracion: 200, pasos: [] };
  it('primero el cartel ¡GANA X! y después el guion', () => {
    expect(faseVictoria(0, g, false)).toEqual({ cartel: true, tickGuion: 0, fin: false });
    expect(faseVictoria(TICKS_CARTEL + 50, g, false)).toEqual({
      cartel: false,
      tickGuion: 50,
      fin: false,
    });
    expect(duracionVictoria(g)).toBe(TICKS_CARTEL + 200);
  });
  it('terminada (o saltada) salta al estado final del guion', () => {
    expect(faseVictoria(3, g, true)).toEqual({ cartel: false, tickGuion: 200, fin: true });
    expect(faseVictoria(3, null, true).tickGuion).toBe(0);
  });
});
