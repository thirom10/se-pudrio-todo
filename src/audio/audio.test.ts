import { describe, expect, it } from 'vitest';
import { ESTADO_INICIAL } from '../ui/flujo';
import { crearPartida } from '../ui/partida';
import { TICKS_CARTEL } from '../ui/faseVictoria';
import { climaPara } from '../ui/useMusica';
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { createMatch } from '../engine/match';
import { sonarEfecto, sonarEvento } from './blips';
import { VOLUMEN_INICIAL, leerVolumenes } from './mezcla';
import { ESTACIONES, leerPatron, notasEn } from './estaciones';
import { climaDePelea } from './musica';
import { MAX_BYTES, nombreDeArchivo, problemaDe } from './propias';
import { APAGADA, AZAR, dialDe, mover, resolver } from './radio';

describe('volumen guardado', () => {
  it('lee lo guardado y lo acota entre 0 y 1', () => {
    expect(leerVolumenes('{"musica":0.2,"efectos":7}')).toEqual({ musica: 0.2, efectos: 1 });
  });
  it('con algo roto o vacío vuelve al inicial', () => {
    for (const t of [null, '', 'hola', 'null', '{"musica":"fuerte"}'])
      expect(leerVolumenes(t)).toEqual(VOLUMEN_INICIAL);
  });
});

describe('estaciones', () => {
  it('todos los patrones se leen bien y ninguna queda en silencio', () => {
    expect(new Set(ESTACIONES.map((e) => e.id)).size).toBe(ESTACIONES.length);
    for (const e of ESTACIONES)
      for (const c of e.capas) {
        const compases = leerPatron(c.patron);
        expect(compases.flat(2).length, `${e.id}: ${c.toca}`).toBeGreaterThan(0);
        expect(notasEn(c, 0)).toEqual(notasEn(c, compases.length * 16));
      }
  });
  it('lee acentos, acordes y silencios, y avisa si un compás está mal', () => {
    const [compas] = leerPatron('0+7 . . . X . . . x . . . . . . 12');
    expect(compas![0]!.map((n) => n.semitono)).toEqual([0, 7]);
    expect(compas![4]![0]!.fuerza).toBeGreaterThan(compas![8]![0]!.fuerza);
    expect(compas![1]).toEqual([]);
    expect(() => leerPatron('x..')).toThrowError(/3 pasos/);
    expect(() => leerPatron('la . . . . . . . . . . . . . . .')).toThrowError(/Nota/);
  });
});

describe('radio', () => {
  const propias = [{ id: 'propia-1', nombre: 'Mi tema' }];
  const dial = dialDe(propias);
  it('el dial da la vuelta para los dos lados e incluye la música propia', () => {
    const primera = dial[0]!.id;
    expect(mover(dial, primera, -1)).toBe(AZAR);
    expect(mover(dial, AZAR, 1)).toBe(primera);
    expect(mover(dial, APAGADA, 1)).toBe(primera);
    expect(dial.map((s) => s.id)).toContain('propia-1');
  });
  it('resuelve al azar, apagada y temas que ya no están', () => {
    expect(resolver(APAGADA, [], 3)).toBeNull();
    const salen = new Set(Array.from({ length: 6 }, (_, i) => resolver(AZAR, propias, i)));
    expect(salen.size).toBe(6);
    expect(salen).not.toContain(AZAR);
    expect(resolver('una-vieja', [], 0)).toBe(ESTACIONES[0]!.id);
    expect(resolver('propia-1', [], 0)).toBeNull();
  });
  it('acepta audio y rechaza lo demás con un motivo', () => {
    expect(problemaDe({ name: 'a.mp3', type: '', size: 10 })).toBeNull();
    expect(problemaDe({ name: 'a.pdf', type: 'application/pdf', size: 10 })).toMatch(/audio/);
    expect(problemaDe({ name: 'a.wav', type: 'audio/wav', size: MAX_BYTES + 1 })).toMatch(/MB/);
    expect(nombreDeArchivo('mi_tema - final.mp3')).toBe('mi tema - final');
  });
});

describe('clima de la música', () => {
  it('se apura con poco tiempo o poca vida', () => {
    expect(climaDePelea(60, 100, 80)).toBe('normal');
    expect(climaDePelea(15, 100, 80)).toBe('tension');
    expect(climaDePelea(60, 100, 20)).toBe('tension');
  });
  it('baja en la pausa y se calla en el X-ray', () => {
    const match = createMatch({
      p1: fichaAFighter(obtenerPersonaje('juan')!),
      p2: fichaAFighter(obtenerPersonaje('thiago')!),
    });
    const flujo = { ...ESTADO_INICIAL, pantalla: 'pelea' as const };
    const partida = crearPartida(match);
    expect(climaPara({ flujo, pausado: false, partida })).toBe('normal');
    expect(climaPara({ flujo, pausado: true, partida })).toBe('bajo');
    const cine = { kind: 'xray' as const, attacker: 1 as const, tick: 1, length: 9 };
    const enXray = { ...partida, match: { ...match, cinematic: cine } };
    expect(climaPara({ flujo, pausado: false, partida: enXray })).toBeNull();
    expect(climaPara({ flujo: ESTADO_INICIAL, pausado: false, partida: null })).toBe('normal');
  });
});

describe('sin WebAudio', () => {
  it('los efectos no rompen el juego', () => {
    expect(() => {
      sonarEfecto('golpe');
      sonarEfecto('no existe');
      sonarEvento({ index: 0, tick: 0, round: 1, player: 1, target: 2, type: 'hit' });
    }).not.toThrow();
  });
  it('se calla cuando el final trae su propio tema, y vuelve al terminar la escena', () => {
    const flujo = {
      ...ESTADO_INICIAL,
      pantalla: 'victoria' as const,
      p1: 'juan',
      p2: 'mateo',
      ganador: 2 as const,
    };
    const desde = TICKS_CARTEL + obtenerPersonaje('mateo')!.final.guion!.callaMusicaDesde!;
    const en = (tickVictoria: number, mas = {}) =>
      climaPara({ flujo: { ...flujo, ...mas }, pausado: false, partida: null, tickVictoria });
    expect(en(desde - 1)).toBe('normal');
    expect(en(desde)).toBeNull();
    expect(en(desde, { escenaTerminada: true })).toBe('normal');
    // Si gana Juan, su final no trae música.
    expect(en(desde, { ganador: 1 })).toBe('normal');
  });
});
