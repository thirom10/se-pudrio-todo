import { describe, expect, it } from 'vitest';
import { OVALO, carreraDe, correr } from './ayudas';
import { crearCarrera } from './carrera';
import {
  FLECHA_ANCHO,
  FLECHA_LARGO,
  TICKS_DE_TRUCO,
  TICKS_LARGADA,
  TICKS_REBUFO,
  VEL_MAX,
  VUELO_LARGO,
} from './constantes';
import { darTurbo, topeDe } from './kart';
import { crearPista, puntoEn } from './pista';
import { usarPoder } from './poderes';
import type { Carrera, Kart, Poder } from './tipos';
import { pistas, trazadoDe } from '../pistas/registro';

/** Lo pone en la pista, derecho y a esa velocidad. */
function poner(c: Carrera, n: number, s: number, d = 0, vel = 0): Kart {
  const p = puntoEn(c.pista, s, d);
  return Object.assign(c.karts[n]!, {
    x: p.x,
    y: p.y,
    z: p.z,
    rumbo: p.rumbo,
    i: p.i,
    s: p.s,
    d,
    vel,
    avance: s,
    record: s,
    previoRecord: s,
  });
}
const de = (s: Carrera['sucesos'], tipo: string) => s.filter((x) => x.tipo === tipo);

describe('el rebufo', () => {
  /** Dos por la recta, el de atrás a `lejos` metros y corrido `d`. */
  const juntos = (lejos: number, d: number) => {
    const c = carreraDe(2);
    c.cajas = [];
    c.empanadas = [];
    const vistos: Carrera['sucesos'] = [];
    for (let i = 0; i < TICKS_REBUFO + 5; i++) {
      const s = 5 + (i % 100) * 0.4;
      poner(c, 1, s + lejos, 0, 24);
      poner(c, 0, s, d, 24);
      vistos.push(...correr(c, 1, { acelera: true }));
    }
    return vistos.filter((x) => x.tipo === 'turbo' && x.kart === 0);
  };
  it('pegado atrás de otro sale con un empujón', () => {
    expect(juntos(6, 0.4)).toEqual([{ tipo: 'turbo', kart: 0, de: 'rebufo', cadena: 0 }]);
  });
  it('lejos o al costado, no', () => {
    expect(juntos(25, 0)).toEqual([]);
    expect(juntos(6, 3.2)).toEqual([]);
  });
});

describe('el turbo por niveles', () => {
  it('uno arriba de otro va cada vez más rápido, hasta tres', () => {
    const k = carreraDe(1).karts[0]!;
    const topes = [1, 2, 3, 4].map(() => {
      darTurbo(k, 40, 'derrape', []);
      return topeDe(k);
    });
    expect(topes[0]).toBeGreaterThan(VEL_MAX * 1.2);
    expect(topes[1]).toBeGreaterThan(topes[0]!);
    expect(topes[2]).toBeGreaterThan(topes[1]!);
    expect(topes[3]).toBe(topes[2]);
    expect(k.nivel).toBe(3);
  });
  it('se pierde cuando se termina, al frenar y contra la pared', () => {
    const con = () => {
      const c = carreraDe(1);
      const k = poner(c, 0, 10, 0, 24);
      Object.assign(k, { turbo: 60, nivel: 3 });
      return { c, k };
    };
    const a = con();
    correr(a.c, 61, { acelera: true });
    expect(a.k.nivel).toBe(0);
    const b = con();
    correr(b.c, 1, { frena: true });
    expect(b.k).toMatchObject({ nivel: 0, turbo: 0 });
    const d = con();
    Object.assign(d.k, { rumbo: d.k.rumbo + 1.3 });
    const s = correr(d.c, 40, { acelera: true });
    expect(de(s, 'pared').length).toBeGreaterThan(0);
    expect(d.k).toMatchObject({ nivel: 0, turbo: 0 });
  });
});

