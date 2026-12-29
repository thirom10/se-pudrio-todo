import { describe, expect, it } from 'vitest';
import { TODOS } from './juegos/registro';
import type { IdMini } from './juegos/registro';
import {
  NINGUNA,
  SORTEO,
  UNA_DE_CADA,
  alAzar,
  armarLista,
  dejarAlFinal,
  porQueNo,
  rondasDe,
} from './seleccion';

const seguidos = (l: readonly IdMini[]) => l.filter((x, i) => x === l[i - 1]).length;
const cuantos = (l: readonly IdMini[], id: IdMini) => l.filter((x) => x === id).length;

describe('elegir los mini juegos', () => {
  it('sale cada uno las veces que se pidió, y ninguno dos veces seguidas si se puede', () => {
    for (let semilla = 1; semilla < 300; semilla++) {
      const lista = armarLista({ ...NINGUNA, sumo: 4, futbol: 2, piso: 1 }, 8, semilla * 7919);
      expect([cuantos(lista, 'sumo'), cuantos(lista, 'futbol'), lista.length]).toEqual([4, 2, 7]);
      expect(seguidos(lista)).toBe(0);
    }
    // Más de la mitad del mismo: se repite lo justo.
    expect(armarLista({ ...NINGUNA, sumo: 3 }, 8, 1)).toEqual(['sumo', 'sumo', 'sumo']);
    expect(cuantos(armarLista({ ...NINGUNA, sumo: 5, bug: 1 }, 8, 3), 'bug')).toBe(1);
    expect(armarLista(NINGUNA, 8, 1)).toEqual([]);
  });

  it('los que piden más celulares no salen ni cuentan, y dicen cuántos faltan', () => {
    expect(rondasDe(UNA_DE_CADA, 8)).toBe(TODOS.length);
    expect(rondasDe(UNA_DE_CADA, 1)).toBe(TODOS.length - 2);
    const lista = armarLista(UNA_DE_CADA, 1, 5);
    expect(lista).not.toContain('dibujo');
    expect(lista).not.toContain('impostor');
    expect(porQueNo('dibujo', 1)).toBe('Falta 1 celular');
    expect(porQueNo('impostor', 1)).toBe('Faltan 2 celulares');
    expect(porQueNo('sumo', 0)).toBe('');
  });

  it('al azar deja unos pocos, de los que se pueden', () => {
    for (let semilla = 1; semilla < 50; semilla++) {
      const veces = alAzar(1, semilla * 7919);
      expect(rondasDe(veces, 1)).toBe(SORTEO);
      expect(veces.dibujo + veces.impostor).toBe(0);
    }
  });

  it('el que va último manda uno al final sin cambiar cuántas veces sale cada uno', () => {
    const lista: IdMini[] = ['bug', 'sumo', 'piso', 'sumo', 'bug'];
    const queda = dejarAlFinal(lista, 2, 'sumo');
    expect(queda).toEqual(['bug', 'sumo', 'piso', 'bug', 'sumo']);
    expect(dejarAlFinal(['piso', 'bug', 'piso', 'sumo'], 1, 'sumo').at(-1)).toBe('sumo');
    // Entre dos órdenes, el que no repite.
    expect(dejarAlFinal(['bug', 'bug', 'piso', 'sumo'], 1, 'sumo')).toEqual([
      'bug',
      'piso',
      'bug',
      'sumo',
    ]);
  });
});
