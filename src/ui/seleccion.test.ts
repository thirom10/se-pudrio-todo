/** Selector de personajes: la grilla, el cursor y qué termina en la pelea. */
import { describe, expect, it } from 'vitest';
import { armadoPara, mediaPantalla } from '../scenes/armadoSeleccion';
import { gestoDe, poseDeSeleccion } from '../scenes/posesSeleccion';
import {
  armarGrilla,
  casillaEn,
  confirmar,
  deshacer,
  empezar,
  frenar,
  idsDe,
  ladoDe,
  lugarDe,
  mostrado,
  mover,
  moverCursor,
  pelea,
  ponerCursor,
} from './seleccion';
import type { Lugar } from './seleccion';
import { useGameStore } from './store';
import { leerMenu } from './mandos';
import { DE_MANDO, ordenDeTecla, useSeleccion } from './useSeleccion';

const IDS = ['juan', 'thiago'];
const primero = () => 0;
const ultimo = () => 0.99;
const AZAR: Lugar = [1, 1];

describe('grilla', () => {
  it('Juan a la izquierda, al azar en el medio, Thiago a la derecha y cinco bloqueados', () => {
    const g = armarGrilla(IDS);
    expect(g[1]).toEqual([
      { tipo: 'personaje', id: 'juan' },
      { tipo: 'azar' },
      { tipo: 'personaje', id: 'thiago' },
    ]);
    expect(g.flat().filter((c) => c.tipo === 'bloqueado')).toHaveLength(5);
  });
  it('los personajes nuevos ocupan los candados sin mover a los de siempre', () => {
    const g = armarGrilla(['darian', 'ezequiel', 'juan', 'thiago']);
    expect(lugarDe(g, 'juan')).toEqual([1, 0]);
    expect(lugarDe(g, 'thiago')).toEqual([1, 2]);
    expect(lugarDe(g, 'darian')).toEqual([0, 0]);
    expect(g.flat().filter((c) => c.tipo === 'bloqueado')).toHaveLength(3);
  });
  it('si hay más personajes que lugares, agrega filas y entran todos', () => {
    const muchos = Array.from({ length: 12 }, (_, i) => `p${i}`);
    expect(idsDe(armarGrilla(muchos)).sort()).toEqual([...muchos].sort());
  });
});

describe('cursor', () => {
  const g = armarGrilla(IDS);
  it('da la vuelta en los costados', () => {
    expect(mover(g, [1, 0], 'izquierda')).toEqual([1, 2]);
    expect(mover(g, [1, 2], 'derecha')).toEqual([1, 0]);
  });
  it('entre filas de distinto largo va a la más cercana, sin cruzar de lado', () => {
    expect(mover(g, [1, 0], 'arriba')).toEqual([0, 0]);
    expect(mover(g, [1, 2], 'arriba')).toEqual([0, 1]);
    expect(mover(g, [0, 0], 'abajo')).toEqual([1, 0]);
    expect(mover(g, [0, 1], 'abajo')).toEqual([1, 2]);
    expect(mover(g, [2, 1], 'abajo')[0]).toBe(0);
  });
  it('se llega a todas las casillas', () => {
    const vistas = new Set<string>();
    const cola: Lugar[] = [[1, 0]];
    while (cola.length) {
      const l = cola.pop()!;
      if (vistas.has(`${l}`)) continue;
      vistas.add(`${l}`);
      for (const d of ['izquierda', 'derecha', 'arriba', 'abajo'] as const)
        cola.push(mover(g, l, d));
    }
    expect(vistas.size).toBe(8);
  });
});

describe('contra la CPU', () => {
  it('arranca con Juan a la izquierda y Thiago a la derecha, y al moverse se dan vuelta', () => {
    let s = empezar(IDS, 'versus', primero);
    expect([mostrado(s, 0), mostrado(s, 1)]).toEqual([
      { tipo: 'personaje', id: 'juan' },
      { tipo: 'personaje', id: 'thiago' },
    ]);
    s = moverCursor(s, 0, 'izquierda', primero);
    expect([mostrado(s, 0), mostrado(s, 1)]).toEqual([
      { tipo: 'personaje', id: 'thiago' },
      { tipo: 'personaje', id: 'juan' },
    ]);
  });
  it('sobre un candado el rival queda como estaba, y no se puede elegir', () => {
    let s = moverCursor(empezar(IDS, 'versus', primero), 0, 'abajo');
    expect(mostrado(s, 0).tipo).toBe('bloqueado');
    expect(mostrado(s, 1)).toEqual({ tipo: 'personaje', id: 'thiago' });
    s = confirmar(s, 0);
    expect(s.rechazos).toBe(1);
    expect(pelea(s)).toBeNull();
  });
  it('peleás con el que se ve a la derecha', () => {
    const s = confirmar(empezar(IDS, 'versus', primero), 0);
    expect(pelea(s)).toEqual({ p1: 'juan', p2: 'thiago' });
    // Ya elegido, el cursor no se mueve más.
    expect(moverCursor(s, 0, 'derecha')).toBe(s);
  });
  it('al azar: no muestra a nadie, sortea y recién al frenar hay pelea', () => {
    let s = ponerCursor(empezar(IDS, 'versus', primero), 0, AZAR);
    expect([mostrado(s, 0).tipo, mostrado(s, 1).tipo]).toEqual(['azar', 'azar']);
    s = confirmar(s, 0, ultimo);
    expect(s.girando[0]).toBe(true);
    expect(pelea(s)).toBeNull();
    s = frenar(s, 0);
    expect(pelea(s)).toEqual({ p1: 'thiago', p2: 'juan' });
    expect(casillaEn(s.grilla, s.cursor[0])).toEqual({ tipo: 'personaje', id: 'thiago' });
  });
});

