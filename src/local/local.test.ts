/** Varios en la misma compu: quién entra con qué, y cómo se reparte la pantalla. */
import { PerspectiveCamera, Scene, DirectionalLight, Clock } from 'three';
import type { WebGLRenderer } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as bardo from '../bardo/controles';
import * as carreras from '../carreras/controles';
import * as tanques from '../tanques/controles';
import type { EstadoMando } from '../ui/mandos';
import {
  FLECHAS,
  WASD,
  crearOido,
  fuentesDe,
  ladoDe,
  pedidoDeTecla,
  sinControl,
  tecladoLibre,
} from './controles';
import { acomodarLuces, devolver, dibujar } from './dibujar';
import { NIVELES_DIVIDIDA, fovPara, nivelInicial, recuadrosDe } from './division';
import { crearReemplazo } from './entradas';
import { estanListos, fuentes, jugadorDe, rellenoDe, useLocal } from './estado';
import type { Reglas } from './estado';
import { elegirCon, nombreDelControl } from './nombres';
import { hayQuePausar } from './pausa';
import type { Division } from './porVista';

const mando = (index: number, apretados: number[] = [], que = {}): EstadoMando => ({
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: apretados.includes(i) })),
  axes: [0, 0, 0, 0],
  mapping: 'standard',
  id: 'Xbox (045e)',
  index,
  ...que,
});
const celular = (id: string, apretados: number[] = [], cortado = false): EstadoMando =>
  mando(9, apretados, { id, clave: `celular:${id}`, celular: { 0: 'Salto' }, cortado });
const [A, B] = [0, 1];

beforeEach(() => {
  useLocal.setState({ jugadores: [], hasta: 4, armando: false, jugando: false });
  vi.unstubAllGlobals();
});

