import { describe, expect, it } from 'vitest';
import { ESTADO_INICIAL } from '../ui/flujo';
import { crearPartida } from '../ui/partida';
import { temaPara } from '../ui/useMusica';
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { createMatch } from '../engine/match';
import { sonarEfecto, sonarEvento } from './blips';
import { VOLUMEN_INICIAL, leerVolumenes } from './mezcla';
import { golpeEn, temaDePelea } from './musica';

describe('volumen guardado', () => {
  it('lee lo guardado y lo acota entre 0 y 1', () => {
    expect(leerVolumenes('{"musica":0.2,"efectos":7}')).toEqual({ musica: 0.2, efectos: 1 });
  });
  it('con algo roto o vacío vuelve al inicial', () => {
    for (const t of [null, '', 'hola', 'null', '{"musica":"fuerte"}'])
      expect(leerVolumenes(t)).toEqual(VOLUMEN_INICIAL);
  });
});

describe('música', () => {
  it('se acelera con poco tiempo o poca vida', () => {
    expect(temaDePelea(60, 100, 80)).toBe('pelea');
    expect(temaDePelea(15, 100, 80)).toBe('tension');
    expect(temaDePelea(60, 100, 20)).toBe('tension');
  });
  it('el riff se repite cada cuatro compases y el menú no tiene redoblante', () => {
    for (let n = 0; n < 64; n++) {
      expect(golpeEn('pelea', n + 64)).toEqual(golpeEn('pelea', n));
      expect(golpeEn('menu', n).caja).toBe(false);
    }
    expect(golpeEn('pelea', 4).caja).toBe(true);
    expect(golpeEn('pelea', 0)).toMatchObject({ bombo: true, bajo: 0 });
  });
  it('se calla en pausa y en el X-ray, y vuelve al menú fuera de la pelea', () => {
    const match = createMatch({
      p1: fichaAFighter(obtenerPersonaje('juan')!),
      p2: fichaAFighter(obtenerPersonaje('thiago')!),
    });
    const flujo = { ...ESTADO_INICIAL, pantalla: 'pelea' as const };
    const partida = crearPartida(match);
    expect(temaPara({ flujo, pausado: false, partida })).toBe('pelea');
    expect(temaPara({ flujo, pausado: true, partida })).toBeNull();
    const cine = { kind: 'xray' as const, attacker: 1 as const, tick: 1, length: 9 };
    const enXray = { ...partida, match: { ...match, cinematic: cine } };
    expect(temaPara({ flujo, pausado: false, partida: enXray })).toBeNull();
    expect(temaPara({ flujo: ESTADO_INICIAL, pausado: false, partida: null })).toBe('menu');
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
});
