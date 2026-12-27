import { afterEach, describe, expect, it } from 'vitest';
import { useJuego } from './estado';
import { JUEGOS, esJuego, juegoDeUrl } from './registro';

describe('a qué se juega', () => {
  afterEach(() => useJuego.setState({ actual: null, ultimo: null, enCurso: null }));

  it('están las peleas y las carreras', () => {
    expect(JUEGOS.map((j) => j.id)).toEqual(['peleas', 'carreras']);
    expect(esJuego('carreras')).toBe(true);
    expect(esJuego('bolitas')).toBe(false);
    expect(esJuego(null)).toBe(false);
  });

  it.each([
    ['', null],
    ['?juego=carreras', 'carreras'],
    ['?juego=peleas', 'peleas'],
    ['?juego=bolitas', null],
    ['?sala=ABCD', 'peleas'],
    ['?escenario=escuela', 'peleas'],
  ])('con «%s» en la dirección arranca en %s', (busqueda, juego) => {
    expect(juegoDeUrl(busqueda)).toBe(juego);
  });

  it('al salir vuelve a preguntar, y se acuerda del último', () => {
    const { abrir, ponerEnCurso, salir } = useJuego.getState();
    expect(useJuego.getState().actual).toBeNull();
    abrir('carreras');
    ponerEnCurso({ pausar: () => {} });
    salir();
    expect(useJuego.getState()).toMatchObject({ actual: null, ultimo: 'carreras', enCurso: null });
  });
});
