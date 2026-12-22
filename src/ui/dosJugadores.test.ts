/** Modo de a dos (issue #32): controles separados, joysticks y flujo. */
import { describe, expect, it } from 'vitest';
import { NEUTRAL_INPUT } from '../engine/types';
import type { InputFrame } from '../engine/types';
import { AYUDA_DE_A_DOS, etiquetaDe, mapaDe, teclasXray } from './controles';
import { ESTADO_INICIAL, ropaAlternativa, siguiente } from './flujo';
import { crearLectorDeMandos, leerMando } from './mandos';
import type { EstadoMando } from './mandos';
import { crearTeclado } from './teclado';
import { siguienteFoco } from './useMandoMenu';

const CAMPOS = Object.keys(NEUTRAL_INPUT) as (keyof InputFrame)[];

const mando = (apretados: readonly number[], axes: readonly number[] = [0, 0]): EstadoMando => ({
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: apretados.includes(i) })),
  axes,
});

describe('controles de a dos', () => {
  const j1 = mapaDe('dos', 1);
  const j2 = mapaDe('dos', 2);
  it('ninguna tecla es de los dos, y a ninguno le falta una acción', () => {
    const teclas = (m: typeof j1) => Object.keys(m).filter((k) => !k.startsWith('Mando:'));
    expect(teclas(j1).filter((k) => teclas(j2).includes(k))).toEqual([]);
    for (const mapa of [j1, j2])
      for (const campo of CAMPOS) expect(teclas(mapa).some((k) => mapa[k] === campo)).toBe(true);
  });
  it('cada teclado escucha solo lo suyo', () => {
    const a = crearTeclado(j1);
    const b = crearTeclado(j2);
    for (const t of [a, b]) ['KeyD', 'KeyF', 'ArrowLeft', 'KeyU'].forEach((k) => t.abajo(k));
    expect(a.input()).toEqual({ ...NEUTRAL_INPUT, right: true, punchLight: true });
    expect(b.input()).toEqual({ ...NEUTRAL_INPUT, left: true, kickLight: true });
  });
  it('contra la CPU quedan las teclas de siempre', () => {
    const t = crearTeclado(mapaDe('versus', 1));
    t.abajo('KeyJ');
    expect(t.input().punchLight).toBe(true);
  });
  it('las etiquetas y el cartel de X-ray son los de cada jugador', () => {
    expect([etiquetaDe('dos', 1, 'x'), etiquetaDe('dos', 2, 'x')]).toEqual(['J1', 'J2']);
    expect(etiquetaDe('versus', 2, 'Normal')).toBe('CPU · NORMAL');
    expect(etiquetaDe('practica', 2, 'Normal')).toBe('MUÑECO');
    const fila = AYUDA_DE_A_DOS.find(([a]) => a === 'X-ray')!;
    expect(fila[1]).toContain(teclasXray('dos', 1));
    expect(fila[2]).toContain(teclasXray('dos', 2));
  });
});

describe('joysticks', () => {
  it('lee cruceta, stick con zona muerta y botones; el gatillo hace el X-ray', () => {
    expect(leerMando(mando([14, 2]))).toEqual(new Set(['left', 'punchLight']));
    expect(leerMando(mando([], [0.9, 0.7]))).toEqual(new Set(['right', 'down']));
    expect(leerMando(mando([], [0.3, -0.2]))).toEqual(new Set());
    expect(leerMando(mando([7]))).toEqual(new Set(['punchHeavy', 'kickHeavy']));
  });
  it('el primero es de J1 y el segundo de J2', () => {
    const a = crearTeclado(mapaDe('dos', 1));
    const b = crearTeclado(mapaDe('dos', 2));
    const leer = crearLectorDeMandos([a, b]);
    leer([mando([2]), mando([15])]);
    expect(a.input()).toEqual({ ...NEUTRAL_INPUT, punchLight: true });
    expect(b.input()).toEqual({ ...NEUTRAL_INPUT, right: true });
  });
  it('si se desconecta, suelta lo que tenía apretado', () => {
    const a = crearTeclado(mapaDe('versus', 1));
    const leer = crearLectorDeMandos([a]);
    leer([mando([15])]);
    expect(a.input().right).toBe(true);
    leer([]);
    expect(a.input()).toEqual(NEUTRAL_INPUT);
  });
  it('el foco de los menús da la vuelta y arranca en el primero', () => {
    expect(siguienteFoco(-1, 4, 1)).toBe(0);
    expect(siguienteFoco(3, 4, 1)).toBe(0);
    expect(siguienteFoco(0, 4, -1)).toBe(3);
    expect(siguienteFoco(-1, 0, 1)).toBe(-1);
  });
});

describe('flujo de a dos', () => {
  it('menú → selección → intro, y la revancha y elegir personaje conservan el modo', () => {
    let e = siguiente(ESTADO_INICIAL, { tipo: 'dosJugadores' });
    expect(e).toMatchObject({ pantalla: 'seleccion', modo: 'dos' });
    e = siguiente(e, { tipo: 'elegir', p1: 'juan', p2: 'juan' });
    expect(e).toMatchObject({ pantalla: 'intro', p1: 'juan', p2: 'juan' });
    e = siguiente(e, { tipo: 'introTerminada' });
    e = siguiente(e, { tipo: 'finPartida', ganador: 2 });
    e = siguiente(e, { tipo: 'victoriaTerminada' });
    expect(siguiente(e, { tipo: 'revancha' })).toMatchObject({ pantalla: 'pelea', modo: 'dos' });
    expect(siguiente(e, { tipo: 'elegirPersonaje' })).toMatchObject({ modo: 'dos' });
  });
  it('con el mismo personaje, el segundo va con otro color', () => {
    const f = { id: 'a', colores: { primario: '#6b4428', acento: '#4cc9f0' } };
    expect(ropaAlternativa(f).colores.primario).toBe('#2a6f84');
    expect(f.colores.primario).toBe('#6b4428');
    expect(ropaAlternativa({ colores: { primario: '#111111' } }).colores.primario).toMatch(
      /^#[0-9a-f]{6}$/,
    );
  });
});
