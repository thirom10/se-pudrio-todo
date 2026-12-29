import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { centrarMirada, mirada, moverMirada } from './mirada';
import { engancharRaton } from './raton';

/** Una ventana con lo justo para capturar el mouse, como lo hace un navegador. */
function navegador() {
  const oyentes = new Map<string, Set<(e: unknown) => void>>();
  const suma = {
    addEventListener: (t: string, f: (e: unknown) => void) =>
      void (oyentes.get(t) ?? oyentes.set(t, new Set()).get(t)!).add(f),
    removeEventListener: (t: string, f: (e: unknown) => void) => void oyentes.get(t)?.delete(f),
  };
  const pasa = (t: string, e: object = {}) =>
    oyentes.get(t)?.forEach((f) => f({ button: 0, target: null, preventDefault: () => {}, ...e }));
  const nav = { deja: true, pedidos: 0 };
  const body = {
    requestPointerLock: () => {
      nav.pedidos++;
      if (!nav.deja) return Promise.reject(new Error('todavía no'));
      doc.pointerLockElement = body;
      pasa('pointerlockchange');
      return Promise.resolve();
    },
  };
  const suelta = () => {
    doc.pointerLockElement = null;
    pasa('pointerlockchange');
  };
  const doc = { ...suma, body, pointerLockElement: null as unknown, exitPointerLock: suelta };
  return { w: { ...suma, document: doc } as unknown as Window, pasa, nav, suelta, oyentes };
}

function armar() {
  const n = navegador();
  const e = { jugando: true, perdido: 0, capturado: false, movio: [] as [number, number][] };
  const raton = engancharRaton(
    {
      jugando: () => e.jugando,
      velocidad: () => 2,
      alMover: (x, y) => void e.movio.push([x, y]),
      alCambiar: (c) => (e.capturado = c),
      alPerderlo: () => {
        e.perdido++;
        e.jugando = false;
      },
    },
    n.w,
  );
  return { ...n, e, raton };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('el mouse', () => {
  it('el primer clic lo captura sin disparar; después, dispara y mueve la mirada', () => {
    const { pasa, e, raton } = armar();
    pasa('mousemove', { movementX: 50, movementY: 0 });
    expect(e.movio).toEqual([]);
    pasa('mousedown');
    pasa('mouseup');
    expect(e.capturado).toBe(true);
    expect(raton.dispara()).toBe(false);

    pasa('mousedown');
    expect(raton.dispara()).toBe(true);
    expect(raton.dispara()).toBe(true);
    pasa('mouseup');
    expect(raton.dispara()).toBe(false);
    // Un clic más corto que un tick sale igual, una vez.
    pasa('mousedown');
    pasa('mouseup');
    expect([raton.dispara(), raton.dispara()]).toEqual([true, false]);
    pasa('mousedown', { button: 2 });
    expect(raton.dispara()).toBe(false);

    // Para la derecha dobla a la derecha, que es girar para abajo; para arriba, sube.
    pasa('mousemove', { movementX: 10, movementY: -10 });
    expect(e.movio[0]![0]).toBeCloseTo(-0.048);
    expect(e.movio[0]![1]).toBeGreaterThan(0);
    pasa('mousemove', { movementX: 5000, movementY: 0 });
    expect(e.movio).toHaveLength(1);
  });

  it('un clic en un botón es para el botón', () => {
    const { pasa, nav } = armar();
    pasa('mousedown', { target: { closest: () => ({}) } });
    expect(nav.pedidos).toBe(0);
  });

  it('Esc lo suelta y abre la pausa, una vez; soltarlo para un menú, no', () => {
    const { suelta, e, raton } = armar();
    raton.pedir();
    raton.devolver();
    expect(e).toMatchObject({ perdido: 0, capturado: false });
    raton.pedir();
    expect(e.capturado).toBe(true);
    suelta();
    expect(e).toMatchObject({ perdido: 1, capturado: false });
    expect(performance.now() - raton.soltado()).toBeLessThan(300);
  });

  it('si el navegador todavía no lo da, prueba una vez más', async () => {
    const { nav, e, raton } = armar();
    nav.deja = false;
    raton.pedir();
    await vi.advanceTimersByTimeAsync(100);
    expect(e.capturado).toBe(false);
    nav.deja = true;
    await vi.advanceTimersByTimeAsync(2000);
    expect(e.capturado).toBe(true);
    expect(nav.pedidos).toBe(2);
  });

  it('al terminar lo devuelve y no queda escuchando nada', () => {
    const { oyentes, e, raton } = armar();
    raton.pedir();
    raton.soltar();
    expect(e).toMatchObject({ capturado: false, perdido: 0 });
    expect([...oyentes.values()].every((o) => o.size === 0)).toBe(true);
  });
});

describe('la mirada', () => {
  it('al soltarse arranca de donde estaba la cámara, y al centrarla vuelve al tanque', () => {
    centrarMirada();
    mirada.camara = 3;
    moverMirada(0, 0);
    expect(mirada.suelta).toBe(false);
    moverMirada(0.5, 0.4);
    expect(mirada).toMatchObject({ suelta: true, alza: 0.4 });
    // Da la vuelta sin pasarse de π.
    expect(mirada.rumbo).toBeCloseTo(3.5 - Math.PI * 2);
    moverMirada(0, 5);
    expect(mirada.alza).toBe(1);
    centrarMirada();
    expect(mirada).toMatchObject({ suelta: false, alza: 0 });
  });
});