describe('de a dos y en práctica', () => {
  it('eligen a la vez, cada uno su cursor, y pueden repetir personaje', () => {
    let s = empezar(IDS, 'dos', primero);
    s = moverCursor(s, 1, 'derecha');
    expect(s.cursor).toEqual([
      [1, 0],
      [1, 0],
    ]);
    s = confirmar(s, 1);
    expect(pelea(s)).toBeNull();
    s = confirmar(s, 0);
    expect(pelea(s)).toEqual({ p1: 'juan', p2: 'juan' });
  });
  it('en práctica J1 elige primero el suyo y después el muñeco', () => {
    let s = empezar(IDS, 'practica', primero);
    expect(ladoDe(s, 0)).toBe(0);
    s = confirmar(s, 0);
    expect(ladoDe(s, 0)).toBe(1);
    s = confirmar(s, 0);
    expect(pelea(s)).toEqual({ p1: 'juan', p2: 'thiago' });
  });
  it('volver deshace de a uno y al final sale al menú', () => {
    let s = confirmar(confirmar(empezar(IDS, 'practica', primero), 0), 0);
    s = deshacer(s)!;
    expect(s.elegido).toEqual(['juan', null]);
    s = deshacer(s)!;
    expect(s.elegido).toEqual([null, null]);
    expect(deshacer(s)).toBeNull();
  });
});

describe('controles del selector', () => {
  it('de a dos cada uno tiene sus teclas; solo, todas son de J1', () => {
    expect(ordenDeTecla('ArrowLeft', 'dos')).toEqual({ jugador: 1, orden: 'izquierda' });
    expect(ordenDeTecla('ArrowLeft', 'versus')).toEqual({ jugador: 0, orden: 'izquierda' });
    expect(ordenDeTecla('KeyF', 'dos')).toEqual({ jugador: 0, orden: 'elegir' });
    expect(ordenDeTecla('Enter', 'dos')).toEqual({ jugador: 1, orden: 'elegir' });
    expect(ordenDeTecla('KeyZ', 'dos')).toBeNull();
  });
  it('de a dos con un joystick, todo el teclado es del que no lo tiene', () => {
    for (const code of ['KeyD', 'ArrowRight', 'Enter', 'KeyF']) {
      expect(ordenDeTecla(code, 'dos', 1, false)?.jugador).toBe(1);
      expect(ordenDeTecla(code, 'dos', 1, true)?.jugador).toBe(0);
      expect(ordenDeTecla(code, 'versus', 1, false)?.jugador).toBe(0);
    }
    // Sin joystick, o con dos, el teclado sigue partido.
    for (const n of [0, 2])
      expect([
        ordenDeTecla('KeyD', 'dos', n)?.jugador,
        ordenDeTecla('ArrowRight', 'dos', n)?.jugador,
      ]).toEqual([0, 1]);
    expect(ordenDeTecla('Tab', 'dos', 1)?.orden).toBe('lados');
    expect(ordenDeTecla('Tab', 'dos', 0)).toBeNull();
    expect(ordenDeTecla('Tab', 'versus', 1)).toBeNull();
  });
  it('joystick: A elige, B vuelve y la cruceta mueve', () => {
    const mando = (i: number) => ({
      buttons: Array.from({ length: 16 }, (_, n) => ({ pressed: n === i })),
      axes: [0, 0],
    });
    const ordenes = (i: number) => [...leerMenu(mando(i))].map((o) => DE_MANDO[o]);
    expect(ordenes(0)).toEqual(['elegir']);
    expect(ordenes(9)).toEqual(['elegir']);
    expect(ordenes(1)).toEqual(['volver']);
    expect(ordenes(15)).toEqual(['derecha']);
    expect(ordenes(8)).toEqual(['lados']);
  });
  it('cada vez que se entra al selector arranca de cero y con el modo elegido', () => {
    const juego = useGameStore.getState();
    juego.reiniciar();
    juego.despachar({ tipo: 'jugar' });
    useSeleccion.getState().confirmar(0);
    expect(useSeleccion.getState().s.elegido[0]).toBe('juan');
    juego.despachar({ tipo: 'volver' });
    juego.despachar({ tipo: 'dosJugadores' });
    expect(useSeleccion.getState().s).toMatchObject({ modo: 'dos', elegido: [null, null] });
    juego.reiniciar();
  });
});

describe('escena del selector', () => {
  it('los dos personajes entran enteros a lo ancho en cualquier pantalla', () => {
    for (const aspecto of [0.46, 0.75, 1, 4 / 3, 16 / 9, 21 / 9]) {
      const { x, lejos } = armadoPara(aspecto);
      expect(x + 0.45).toBeLessThanOrEqual(mediaPantalla(lejos, aspecto) + 0.01);
    }
  });
  it('esperan un rato antes de tomar o darse un puff, y el que no tiene gesto se queda quieto', () => {
    expect(gestoDe('thiago', 0.5)).toBe(0);
    expect(gestoDe('thiago', 1.5 + 0.85)).toBeCloseTo(1);
    expect(gestoDe('juan', 1.5 + 0.6)).toBeCloseTo(1);
    expect(gestoDe('otro', 3)).toBe(0);
  });
  it('el festejo levanta el brazo del vaso', () => {
    const espera = poseDeSeleccion('thiago', 0, false);
    const festejo = poseDeSeleccion('thiago', 0, true);
    expect(festejo.rS![0]).toBeLessThan(espera.rS![0] - 1);
  });
});
