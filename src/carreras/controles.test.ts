import { describe, expect, it } from 'vitest';
import type { EstadoMando } from '../ui/mandos';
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
  expect(filas).toHaveLength(7);
  for (const f of filas) for (const celda of f) expect(celda).toBeTruthy();
});
