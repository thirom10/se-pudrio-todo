import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Puerta } from './minis/celular/Celular';
import { codigoDeUnQr, linkDeMando, linkDeSala } from './minis/conexion/mensajes';
import { Teclado } from './minis/teclado';
import { esTelefono, linkCompleto, quiereCompleto } from './telefono';

const pantalla = (dedo: boolean, width: number, height: number) =>
  vi.stubGlobal('window', {
    matchMedia: () => ({ matches: dedo }),
    screen: { width, height },
    location: { href: 'https://juego.test/se-pudrio-todo/', search: '' },
  });
afterEach(() => vi.unstubAllGlobals());

describe('abrir la web en un celular', () => {
  it('distingue un celular, parado o acostado, de una tablet y de una compu', () => {
    pantalla(true, 390, 844);
    expect(esTelefono()).toBe(true);
    pantalla(true, 915, 412);
    expect(esTelefono()).toBe(true);
    pantalla(true, 820, 1180);
    expect(esTelefono()).toBe(false);
    pantalla(false, 1920, 1080);
    expect(esTelefono()).toBe(false);
  });

  it('ofrece entrar a los mini juegos y dice cuáles son para la compu', () => {
    pantalla(true, 390, 844);
    const html = renderToStaticMarkup(<Puerta />);
    for (const x of ['mini juegos', 'CÓDIGO', 'Peleas', 'Carreras', 'Tanques', 'en la compu'])
      expect(html).toContain(x);
    expect(html).toContain('?completo=1');
  });

  it('con el link para jugar online avisa que es para una compu, y deja puesto el código', () => {
    const { search } = new URL(linkDeSala('https://juego.test/a/?x=1', 'ABCDE'));
    vi.stubGlobal('window', { location: { href: 'https://juego.test/a/', search } });
    const html = renderToStaticMarkup(<Puerta />);
    expect(html).toContain('en una compu');
    expect(html).toContain('value="ABCDE"');
  });

  it('el juego entero se puede abrir igual', () => {
    const link = linkCompleto('https://juego.test/se-pudrio-todo/?mando=ABCDE&juego=carreras');
    const { search } = new URL(link);
    expect(search).toBe('?juego=carreras&completo=1');
    expect(quiereCompleto(search)).toBe(true);
    expect(quiereCompleto('?juego=carreras')).toBe(false);
  });

  it('de un QR solo saca el código, y si no es de los mini juegos no hace nada', () => {
    expect(codigoDeUnQr(linkDeMando('https://juego.test/a/?x=1', 'ABCDE'))).toBe('ABCDE');
    for (const x of ['hola', 'https://otra.test/', 'https://otra.test/?mando=AB', 'WIFI:S:casa;;'])
      expect(codigoDeUnQr(x)).toBeNull();
  });
});

describe('el teclado como joystick', () => {
  it('un toque corto sale una sola vez, y en diagonal no va más rápido', () => {
    const t = new Teclado();
    t.apretar('Space');
    t.soltar('Space');
    expect(t.leer()).toMatchObject({ a: true, tocoA: true });
    expect(t.leer()).toMatchObject({ a: false, tocoA: false });
    t.apretar('KeyD');
    t.apretar('ArrowUp');
    const { x, y } = t.leer();
    expect(Math.hypot(x, y)).toBeCloseTo(1);
    expect(y).toBeLessThan(0);
    t.soltarTodo();
    expect(t.leer()).toMatchObject({ x: 0, y: 0 });
  });
});
