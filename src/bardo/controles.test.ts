import { describe, expect, it } from 'vitest';
import { deBits } from '../online/entradas';
import type { EstadoMando } from '../ui/mandos';
import { ayudaDeAgarre, ayudaDePelea, bitsDeMando, engancharControles } from './controles';

const mando = (apretados: number[] = [], ejes: number[] = [0, 0, 0, 0]): EstadoMando => ({
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: apretados.includes(i) })),
  axes: ejes,
  mapping: 'standard',
});
const pide = (m: EstadoMando) => deBits(bitsDeMando(m, 0));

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
  it('WASD y flechas caminan, espacio salta, Shift corre y los golpes van donde siempre', () => {
    const { w, pasa } = ventana();
    const c = engancharControles(() => true, w);
    for (const [tecla, que] of [
      ['KeyW', 'up'],
      ['ArrowUp', 'up'],
      ['KeyA', 'left'],
      ['ArrowRight', 'right'],
      ['Space', 'sideIn'],
      ['ShiftLeft', 'sideOut'],
      ['KeyJ', 'punchLight'],
      ['KeyK', 'punchHeavy'],
      ['KeyU', 'kickLight'],
      ['KeyI', 'kickHeavy'],
      ['KeyL', 'block'],
      ['KeyH', 'grab'],
      ['KeyQ', 'tag'],
    ] as const) {
      pasa('keydown', tecla);
      const leido = deBits(c.leer()) as unknown as Record<string, boolean>;
      expect(
        Object.keys(leido).filter((k) => leido[k]),
        tecla,
      ).toEqual([que]);
      pasa('keyup', tecla);
      expect(c.leer(), tecla).toBe(0);
    }
    c.soltar();
  });
});

describe('el joystick', () => {
  it('stick y cruceta caminan, L3 corre y R3 o el stick derecho para arriba saltan', () => {
    expect(pide(mando([], [1, 0, 0, 0])).right).toBe(true);
    expect(pide(mando([12])).up).toBe(true);
    expect(pide(mando([10])).sideOut).toBe(true);
    expect(pide(mando([11])).sideIn).toBe(true);
    expect(pide(mando([], [0, 0, 0, -1])).sideIn).toBe(true);
  });
  it('el stick derecho para abajo, que en las peleas 3D esquiva, acá no hace nada', () => {
    expect(bitsDeMando(mando([], [0, 0, 0, 1]), 0)).toBe(0);
  });
  it('la ayuda dice los botones del que está enchufado', () => {
    const [genericos, xbox] = [ayudaDePelea(undefined), ayudaDePelea(mando())];
    expect(genericos.length).toBe(xbox.length);
    for (const fila of [...xbox, ...ayudaDeAgarre(mando())])
      for (const texto of fila) expect(texto).not.toMatch(/undefined|^$/);
  });
});
