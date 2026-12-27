/** Modo de a dos (issue #32): controles separados, joysticks y flujo. */
import { afterEach, describe, expect, it } from 'vitest';
import { NEUTRAL_INPUT } from '../engine/types';
import type { InputFrame } from '../engine/types';
import {
  aparatoDe,
  ayudaDeADos,
  etiquetaDe,
  mapaDe,
  repartirMandos,
  teclasXray,
} from './controles';
import { ESTADO_INICIAL, ropaAlternativa, siguiente } from './flujo';
import {
  botonesDe,
  crearLectorDeMandos,
  guardarBotones,
  leerMando,
  leerMenu,
  leerPropios,
  nombreDeMando,
  nombresDe,
} from './mandos';
import type { Botones, EstadoMando } from './mandos';
import { crearTeclado } from './teclado';
import { useGameStore } from './store';
import { siguienteFoco } from './useMandoMenu';
import { sincronizarMandos, useMandos } from './useMandos';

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
    const fila = ayudaDeADos(0, false, nombresDe(undefined)).filas.find(([a]) => a === 'X-ray')!;
    expect(fila[1]).toContain(teclasXray('dos', 1));
    expect(fila[2]).toContain(teclasXray('dos', 2));
  });
});

describe('joysticks', () => {
  it('lee cruceta, stick con zona muerta y botones; el gatillo hace el X-ray', () => {
    expect(leerMando(mando([14, 2]))).toEqual(new Set(['left', 'punchLight']));
    expect(leerMando(mando([], [0.9, 0.7]))).toEqual(new Set(['right', 'down']));
    expect(leerMando(mando([], [0.3, -0.2]))).toEqual(new Set());
    // Pelea 3D: el derecho, para los costados.
    expect(leerMando(mando([], [0, 0, 0, -0.9]))).toEqual(new Set(['sideIn']));
    expect(leerMando(mando([], [0, 0, 0.9, 0.9]))).toEqual(new Set(['sideOut']));
    expect(leerMando(mando([7]))).toEqual(new Set(['punchHeavy', 'kickHeavy']));
  });
  it('el primero es de J1 y el segundo de J2', () => {
    const a = crearTeclado(mapaDe('dos', 1));
    const b = crearTeclado(mapaDe('dos', 2));
    const leer = crearLectorDeMandos([a, b]);
    leer(repartirMandos('dos', [mando([2]), mando([15])], false));
    expect(a.input()).toEqual({ ...NEUTRAL_INPUT, punchLight: true });
    expect(b.input()).toEqual({ ...NEUTRAL_INPUT, right: true });
  });
  it('si se desconecta, suelta lo que tenía apretado', () => {
    const a = crearTeclado(mapaDe('versus', 1));
    const leer = crearLectorDeMandos([a]);
    leer([[mando([15])]]);
    expect(a.input().right).toBe(true);
    leer([[]]);
    expect(a.input()).toEqual(NEUTRAL_INPUT);
  });
  it('el foco de los menús da la vuelta y arranca en el primero', () => {
    expect(siguienteFoco(-1, 4, 1)).toBe(0);
    expect(siguienteFoco(3, 4, 1)).toBe(0);
    expect(siguienteFoco(0, 4, -1)).toBe(3);
    expect(siguienteFoco(-1, 0, 1)).toBe(-1);
  });
});

