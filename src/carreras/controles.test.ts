import { describe, expect, it } from 'vitest';
import { botonesDe, guardarBotones } from '../ui/mandos';
import type { EstadoMando } from '../ui/mandos';
import { miKart, useCarreras } from './estado';
import { avanzarCarrera } from './motor/carrera';
import { manejar } from './motor/cpu';
import {
  ayudaDeManejo,
  engancharVolante,
  juntarVolantes,
  volanteDeMando,
  volanteDeTeclas,
} from './controles';
import { VOLANTE_SUELTO } from './motor/tipos';

const mando = (apretados: number[] = [], x = 0): EstadoMando => ({
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: apretados.includes(i) })),
  axes: [x, 0, 0, 0],
  mapping: 'standard',
});

describe('manejar con el teclado', () => {
  it('sirve WASD y también las flechas', () => {
    const wasd = volanteDeTeclas(['KeyW', 'KeyA', 'Space', 'KeyK']);
    expect(wasd).toMatchObject({ acelera: true, giro: 1, derrapa: true, turbo: true });
    expect(volanteDeTeclas(['ArrowUp', 'ArrowLeft', 'Space', 'KeyX'])).toEqual(wasd);
  });
  it('L tira el poder para atrás; en el joystick, puño fuerte o el stick para abajo', () => {
    expect(volanteDeTeclas(['KeyL'])).toMatchObject({ poder: true, atras: true });
    expect(volanteDeTeclas(['KeyJ'])).toMatchObject({ poder: true, atras: false });
    expect(volanteDeMando(mando([3]))).toMatchObject({ poder: true, atras: true });
    expect(volanteDeMando(mando([2]))).toMatchObject({ poder: true, atras: false });
    expect(volanteDeMando({ ...mando([2]), axes: [0, 0.9, 0, 0] })).toMatchObject({ atras: true });
  });
  it('los dos lados a la vez se anulan', () => {
    expect(volanteDeTeclas(['KeyA', 'KeyD'])).toEqual(VOLANTE_SUELTO);
  });
});

describe('manejar con el joystick', () => {
  it('A acelera, B frena, RB derrapa, LB es el turbo y X, el poder', () => {
    expect(volanteDeMando(mando([0, 5]))).toMatchObject({ acelera: true, derrapa: true });
    expect(volanteDeMando(mando([1]))).toMatchObject({ frena: true, acelera: false });
    expect(volanteDeMando(mando([4, 2]))).toMatchObject({ turbo: true, poder: true });
    expect(volanteDeMando(mando([7]))).toMatchObject({ acelera: true });
    expect(volanteDeMando(mando([6]))).toMatchObject({ frena: true });
  });
  it('el stick dobla de a poco; quieto o apenas corrido, nada', () => {
    expect(volanteDeMando(mando([], 0.1)).giro).toBe(0);
    const medio = volanteDeMando(mando([], -0.5)).giro;
    expect(medio).toBeGreaterThan(0.2);
    expect(medio).toBeLessThan(0.7);
    expect(volanteDeMando(mando([], 1)).giro).toBe(-1);
    expect(volanteDeMando(mando([14])).giro).toBe(1);
  });
  it('con el teclado a la vez vale lo que pida cualquiera', () => {
    const junto = juntarVolantes([volanteDeTeclas(['KeyW']), volanteDeMando(mando([5], -1))]);
    expect(junto).toMatchObject({ acelera: true, derrapa: true, giro: 1 });
  });
});

describe('casos raros del joystick', () => {
  it('si el navegador lo ve dos veces, no dobla el doble', () => {
    const uno = volanteDeMando(mando([], 0.5));
    expect(uno.giro).toBeGreaterThan(-0.7);
    expect(juntarVolantes([uno, uno]).giro).toBe(uno.giro);
  });
  it('en uno genérico, sin mapeo estándar, también se maneja con la cruceta', () => {
    const m = { ...mando([2, 5]), mapping: '', axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, 5 / 7] };
    expect(volanteDeMando(m)).toMatchObject({ acelera: true, derrapa: true, giro: 1 });
  });
  it('el gatillo izquierdo no frena si se lo puso para derrapar', () => {
    const m = { ...mando([0, 6]), id: 'a gusto' };
    guardarBotones('a gusto', { ...botonesDe(mando()), block: 6 });
    expect(volanteDeMando(m)).toMatchObject({ acelera: true, frena: false, derrapa: true });
    guardarBotones('a gusto', null);
    expect(volanteDeMando(m)).toMatchObject({ frena: true, derrapa: false });
  });
  it('se puede correr una carrera entera, con derrapes y turbos', () => {
    useCarreras.getState().largar(3);
    const c = useCarreras.getState().carrera!;
    const yo = miKart(c)!;
    const vistos = new Set<string>();
    while (yo.llegada === null && c.tick < 60 * 200) {
      // La CPU decide y el joystick aprieta: lo que llega al kart sale de los botones.
      const v = manejar(c, yo);
      const m = mando(
        (
          [
            [0, v.acelera],
            [1, v.frena],
            [5, v.derrapa],
            [4, v.turbo],
            [2, v.poder],
          ] as const
        )
          .filter(([, si]) => si)
          .map(([b]) => b),
        -v.giro,
      );
      avanzarCarrera(c, { [yo.n]: volanteDeMando(m) });
      for (const s of c.sucesos) if ('kart' in s && s.kart === yo.n) vistos.add(s.tipo);
    }
    expect(yo.llegada).not.toBeNull();
    expect([...vistos]).toEqual(expect.arrayContaining(['salto', 'turbo', 'usa', 'llegada']));
    useCarreras.getState().volver();
  });
});

describe('el teclado enganchado a la ventana', () => {
  const conVentana = (manejando = () => true) => {
    const ventana = new EventTarget();
    const tecla = (tipo: string, code: string) =>
      ventana.dispatchEvent(Object.assign(new Event(tipo, { cancelable: true }), { code }));
    return { tecla, control: engancharVolante(manejando, ventana as unknown as Window), ventana };
  };
  it('un toque más corto que un tick sale igual, una sola vez', () => {
    const { tecla, control } = conVentana();
    tecla('keydown', 'KeyJ');
    tecla('keyup', 'KeyJ');
    expect(control.leer().poder).toBe(true);
    expect(control.leer().poder).toBe(false);
  });
  it('se mantiene hasta soltar, y se suelta todo si se va el foco', () => {
    const { tecla, control, ventana } = conVentana();
    tecla('keydown', 'KeyW');
    control.leer();
    expect(control.leer().acelera).toBe(true);
    ventana.dispatchEvent(new Event('blur'));
    expect(control.leer().acelera).toBe(false);
  });
  it('en pausa no escucha', () => {
    const { tecla, control } = conVentana(() => false);
    tecla('keydown', 'KeyW');
    expect(control.leer()).toEqual(VOLANTE_SUELTO);
  });
});

it('la ayuda nombra los botones del joystick que haya', () => {
  const filas = ayudaDeManejo(undefined);
  expect(filas).toHaveLength(8);
  for (const f of filas) for (const celda of f) expect(celda).toBeTruthy();
});