describe('de quién es cada control', () => {
  it('uno solo tiene el teclado entero; dos se lo reparten', () => {
    expect(ladoDe([FLECHAS, 'joystick:0'], FLECHAS)).toBe('entero');
    expect(ladoDe([FLECHAS, WASD], FLECHAS)).toBe('derecha');
    expect(ladoDe([FLECHAS, WASD], WASD)).toBe('izquierda');
    expect(ladoDe([FLECHAS, 'joystick:0'], 'joystick:0')).toBeNull();
    expect(tecladoLibre(['joystick:0', WASD])).toBe(FLECHAS);
    expect(tecladoLibre([WASD, FLECHAS])).toBeNull();
  });

  it('cada uno lee solo del suyo, y el que se quedó sin control, de ninguno', () => {
    const [uno, ana] = [mando(1), celular('ana')];
    const controles = ['celular:ana', WASD, 'joystick:1', 'joystick:0'];
    expect(fuentesDe(controles, [uno, ana])).toEqual([
      { lado: null, mandos: [ana] },
      { lado: 'entero', mandos: [] },
      { lado: null, mandos: [uno] },
      null,
    ]);
    expect(sinControl(controles, [uno, ana])).toEqual([3]);
    // El celular cortado guarda el lugar, pero no hay nadie apretando.
    expect(sinControl(controles, [uno, celular('ana', [], true)])).toEqual([0, 3]);
  });

  it.each([
    ['carreras', carreras.TECLADOS],
    ['tanques', tanques.TECLADOS],
    ['todos contra todos', bardo.TECLADOS],
  ])('ninguna tecla es de los dos en %s, y a los dos les alcanza para todo', (_, teclados) => {
    const izquierda = Object.keys(teclados.izquierda);
    const derecha = Object.keys(teclados.derecha);
    expect(izquierda.filter((t) => derecha.includes(t))).toEqual([]);
    const hacen = (mapa: object) => [...new Set(Object.values(mapa) as string[])].sort();
    expect(hacen(teclados.derecha)).toEqual(hacen(teclados.izquierda));
    // Las que nombran para entrar tienen que ser del mismo lado en el juego.
    for (const t of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) expect(izquierda).toContain(t);
    for (const t of ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'])
      expect(derecha).toContain(t);
  });
});

/** Una ventana de mentira, para apretar teclas. */
function ventana() {
  const oyen = new Map<string, (e: unknown) => void>();
  return {
    w: {
      addEventListener: (que: string, f: (e: unknown) => void) => oyen.set(que, f),
      removeEventListener: (que: string) => oyen.delete(que),
    } as unknown as Window,
    apretar: (...codes: string[]) => {
      for (const code of codes) oyen.get('keydown')!({ code, preventDefault: () => {} });
    },
  };
}
const DOS_EN_EL_TECLADO = fuentesDe([WASD, FLECHAS, 'joystick:0'], []);

describe('dos en el mismo teclado', () => {
  it('en las carreras', () => {
    const { w, apretar } = ventana();
    const c = carreras.engancharVolante(() => true, w, carreras.esDeAlguno);
    apretar('KeyW', 'KeyA', 'ArrowDown', 'KeyL', 'KeyF');
    const [j1, j2, j3] = c.leerTodos(DOS_EN_EL_TECLADO);
    expect(j1).toMatchObject({ acelera: true, frena: false, giro: 1, turbo: true, derrapa: false });
    expect(j2).toMatchObject({ acelera: false, frena: true, giro: 0, turbo: false, derrapa: true });
    expect(j3).toBeNull();
  });

  it('en los tanques, con teclas para girar la torreta', () => {
    const { w, apretar } = ventana();
    const c = tanques.engancharControles(() => true, w, tanques.esDeAlguno);
    apretar('KeyW', 'KeyQ', 'ArrowDown', 'KeyO', 'KeyL');
    const [j1, j2, j3] = c.leerTodos(DOS_EN_EL_TECLADO);
    expect(j1).toMatchObject({ avanza: 1, dispara: false });
    expect(j2).toMatchObject({ avanza: -1, dispara: true });
    expect(j1!.ojeaX).toBeGreaterThan(0);
    expect(j2!.ojeaX).toBeLessThan(0);
    expect(j3).toBeNull();
  });

  it('en el todos contra todos', () => {
    const { w, apretar } = ventana();
    const c = bardo.engancharControles(() => true, w);
    apretar('KeyF', 'ArrowLeft');
    const [j1, j2, j3] = c.leerTodos(DOS_EN_EL_TECLADO);
    expect(j1).not.toBe(0);
    expect(j2).not.toBe(0);
    expect(j1! & j2!).toBe(0);
    expect(j3).toBeNull();
  });

  it('con uno solo, las teclas del otro no se escuchan', () => {
    const { w, apretar } = ventana();
    const c = carreras.engancharVolante(() => true, w);
    apretar('Numpad0', 'KeyG');
    expect(c.leer()).toMatchObject({ derrapa: false, poder: false });
  });
});

const REGLAS: Reglas = {
  personajes: ['juan', 'thiago', 'mateo'],
  sinRepetir: true,
  relleno: [
    [0, 'solo ustedes'],
    [4, 'hasta 4'],
    [8, 'hasta 8'],
  ],
};
const pide = (control: string, orden: Parameters<typeof pedir>[1]) => pedir(control, orden);
const pedir = (
  control: string,
  orden: 'left' | 'right' | 'up' | 'down' | 'elegir' | 'volver' | 'pausa' | 'select',
) => useLocal.getState().atender({ control, orden }, REGLAS);
const quienes = () => useLocal.getState().jugadores.map((j) => j.personaje);

describe('entrar y salir', () => {
  it('cada uno entra con su control, avisa que está listo y arrancan', () => {
    pide(WASD, 'left');
    expect(quienes()).toEqual([]);
    pide(WASD, 'elegir');
    pide('celular:ana', 'elegir');
    expect(quienes()).toEqual(['juan', 'thiago']);
    pide(WASD, 'elegir');
    // Uno listo no alcanza.
    expect(pide(WASD, 'elegir')).toBeNull();
    pide('celular:ana', 'elegir');
    expect(estanListos(useLocal.getState().jugadores)).toBe(true);
    expect(pide('celular:ana', 'elegir')).toBe('empezar');
  });

  it('elige personaje sin repetir; ya listo no lo cambia', () => {
    pide(WASD, 'elegir');
    pide(FLECHAS, 'elegir');
    pide(WASD, 'right');
    expect(quienes()).toEqual(['mateo', 'thiago']);
    pide(FLECHAS, 'elegir');
    pide(FLECHAS, 'left');
    expect(quienes()).toEqual(['mateo', 'thiago']);
  });

  it('Volver primero saca el listo y después lo saca a uno; sin nadie, se va al menú', () => {
    pide(WASD, 'elegir');
    pide(WASD, 'elegir');
    pide(WASD, 'volver');
    expect(useLocal.getState().jugadores).toMatchObject([{ listo: false }]);
    // El que no entró no puede echar a los demás.
    expect(pide(FLECHAS, 'volver')).toBeNull();
    pide(WASD, 'volver');
    expect(quienes()).toEqual([]);
    expect(pide(WASD, 'volver')).toBe('volver');
  });

  it('entran hasta cuatro', () => {
    for (let i = 0; i < 6; i++) pide(`joystick:${i}`, 'elegir');
    expect(quienes()).toHaveLength(4);
  });

  it('arriba y abajo cambian con cuántos se completa', () => {
    pide(WASD, 'elegir');
    pide(WASD, 'up');
    expect(useLocal.getState().hasta).toBe(8);
    pide(WASD, 'up');
    expect(useLocal.getState().hasta).toBe(0);
    expect(rellenoDe(REGLAS, 6)).toBe(8);
    expect(rellenoDe(REGLAS, 99)).toBe(8);
  });

  it('al pasar a otro juego siguen los mismos, con lo que no vale corregido', () => {
    useLocal.setState({
      jugadores: ['juan', 'juan', 'uno que no está'].map((personaje, i) => ({
        ...{ control: `joystick:${i}`, personaje, listo: true },
      })),
    });
    useLocal.getState().preparar(REGLAS);
    const { jugadores } = useLocal.getState();
    expect(quienes()).toEqual(['juan', 'thiago', 'mateo']);
    expect(jugadores.some((j) => j.listo)).toBe(false);
  });

  it('las teclas de entrar son las que dice la pantalla', () => {
    expect(pedidoDeTecla('Space')).toEqual({ control: WASD, orden: 'elegir' });
    expect(pedidoDeTecla('Enter')).toEqual({ control: FLECHAS, orden: 'elegir' });
    expect(pedidoDeTecla('KeyP')).toBeNull();
    expect(elegirCon(WASD, [])).toBe('Espacio');
    expect(elegirCon('joystick:0', [mando(0)])).toBe('A');
    expect(elegirCon('celular:ana', [celular('ana')])).toBe('Elegir');
  });

  it('dice con qué juega cada uno', () => {
    const todos = [WASD, FLECHAS, 'celular:ana', 'joystick:0'];
    const mandos = [celular('ana')];
    expect(todos.map((c) => nombreDelControl(c, todos, mandos))).toEqual([
      'Teclado: WASD',
      'Teclado: flechas',
      'ana',
      'Se desconectó',
    ]);
    expect(nombreDelControl(WASD, [WASD], mandos)).toBe('Teclado');
  });
});

describe('el oído', () => {
  it('avisa una vez por toque, y el botón que despertó al joystick no cuenta', () => {
    const oir = crearOido();
    expect(oir([mando(0, [A])], [])).toEqual([]);
    expect(oir([mando(0)], [])).toEqual([]);
    expect(oir([mando(0, [A])], [])).toEqual([{ control: 'joystick:0', orden: 'elegir' }]);
    expect(oir([mando(0, [A])], [])).toEqual([]);
  });

  it('el joystick que el navegador ve dos veces entra una sola', () => {
    const oir = crearOido();
    oir([mando(0), mando(1), celular('ana')], []);
    const pedidos = oir([mando(0, [A]), mando(1, [A]), celular('ana', [A])], []);
    expect(pedidos.map((p) => p.control)).toEqual(['joystick:0', 'celular:ana']);
  });

  it('dos que ya juegan pueden apretar lo mismo a la vez', () => {
    const oir = crearOido();
    oir([mando(0), mando(1)], ['joystick:0', 'joystick:1']);
    expect(oir([mando(0, [B]), mando(1, [B])], ['joystick:0', 'joystick:1'])).toHaveLength(2);
  });
});

describe('cuando se va un control', () => {
  const jugando = (...controles: string[]) =>
    useLocal.setState({
      jugando: true,
      jugadores: controles.map((control) => ({ control, personaje: 'juan', listo: true })),
    });

  it('pausa solo si era de alguno, y una vez', () => {
    jugando('joystick:0', 'celular:ana');
    const [uno, otro, ana] = [mando(0), mando(1), celular('ana')];
    expect(hayQuePausar(2, [uno, ana], [uno, otro, ana])).toBe(false);
    expect(hayQuePausar(2, [ana], [uno, ana])).toBe(true);
    expect(hayQuePausar(2, [uno, celular('ana', [], true)], [uno, ana])).toBe(true);
    // Ya faltaba: que se vaya otro que nadie usa no vuelve a pausar.
    expect(hayQuePausar(2, [ana], [otro, ana])).toBe(false);
    expect(hayQuePausar(1, [uno], [uno, ana])).toBe(true);
  });

  it('otro que esté libre toma el lugar apretando Elegir', () => {
    const mandos = { hay: [mando(1), mando(2)] };
    vi.stubGlobal('navigator', {
      getGamepads: () => mandos.hay.map((m) => ({ ...m, connected: true })),
    });
    jugando('joystick:0', 'joystick:1');
    expect(fuentes(2)[0]).toBeNull();
    const reemplazar = crearReemplazo();
    reemplazar();
    // El que ya juega no se muda.
    mandos.hay = [mando(1, [A]), mando(2)];
    reemplazar();
    expect(fuentes(2)[0]).toBeNull();
    mandos.hay = [mando(1), mando(2, [A])];
    reemplazar();
    expect(useLocal.getState().jugadores.map((j) => j.control)).toEqual([
      'joystick:2',
      'joystick:1',
    ]);
    expect([jugadorDe('joystick:2'), jugadorDe('joystick:0')]).toEqual([0, null]);
  });
});

describe('la pantalla dividida', () => {
  it.each([2, 3, 4])('entre %i la llenan entera, sin pisarse', (n) => {
    for (const forma of ['filas', 'columnas'] as const) {
      const partes = recuadrosDe(n, forma);
      expect(partes).toHaveLength(n);
      expect(partes.reduce((a, p) => a + p.w * p.h, 0)).toBeCloseTo(1);
      partes.forEach((p, i) =>
        partes.slice(i + 1).forEach((q) => {
          const ancho = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x);
          const alto = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
          expect(Math.min(ancho, alto)).toBeLessThanOrEqual(0);
        }),
      );
    }
  });

  it('en una parte muy apaisada la cámara se cierra; en una común queda igual', () => {
    expect(fovPara(16 / 9, 66)).toBe(66);
    expect(fovPara(3.55, 66)).toBeLessThan(50);
  });

  it('dibuja cada parte en su lugar, con su cámara y lo suyo acomodado antes', () => {
    const pasos: string[] = [];
    const gl = {
      shadowMap: { autoUpdate: true, needsUpdate: false },
      setScissorTest: vi.fn(),
      setViewport: vi.fn(),
      setScissor: vi.fn(),
      render: (_: Scene, c: PerspectiveCamera) =>
        pasos.push(`dibuja ${division.camaras.indexOf(c)} ${gl.shadowMap.needsUpdate}`),
    };
    const division: Division = {
      camaras: [new PerspectiveCamera(), new PerspectiveCamera()],
      medidas: [
        { width: 1, height: 1 },
        { width: 1, height: 1 },
      ],
      antes: new Set([({ vista }) => pasos.push(`acomoda ${vista}`)]),
    };
    const cuadro = {
      ...{ scene: new Scene(), camera: new PerspectiveCamera(50, 1, 0.5, 90), clock: new Clock() },
      ...{ size: { width: 801, height: 600 }, partes: recuadrosDe(2, 'filas'), division },
    };
    const renderer = gl as unknown as WebGLRenderer;
    dibujar(renderer, { ...cuadro, sombras: 'la primera' }, 0.016);
    expect(pasos).toEqual(['acomoda 0', 'dibuja 0 true', 'acomoda 1', 'dibuja 1 false']);
    // Desde abajo: la primera va arriba.
    expect(gl.setViewport.mock.calls).toEqual([
      [0, 300, 801, 300],
      [0, 0, 801, 300],
    ]);
    expect(gl.setScissor.mock.calls).toEqual(gl.setViewport.mock.calls);
    expect(gl.setScissorTest).toHaveBeenLastCalledWith(false);
    expect(division.camaras[1]).toMatchObject({ aspect: 2.67, near: 0.5, far: 90 });
    devolver(renderer, cuadro.scene, cuadro.size);
    expect(gl.shadowMap.autoUpdate).toBe(true);
    expect(gl.setViewport).toHaveBeenLastCalledWith(0, 0, 801, 600);
  });

  it('lo primero que se va si la compu no llega son las sombras', () => {
    expect(NIVELES_DIVIDIDA[0].sombras).toBe(true);
    expect(NIVELES_DIVIDIDA[1]).toEqual({ dpr: 1, sombras: false });
    expect([nivelInicial(2, true), nivelInicial(4, true), nivelInicial(4, false)]).toEqual([
      ...[0, 1, 0],
    ]);
    const luz = new DirectionalLight();
    luz.castShadow = true;
    const scene = new Scene().add(luz);
    // Todavía no tiene su mapa: hay que calcularlo una vez.
    expect(acomodarLuces(scene, false)).toBe(true);
    expect(luz.shadow.intensity).toBe(0);
    acomodarLuces(scene, true);
    expect(luz.shadow.intensity).toBe(1);
  });
});