describe('uno con joystick y el otro con teclado', () => {
  const jugar = (cambiado: boolean) => {
    const teclados = ([1, 2] as const).map((j) => crearTeclado(mapaDe('dos', j, 1, cambiado)));
    const leer = crearLectorDeMandos(teclados);
    return {
      teclas: (...codes: string[]) => codes.forEach((c) => teclados.forEach((t) => t.abajo(c))),
      mandos: (...m: EstadoMando[]) => leer(repartirMandos('dos', m, cambiado)),
      entradas: () => teclados.map((t) => t.input()),
    };
  };

  it('J1 usa el joystick y J2 el teclado de siempre, sin mezclarse', () => {
    const p = jugar(false);
    // Las mismas teclas que contra la CPU.
    p.teclas('KeyD', 'KeyJ', 'KeyL');
    p.mandos(mando([14, 3]));
    expect(p.entradas()).toEqual([
      { ...NEUTRAL_INPUT, left: true, punchHeavy: true },
      { ...NEUTRAL_INPUT, right: true, punchLight: true, block: true },
    ]);
  });
  it('se pueden cambiar de lado', () => {
    const p = jugar(true);
    p.teclas('KeyU');
    p.mandos(mando([5]));
    expect(p.entradas()).toEqual([
      { ...NEUTRAL_INPUT, kickLight: true },
      { ...NEUTRAL_INPUT, block: true },
    ]);
  });
  it('al del teclado no le falta ninguna acción', () => {
    const teclas = mapaDe('dos', 2, 1);
    for (const campo of CAMPOS) expect(Object.values(teclas)).toContain(campo);
    expect(teclas).toEqual(expect.not.objectContaining({ ArrowLeft: 'left' }));
  });
  it('cada uno ve con qué juega y cómo tira el X-ray', () => {
    const con = (cuantos: number, cambiado: boolean) =>
      ([1, 2] as const).map((j) => aparatoDe('dos', j, cuantos, cambiado));
    expect(con(0, false)).toEqual(['teclado', 'teclado']);
    expect(con(1, false)).toEqual(['mando', 'teclado']);
    expect(con(1, true)).toEqual(['teclado', 'mando']);
    expect(con(2, false)).toEqual(['mando', 'mando']);
    expect(aparatoDe('versus', 1, 1, false)).toBe('ambos');
    expect(teclasXray('dos', 1, 'mando', 'R2', 1)).toBe('R2');
    // El del teclado usa K + I aunque sea J1.
    expect(teclasXray('dos', 1, 'teclado', 'RT', 1)).toBe('K + I');
    expect(teclasXray('versus', 1, 'ambos', 'RT', 1)).toBe('K + I o RT');
    const ayuda = ayudaDeADos(1, true, nombresDe(undefined));
    expect(ayuda.columnas).toEqual(['J1 · Teclado', 'J2 · Joystick']);
    expect(ayuda.filas.find(([a]) => a === 'X-ray')).toEqual(['X-ray', 'K + I', 'RT']);
  });
  it('contra la CPU sirve cualquiera de los enchufados', () => {
    const t = crearTeclado(mapaDe('versus', 1));
    crearLectorDeMandos([t])(repartirMandos('versus', [mando([]), mando([2])], true));
    expect(t.input().punchLight).toBe(true);
  });
  it('enchufarlo en plena pelea cambia las teclas y suelta lo que había', () => {
    const t = crearTeclado(mapaDe('dos', 2));
    t.abajo('ArrowLeft');
    t.fijarMapa(mapaDe('dos', 2, 1));
    expect(t.input()).toEqual(NEUTRAL_INPUT);
    t.abajo('KeyA');
    expect(t.input().left).toBe(true);
  });
  it('el botón que sacó la pausa no pega, pero la dirección sigue', () => {
    const t = crearTeclado(mapaDe('versus', 1));
    const leer = crearLectorDeMandos([t]);
    leer([[mando([0, 15])]]);
    t.soltarBotones();
    leer([[mando([0, 15])]]);
    expect(t.input()).toEqual({ ...NEUTRAL_INPUT, right: true });
    leer([[mando([])]]);
    leer([[mando([0])]]);
    expect(t.input().kickLight).toBe(true);
  });
});

