/** Rounds y tiempo: lo que se ofrece, cómo llega al motor y qué se ve. */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { obtenerPersonaje } from '../characters/registro';
import { NEUTRAL_INPUT, TICKS_PER_SECOND } from '../engine/types';
import { step } from '../engine/match';
import { partidaDeEquipos } from '../online/equipos';
import { partidaDe } from '../online/registro';
import { obtenerEscenario } from '../stages/registro';
import { ESTADO_INICIAL, siguiente } from './flujo';
import { Hud } from './HudPelea';
import { sinReloj } from './hud';
import {
  cambiarOpcion,
  detalleTiempo,
  leerOpciones,
  OPCIONES_DE_SIEMPRE,
  resumen,
  segundosDeRound,
} from './opciones';
import type { OpcionesDePelea } from './opciones';
import { opcionesDePartida } from './practica';
import { SelectorMapa } from './SelectorMapa';
import { useGameStore } from './store';

// Al dibujar sin navegador, zustand usa el estado inicial: acá hace falta el de ahora.
useGameStore.subscribe((s) => Object.assign(useGameStore.getInitialState(), s));
const [juan, thiago] = [obtenerPersonaje('juan')!, obtenerPersonaje('thiago')!];
const ver = (que: React.ReactElement) =>
  renderToStaticMarkup(que)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

beforeEach(() => vi.stubGlobal('navigator', { getGamepads: () => [] }));
afterEach(() => {
  useGameStore.getState().reiniciar();
  vi.unstubAllGlobals();
});

const LIBRE: OpcionesDePelea = { rounds: 'cinco', tiempo: 'libre' };
const DOS_CONTRA_DOS = [
  ['juan', 'mateo'],
  ['thiago', 'workill'],
] as const;

describe('lo elegido llega al motor', () => {
  it('sin tocar nada, uno contra uno es como siempre: al mejor de tres y 99 segundos', () => {
    const { match } = partidaDe('juan', 'thiago', 'oficina');
    expect(match).toMatchObject({ roundsToWin: 2, roundTicksLimit: 99 * TICKS_PER_SECOND });
  });
  it('por equipos también es al mejor de tres, con más tiempo', () => {
    const { match } = partidaDeEquipos(DOS_CONTRA_DOS, 'oficina');
    expect(match).toMatchObject({ roundsToWin: 2, roundTicksLimit: 180 * TICKS_PER_SECOND });
  });
  it.each(['clasica', '3d'] as const)('%s: rounds y sin límite de tiempo', (estilo) => {
    for (const { match } of [
      partidaDe('juan', 'thiago', 'oficina', estilo, LIBRE),
      partidaDeEquipos(DOS_CONTRA_DOS, 'oficina', estilo, LIBRE),
    ]) {
      expect(match.roundsToWin).toBe(3);
      expect(sinReloj(match)).toBe(true);
    }
  });
  it('sin límite, el round no termina por tiempo', () => {
    let { match } = partidaDe('juan', 'thiago', 'oficina', 'clasica', LIBRE);
    for (let i = 0; i < 200 * TICKS_PER_SECOND; i++)
      match = step(match, NEUTRAL_INPUT, NEUTRAL_INPUT);
    expect(match).toMatchObject({ phase: 'fighting', round: 1 });
  });
  it('la práctica no se entera', () => {
    const oficina = obtenerEscenario('oficina')!;
    const corta = { rounds: 'uno', tiempo: 'corto' } as const;
    expect(opcionesDePartida(oficina, true, 'clasica', corta)).toEqual(
      opcionesDePartida(oficina, true),
    );
  });
  it('a un solo round, un empate termina la pelea', () => {
    const { match } = partidaDe('juan', 'juan', 'oficina', 'clasica', {
      rounds: 'uno',
      tiempo: 'corto',
    });
    let m = match;
    for (let i = 0; i < 61 * TICKS_PER_SECOND; i++) m = step(m, NEUTRAL_INPUT, NEUTRAL_INPUT);
    expect(m).toMatchObject({ phase: 'match_over', winner: 0, method: 'draw' });
  });
});

