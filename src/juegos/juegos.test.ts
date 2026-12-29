import { afterEach, describe, expect, it } from 'vitest';
import { useJuego } from './estado';
import { JUEGOS, avisoDeOtroJuego, esJuego, juegoDeUrl } from './registro';

describe('a qué se juega', () => {
  afterEach(() => useJuego.setState({ actual: null, ultimo: null, enCurso: null }));

  it('están las peleas, el todos contra todos, las carreras, los tanques y los mini juegos', () => {
    expect(JUEGOS.map((j) => j.id)).toEqual(['peleas', 'bardo', 'carreras', 'tanques', 'minis']);
    expect(esJuego('carreras')).toBe(true);
    expect(esJuego('bolitas')).toBe(false);
    expect(esJuego(null)).toBe(false);
  });

  it.each([
    ['', null],
    ['?juego=carreras', 'carreras'],
    ['?juego=peleas', 'peleas'],
    ['?juego=bardo&sala=BCDFG', 'bardo'],
    ['?juego=tanques', 'tanques'],
    ['?juego=bolitas', null],
    ['?sala=ABCD', 'peleas'],
    ['?escenario=escuela', 'peleas'],
  ])('con «%s» en la dirección arranca en %s', (busqueda, juego) => {
    expect(juegoDeUrl(busqueda)).toBe(juego);
  });

  it('dice de qué juego es un código que no es de este', () => {
    expect(avisoDeOtroJuego('carreras')).toBe(
      'Ese código es de una carrera: entrá desde Carreras.',
    );
    expect(avisoDeOtroJuego('bardo')).toContain('entrá desde Todos contra todos');
    expect(avisoDeOtroJuego(undefined)).toBe('Ese código es de una pelea: entrá desde Peleas.');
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