describe('cualquier joystick', () => {
  const generico = (
    apretados: readonly number[],
    axes: readonly number[] = [0, 0],
  ): EstadoMando => ({
    ...mando(apretados, axes),
    id: 'USB Gamepad (Vendor: 0079 Product: 0006)',
    mapping: '',
  });
  afterEach(() => guardarBotones(generico([]).id!, null));

  it('en un genérico los cuatro de la derecha caen donde tienen que caer', () => {
    // 1 △, 2 ○, 3 ✕, 4 □.
    const accion = (i: number) => [...leerMando(generico([i]))];
    expect([3, 0, 2, 1].map(accion)).toEqual([
      ['punchLight'],
      ['punchHeavy'],
      ['kickLight'],
      ['kickHeavy'],
    ]);
    expect([...leerMenu(generico([2]))]).toEqual(['elegir']);
    expect(nombresDe(generico([])).punchLight).toBe('Botón 4');
  });
  it('su cruceta anda venga como venga', () => {
    // Un solo eje: -1 es arriba y gira; suelta queda fuera de rango.
    const eje = (v: number) => [0, 0, 0, 0, 0, 0, 0, 0, 0, v];
    const lados = (axes: readonly number[]) => [...leerMando(generico([], axes))].sort();
    expect(lados(eje(-1))).toEqual(['up']);
    expect(lados(eje(-3 / 7))).toEqual(['right']);
    expect(lados(eje(-1 / 7))).toEqual(['down', 'right']);
    expect(lados(eje(1 / 7))).toEqual(['down']);
    expect(lados(eje(5 / 7))).toEqual(['left']);
    for (const suelta of [9 / 7, 3.28, 0, 0.004]) expect(lados(eje(suelta))).toEqual([]);
    // Dos ejes aparte, como en Linux.
    expect(lados([0, 0, 0, 0, 0, 0, -1, 1])).toEqual(['down', 'left']);
    // Los ejes de más de uno estándar no son una cruceta.
    expect([...leerMando(mando([], eje(-1)))]).toEqual([]);
  });
  it('los botones se pueden poner a gusto, por modelo', () => {
    const b: Botones = { ...botonesDe(generico([])), punchLight: 5, block: 3 };
    guardarBotones(generico([]).id!, b);
    expect([...leerMando(generico([5]))]).toEqual(['punchLight']);
    expect([...leerMando(generico([3]))]).toEqual(['block']);
    expect([...leerMando(mando([5]))]).toEqual(['block']);
    guardarBotones(generico([]).id!, null);
    expect([...leerMando(generico([3]))]).toEqual(['punchLight']);
  });
  it('lo guardado que no se entiende se ignora', () => {
    expect(leerPropios(null)).toEqual({});
    expect(leerPropios('no es json')).toEqual({});
    expect(leerPropios('{"a":{"punchLight":2},"b":null}')).toEqual({});
  });
  it('los nombres son los que tiene impresos', () => {
    const con = (id: string) => nombresDe({ ...mando([]), id, mapping: 'standard' }).punchLight;
    expect(con('Xbox 360 Controller (XInput STANDARD GAMEPAD)')).toBe('X');
    expect(con('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)')).toBe('□');
    expect(con('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe('Y');
    expect(nombreDeMando('Xbox 360 Controller (XInput STANDARD GAMEPAD)')).toBe(
      'Xbox 360 Controller',
    );
    expect(nombreDeMando('045e-028e-Microsoft X-Box 360 pad')).toBe('Microsoft X-Box 360 pad');
  });
  it('un temblor del stick no cuenta como dos toques, y para saltar hay que subirlo bien', () => {
    const lee = (x: number, y: number, antes: readonly string[]) => [
      ...leerMando(mando([], [x, y]), new Set(antes)),
    ];
    expect(lee(0.45, 0, [])).toEqual([]);
    expect(lee(0.45, 0, ['right'])).toEqual(['right']);
    expect(lee(0.3, 0, ['right'])).toEqual([]);
    expect(lee(0.8, -0.55, [])).toEqual(['right']);
    expect(lee(0.7, -0.7, [])).toEqual(['right', 'up']);
  });
});

describe('enchufar y desenchufar', () => {
  afterEach(() => {
    useGameStore.getState().reiniciar();
    useMandos.setState({ lista: [], aviso: null });
  });
  it('avisa, y si se va en plena pelea la pausa', () => {
    const uno = { ...mando([]), id: 'uno' };
    sincronizarMandos([uno]);
    expect(useMandos.getState().aviso?.texto).toBe('Joystick conectado');
    const n = useMandos.getState().aviso?.n;
    sincronizarMandos([{ ...uno }]);
    expect(useMandos.getState().aviso?.n).toBe(n);
    // En el menú no hay nada que pausar.
    sincronizarMandos([]);
    expect(useGameStore.getState().pausado).toBe(false);
    sincronizarMandos([uno]);
    const { despachar } = useGameStore.getState();
    despachar({ tipo: 'practicar' });
    despachar({ tipo: 'elegir', p1: 'juan', p2: 'thiago' });
    expect(useGameStore.getState().flujo.pantalla).toBe('pelea');
    sincronizarMandos([]);
    expect(useGameStore.getState().pausado).toBe(true);
    expect(useMandos.getState().aviso?.texto).toBe('Se desconectó el joystick');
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