describe('las flechas', () => {
  const conFlecha = crearPista({
    id: 'flecha',
    mitad: 6,
    banquina: 3,
    puntos: [
      { x: 0, z: 0 },
      { x: 0, z: 100 },
      { x: 60, z: 160 },
      { x: 120, z: 100 },
      { x: 120, z: -60 },
      { x: 60, z: -120 },
      { x: 0, z: -60 },
    ],
    flechas: [{ en: 40, d: 2 }],
    cajas: [],
    empanadas: [],
  });
  const pasar = (d: number) => {
    const c = carreraDe(1, 0, { pista: conFlecha });
    poner(c, 0, 30, d, 24);
    return de(correr(c, 60, { acelera: true }), 'turbo');
  };
  it('pisarla da un turbo solo, y por al lado no', () => {
    expect(pasar(2)).toEqual([{ tipo: 'turbo', kart: 0, de: 'flecha', cadena: 0 }]);
    expect(pasar(-2)).toEqual([]);
  });
  it('en las pistas están en el asfalto, sin tapar rampas ni cajas', () => {
    for (const p of pistas) {
      const t = trazadoDe(p);
      expect(t.flechas.length).toBeGreaterThan(1);
      for (const f of t.flechas) {
        expect(Math.abs(f.d) + FLECHA_ANCHO).toBeLessThan(t.muestras[0]!.mitad);
        for (const r of t.rampas)
          expect(f.s + FLECHA_LARGO < r.s || f.s > r.s + r.largo).toBe(true);
        for (const o of t.cajas) expect(Math.abs(o.s - f.s)).toBeGreaterThan(8);
      }
    }
  });
});

describe('los trucos', () => {
  const conRampa = crearPista({
    id: 'rampa',
    mitad: 6,
    banquina: 3,
    puntos: [
      { x: 0, z: 0 },
      { x: 0, z: 100 },
      { x: 60, z: 160 },
      { x: 120, z: 100 },
      { x: 120, z: -60 },
      { x: 60, z: -120 },
      { x: 0, z: -60 },
    ],
    rampas: [{ tipo: 'rampa', en: 40 }],
    cajas: [],
    empanadas: [],
  });
  const volar = (truco: number | null) => {
    const c = carreraDe(1, 0, { pista: conRampa });
    const k = poner(c, 0, 25, 0, 25);
    let enElAire = 0;
    const s: Carrera['sucesos'] = [];
    for (let i = 0; i < 110; i++) {
      s.push(...correr(c, 1, { acelera: true, derrapa: enElAire === truco }));
      enElAire = k.alto > 0.6 ? enElAire + 1 : enElAire;
    }
    return { s, k };
  };
  it('saltar de nuevo en el aire es un truco, y da mucho más turbo que caer nomás', () => {
    const con = volar(1);
    expect(de(con.s, 'truco')).toHaveLength(1);
    expect(de(con.s, 'turbo')).toEqual([{ tipo: 'turbo', kart: 0, de: 'truco', cadena: 0 }]);
    const sin = volar(null);
    expect(de(sin.s, 'turbo')).toEqual([{ tipo: 'turbo', kart: 0, de: 'salto', cadena: 0 }]);
    expect(con.k.turbo).toBeGreaterThan(sin.k.turbo + 40);
  });
  it('tarde no llega a terminarlo, y el saltito común no cuenta', () => {
    const aire = de(volar(null).s, 'aterriza')[0] as { aire: number };
    expect(aire.aire).toBeGreaterThan(VUELO_LARGO + TICKS_DE_TRUCO / 2);
    const tarde = volar(aire.aire - 12);
    expect(de(tarde.s, 'turbo')).toMatchObject([{ de: 'salto' }]);
    const c = carreraDe(1);
    poner(c, 0, 10, 0, 24);
    expect(
      de(
        correr(c, 40, (i) => ({ acelera: true, derrapa: i % 4 < 2 })),
        'truco',
      ),
    ).toEqual([]);
  });
});