describe('elegir', () => {
  it('se elige en el menú o con el mapa, y se conserva hasta la revancha y al volver', () => {
    const e = siguiente(ESTADO_INICIAL, { tipo: 'opciones', valor: LIBRE });
    expect(e.opciones).toEqual(LIBRE);
    expect(siguiente(e, { tipo: 'opciones', valor: { ...LIBRE } })).toBe(e);
    expect(siguiente({ ...e, pantalla: 'seleccion' }, { tipo: 'volver' }).opciones).toEqual(LIBRE);
    const pelea = { ...e, pantalla: 'pelea' } as const;
    expect(siguiente(pelea, { tipo: 'opciones', valor: OPCIONES_DE_SIEMPRE })).toBe(pelea);
    const fin = { ...e, pantalla: 'victoria', escenaTerminada: true } as const;
    expect(siguiente(fin, { tipo: 'revancha' }).opciones).toEqual(LIBRE);
    expect(siguiente(fin, { tipo: 'elegirPersonaje' }).opciones).toEqual(LIBRE);
  });
  it('izquierda y derecha dan la vuelta sin tocar el otro renglón', () => {
    let o = OPCIONES_DE_SIEMPRE;
    o = cambiarOpcion(o, 'tiempo', 1);
    o = cambiarOpcion(o, 'tiempo', 1);
    expect(o).toEqual({ rounds: 'tres', tiempo: 'libre' });
    expect(cambiarOpcion(o, 'tiempo', 1).tiempo).toBe('corto');
    expect(cambiarOpcion({ ...o, rounds: 'uno' }, 'rounds', -1)).toEqual(LIBRE);
  });
  it('lo que llega de afuera se revisa', () => {
    expect(leerOpciones({ ...LIBRE, otra: 1 })).toEqual(LIBRE);
    for (const x of [null, 'tres', {}, { rounds: 'tres' }, { rounds: 3, tiempo: 'libre' }])
      expect(leerOpciones(x)).toBeNull();
    expect(leerOpciones({ rounds: 'toString', tiempo: 'libre' })).toBeNull();
  });
  it('los textos dicen lo que va a pasar', () => {
    expect([2, 3, 4, 6].map((n) => segundosDeRound('normal', n))).toEqual([99, 120, 180, 300]);
    expect(resumen(OPCIONES_DE_SIEMPRE)).toBe('Mejor de 3 · 99 s');
    expect(resumen({ rounds: 'uno', tiempo: 'libre' }, 4)).toBe('Un round · sin límite');
    expect(detalleTiempo('largo', 4)).toBe('360 segundos por round');
  });
});

describe('en pantalla', () => {
  it('sin límite, el reloj es un infinito', () => {
    const partida = partidaDe('juan', 'thiago', 'oficina', 'clasica', LIBRE);
    useGameStore.setState({ partida });
    const hud = renderToStaticMarkup(<Hud p1={juan} p2={thiago} />);
    expect(hud).toContain('∞');
    expect(hud).not.toContain('PRÁCTICA');
    useGameStore.setState({ partida: partidaDe('juan', 'thiago', 'oficina') });
    expect(ver(<Hud p1={juan} p2={thiago} />)).toContain('99');
  });
  it('en el mapa se ve lo elegido; el que mira no lo puede tocar y en práctica no está', () => {
    const base = { ...ESTADO_INICIAL, pantalla: 'mapa', p1: 'juan', p2: 'thiago' } as const;
    const mapa = (mas: object) => {
      useGameStore.setState({ flujo: { ...base, opciones: LIBRE, ...mas } });
      return renderToStaticMarkup(<SelectorMapa p1={juan} p2={thiago} />);
    };
    expect(mapa({ modo: 'versus' })).toMatch(/Mejor de 5 · sin límite.*Opciones/);
    const invitado = mapa({ modo: 'online', yo: 2 });
    expect(invitado).toMatch(/class="mapa-reglas"[^>]*disabled/);
    expect(invitado).not.toContain('Opciones');
    expect(mapa({ modo: 'practica' })).not.toContain('mapa-reglas');
  });
});
