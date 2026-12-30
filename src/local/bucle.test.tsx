/** Los tres juegos andando de a varios: las teclas de cada uno mueven al suyo, y al que se queda sin control, la CPU. */
import { createRoot } from '@react-three/fiber';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBardo } from '../bardo/estado';
import { useLoop as loopDeBardo } from '../bardo/useLoop';
import { misKarts, useCarreras } from '../carreras/estado';
import { useLoop as loopDeCarreras } from '../carreras/useLoop';
import { useJuego } from '../juegos/estado';
import { useTanques } from '../tanques/estado';
import { useLoop as loopDeTanques } from '../tanques/useLoop';
import { FLECHAS, WASD } from './controles';
import { useLocal } from './estado';

type Oye = (e: unknown) => void;
const oyen = new Map<string, Set<Oye>>();
let cuadros = new Map<number, (ahora: number) => void>();
let ahora = 0;
let soltar = async () => {};

const tecla = (que: 'keydown' | 'keyup', code: string) =>
  oyen.get(que)?.forEach((f) => f({ code, preventDefault: () => {}, target: null }));
const pasar = async (segundos: number) => {
  await act(async () => {
    for (let i = 0; i < segundos * 30; i++) {
      ahora += 1000 / 30;
      const tocan = [...cuadros.values()];
      cuadros = new Map();
      for (const f of tocan) f(ahora);
    }
  });
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  ahora = performance.now();
  const escuchar = {
    addEventListener: (que: string, f: Oye) =>
      void oyen.set(que, (oyen.get(que) ?? new Set()).add(f)),
    removeEventListener: (que: string, f: Oye) => void oyen.get(que)?.delete(f),
  };
  const document = { ...escuchar, body: {}, hidden: false, pointerLockElement: null };
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', { ...escuchar, document, setTimeout, clearTimeout });
  let n = 0;
  vi.stubGlobal('requestAnimationFrame', (f: (ahora: number) => void) => {
    cuadros.set(++n, f);
    return n;
  });
  vi.stubGlobal('cancelAnimationFrame', (i: number) => void cuadros.delete(i));
  // El tercero juega con un joystick que no está.
  useLocal.setState({
    hasta: 4,
    jugadores: [
      [WASD, 'thiago'],
      [FLECHAS, 'juan'],
      ['joystick:0', 'mateo'],
    ].map(([control, personaje]) => ({ control: control!, personaje: personaje!, listo: true })),
  });
});
afterEach(async () => {
  await soltar();
  expect(useLocal.getState().jugando).toBe(false);
  for (const s of [useBardo, useCarreras, useTanques]) s.getState().volver();
  vi.unstubAllGlobals();
  oyen.clear();
  cuadros.clear();
});

/** Prende el loop de un juego sin dibujar nada. */
async function prender(Juego: () => null): Promise<void> {
  const root = createRoot({ style: {}, addEventListener() {}, removeEventListener() {} } as never);
  const nada = () => {};
  const gl = {
    ...{ render: nada, setSize: nada, setPixelRatio: nada, dispose: nada, shadowMap: {} },
    xr: { addEventListener: nada, removeEventListener: nada, setAnimationLoop: nada },
  };
  await root.configure({
    gl: () => gl as never,
    frameloop: 'never',
    size: { width: 10, height: 10, top: 0, left: 0 },
  });
  await act(async () => void root.render(<Juego />));
  soltar = async () => {
    await act(async () => root.unmount());
  };
}

describe('de a varios, andando', () => {
  it('carreras', async () => {
    useCarreras.getState().largarLocal(5);
    const c = useCarreras.getState().carrera!;
    await prender(() => {
      loopDeCarreras(c);
      return null;
    });
    expect(useLocal.getState().jugando).toBe(true);
    for (let i = 0; i < 20 && c.fase === 'largada'; i++) await pasar(0.5);
    tecla('keydown', 'KeyW');
    await pasar(1.5);
    const [uno, dos, tres] = misKarts(c);
    expect(uno!.vel).toBeGreaterThan(5);
    expect(dos!.vel).toBeLessThan(1);
    expect(tres!.vel).toBeGreaterThan(5);
    tecla('keyup', 'KeyW');
    tecla('keydown', 'ArrowUp');
    await pasar(1.5);
    expect(dos!.vel).toBeGreaterThan(5);
    // Esc pausa a todos.
    tecla('keydown', 'Escape');
    await pasar(0.1);
    const tick = c.tick;
    await pasar(0.5);
    expect(c.tick).toBe(tick);
  });

  it('tanques', async () => {
    useTanques.getState().jugarLocal(5);
    const s = useTanques.getState().partida!;
    await prender(() => {
      loopDeTanques(s);
      return null;
    });
    for (let i = 0; i < 20 && s.fase === 'cuenta'; i++) await pasar(0.25);
    const [uno, dos] = useTanques.getState().vistas.map((v) => s.tanques[v.yo]!);
    const antes = [uno!.rumbo, dos!.rumbo];
    tecla('keydown', 'KeyA');
    tecla('keydown', 'KeyI');
    await pasar(0.4);
    expect(uno!.rumbo).not.toBeCloseTo(antes[0]!);
    expect(dos!.rumbo).toBeCloseTo(antes[1]!);
    expect(useTanques.getState().vistas.map((v) => v.mapa)).toEqual([false, true, false]);
  });

  it('todos contra todos', async () => {
    useBardo.getState().pelearLocal(5);
    const s = useBardo.getState().pelea!;
    await prender(() => {
      loopDeBardo(s);
      return null;
    });
    for (let i = 0; i < 30 && s.fase === 'cuenta'; i++) await pasar(0.25);
    const [uno, dos] = useBardo.getState().vistas.map((v) => s.peleadores[v.yo]!.f);
    const antes = [uno!.x, dos!.x];
    tecla('keydown', 'ArrowLeft');
    await pasar(0.3);
    expect(dos!.x).toBeLessThan(antes[1]! - 0.05);
    expect(uno!.x).toBeCloseTo(antes[0]!, 1);
    expect(useJuego.getState().enCurso).not.toBeNull();
  });
});