describe('los poderes para defenderse', () => {
  /** El 0 atrás y el 1 adelante, por la recta. */
  const perseguido = () => {
    const c = carreraDe(2);
    c.cajas = [];
    c.empanadas = [];
    poner(c, 0, 5, 0);
    poner(c, 1, 50, 0);
    correr(c, 1);
    return c;
  };
  const usar = (c: Carrera, n: number, poder: Poder, atras = false) => {
    c.karts[n]!.poder = poder;
    usarPoder(c, c.karts[n]!, atras);
  };
  it('el barril para atrás le da al que viene, y no al que lo tiró', () => {
    const c = perseguido();
    // Más cerca: el óvalo no es del todo derecho y el barril sí.
    poner(c, 1, 25);
    usar(c, 1, 'barril', true);
    expect(de(correr(c, 260), 'golpe')).toEqual([
      { tipo: 'golpe', kart: 0, autor: 1, con: 'barril' },
    ]);
  });
  it.each(['barril', 'charco'] as const)('con %s se frena el bug que venía', (con) => {
    const c = perseguido();
    usar(c, 0, 'bug');
    usar(c, 1, con, true);
    const s = correr(c, 200);
    expect(de(s, 'golpe')).toEqual([]);
    expect(de(s, 'frenado')).toMatchObject([{ autor: 1, de: 0, con }]);
    expect([c.tiros, c.charcos]).toEqual([[], []]);
  });
  it('el botón de atrás llega hasta el poder', () => {
    const c = perseguido();
    c.karts[0]!.poder = 'barril';
    correr(c, 1, { poder: true, atras: true });
    const [t] = c.tiros;
    expect(Math.cos(t!.rumbo - c.karts[0]!.rumbo)).toBeCloseTo(-1, 3);
  });
  it('la CPU también se defiende', () => {
    const c = carreraDe(1, 1);
    c.cajas = [];
    poner(c, 0, 5, 0);
    poner(c, 1, 40, 0, 10);
    correr(c, 1);
    c.karts[1]!.poder = 'charco';
    usar(c, 0, 'bug');
    expect(de(correr(c, 200), 'frenado')).toHaveLength(1);
  });
});

describe('la eliminación', () => {
  const grilla = (n: number, humanos = 1) =>
    Array.from({ length: n }, (_, i) => ({
      id: `k${i}`,
      stats: { velocidad: 5, fuerza: 5, aguante: 5 },
      humano: i < humanos,
    }));
  it('en cada vuelta queda afuera el último, y gana el que queda', () => {
    const c = crearCarrera(OVALO, grilla(5, 0), { modo: 'eliminacion', semilla: 2 });
    expect(c.vueltas).toBe(4);
    const cayeron: { kart: number; quedan: number }[] = [];
    while (c.karts.every((k) => k.llegada === null) && c.tick < 60 * 200) {
      const ultimo = c.orden.filter((n) => c.karts[n]!.fuera === null).at(-1);
      for (const s of correr(c, 1))
        if (s.tipo === 'eliminado') {
          cayeron.push(s);
          expect(s.kart).toBe(ultimo);
        }
    }
    expect(cayeron.map((s) => s.quedan)).toEqual([4, 3, 2, 1]);
    expect(new Set(cayeron.map((s) => s.kart)).size).toBe(4);
    // La tabla: el ganador, y los demás al revés de como fueron saliendo.
    correr(c, 1);
    expect(c.orden.slice(1)).toEqual(cayeron.map((s) => s.kart).reverse());
    expect(c.karts[c.orden[0]!]).toMatchObject({ puesto: 1, fuera: null });
  });
  it('al eliminado no se lo choca, no junta nada ni le pegan', () => {
    const c = crearCarrera(OVALO, grilla(3, 3), { modo: 'eliminacion' });
    correr(c, TICKS_LARGADA);
    const k = poner(c, 0, 20);
    k.fuera = c.tick;
    poner(c, 1, 20.2);
    const antes = [k.x, k.z];
    expect(de(correr(c, 60), 'choque')).toEqual([]);
    expect([k.x, k.z]).toEqual(antes);
  });
  it('en una carrera común nadie queda afuera', () => {
    const c = crearCarrera(OVALO, grilla(3, 0), { vueltas: 2 });
    while (c.karts.some((k) => k.llegada === null) && c.tick < 60 * 120) correr(c, 1);
    expect(c.karts.map((k) => k.fuera)).toEqual([null, null, null]);
  });
});

it('contra el reloj no hay cajas', () => {
  const c = crearCarrera(
    OVALO,
    [{ id: 'k', stats: { velocidad: 5, fuerza: 5, aguante: 5 }, humano: true }],
    { modo: 'contrarreloj' },
  );
  expect(c.cajas).toEqual([]);
  expect(c.empanadas.length).toBeGreaterThan(0);
});
