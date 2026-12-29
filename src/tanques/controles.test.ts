import { describe, expect, it } from 'vitest';
import type { EstadoMando } from '../ui/mandos';
import {
  comoUnAuto,
  ayudaDeManejo,
  engancharControles,
  juntar,
  pedidoDeMando,
  pedidoDeTeclas,
} from './controles';

const NADA = {
  avanza: 0,
  gira: 0,
  dispara: false,
  atras: false,
  cambia: false,
  mapa: false,
  centra: false,
  ojeaX: 0,
  ojeaY: 0,
};
const mando = (apretados: number[] = [], ejes: number[] = [0, 0, 0, 0]): EstadoMando => ({
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: apretados.includes(i) })),
  axes: ejes,
  mapping: 'standard',
});

function ventana() {
  const oyentes = new Map<string, Set<(e: unknown) => void>>();
  const w = {
    addEventListener: (t: string, f: (e: unknown) => void) =>
      void (oyentes.get(t) ?? oyentes.set(t, new Set()).get(t)!).add(f),
    removeEventListener: (t: string, f: (e: unknown) => void) => void oyentes.get(t)?.delete(f),
  };
  const pasa = (t: string, code = '') =>
    oyentes.get(t)?.forEach((f) => f({ code, repeat: false, preventDefault: () => {} }));
  return { w: w as unknown as Window, pasa, oyentes };
}

describe('el teclado', () => {
  it('WASD y flechas manejan, espacio dispara, y C, Q y M cambian lo que se ve', () => {
    for (const [tecla, que] of [
      ['KeyW', { avanza: 1 }],
      ['ArrowDown', { avanza: -1 }],
      ['KeyA', { gira: 1 }],
      ['ArrowRight', { gira: -1 }],
      ['Space', { dispara: true }],
      ['KeyJ', { dispara: true }],
      ['KeyC', { atras: true }],
      ['KeyQ', { cambia: true }],
      ['KeyM', { mapa: true }],
    ] as const)
      expect(pedidoDeTeclas([tecla]), tecla).toEqual({ ...NADA, ...que });
    expect(pedidoDeTeclas(['KeyW', 'KeyS', 'KeyP'])).toEqual(NADA);
  });

  it('en reversa se dobla como en un auto', () => {
    const { w, pasa } = ventana();
    const c = engancharControles(() => true, w);
    pasa('keydown', 'KeyA');
    expect(c.leer()).toMatchObject({ avanza: 0, gira: 1 });
    pasa('keydown', 'KeyS');
    expect(c.leer()).toMatchObject({ avanza: -1, gira: -1 });
    pasa('keyup', 'KeyS');
    pasa('keydown', 'KeyW');
    expect(c.leer()).toMatchObject({ avanza: 1, gira: 1 });
    c.soltar();
    // El stick apenas torcido para atrás no da vuelta el giro.
    expect(comoUnAuto(pedidoDeMando(mando([], [-1, 0.3, 0, 0]))).gira).toBeGreaterThan(0.9);
    expect(comoUnAuto(pedidoDeMando(mando([], [-1, 0.9, 0, 0]))).gira).toBeLessThan(-0.9);
  });

  it('un toque más corto que un tick sale igual, una sola vez; al perder la ventana se suelta todo', () => {
    const { w, pasa, oyentes } = ventana();
    const c = engancharControles(() => true, w);
    pasa('keydown', 'Space');
    pasa('keyup', 'Space');
    expect(c.leer().dispara).toBe(true);
    expect(c.leer().dispara).toBe(false);
    pasa('keydown', 'KeyW');
    expect(c.leer().avanza).toBe(1);
    pasa('blur');
    expect(c.leer()).toEqual(NADA);
    c.soltar();
    expect([...oyentes.values()].every((o) => o.size === 0)).toBe(true);
  });

  it('con la pausa abierta no maneja', () => {
    const { w, pasa } = ventana();
    const c = engancharControles(() => false, w);
    pasa('keydown', 'KeyW');
    expect(c.leer()).toEqual(NADA);
    c.soltar();
  });
});

describe('el joystick', () => {
  it('el stick va de a poco, con un medio muerto, y la cruceta a fondo', () => {
    expect(pedidoDeMando(mando([], [0.1, -0.1, 0, 0]))).toEqual(NADA);
    expect(pedidoDeMando(mando([], [0, -1, 0, 0])).avanza).toBe(1);
    const suave = pedidoDeMando(mando([], [-0.5, 0, 0, 0])).gira;
    expect(suave).toBeGreaterThan(0.2);
    expect(suave).toBeLessThan(0.7);
    expect(pedidoDeMando(mando([12]))).toMatchObject({ avanza: 1, gira: 0 });
    expect(pedidoDeMando(mando([15]))).toMatchObject({ avanza: 0, gira: -1 });
  });

  it('el stick derecho mueve la mirada, más suave cerca del medio, y R3 la vuelve al frente', () => {
    const p = pedidoDeMando(mando([], [0, 0, 1, -0.5]));
    expect(p).toMatchObject({ avanza: 0, gira: 0, ojeaX: -1 });
    expect(p.ojeaY).toBeGreaterThan(0.1);
    expect(p.ojeaY).toBeLessThan(0.3);
    expect(pedidoDeMando(mando([11])).centra).toBe(true);
    // En uno genérico esos ejes pueden ser cualquier cosa.
    expect(pedidoDeMando({ ...mando([], [0, 0, 1, 1]), mapping: '' }).ojeaX).toBe(0);
  });

  it('dispara con A, X o el gatillo, y RB mira para atrás', () => {
    for (const b of [0, 2, 7]) expect(pedidoDeMando(mando([b])).dispara, `botón ${b}`).toBe(true);
    expect(pedidoDeMando(mando([5])).atras).toBe(true);
    expect(pedidoDeMando(mando([8])).mapa).toBe(true);
  });

  it('dos a la vez no se suman, y la ayuda tiene todos los nombres', () => {
    const medio = { ...NADA, gira: 0.5 };
    expect(juntar([medio, { ...medio, gira: 0.6 }, { ...NADA, dispara: true }])).toEqual({
      ...NADA,
      gira: 0.6,
      dispara: true,
    });
    for (const fila of [...ayudaDeManejo(undefined), ...ayudaDeManejo(mando())])
      for (const texto of fila) expect(texto).not.toMatch(/undefined|^$/);
  });
});
