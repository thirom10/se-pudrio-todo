import { describe, expect, it } from 'vitest';
import { OVALO, carreraDe, correr } from './ayudas';
import { crearCarrera, formatoTiempo, relojDe, vueltaDe } from './carrera';
import { MAX_EMPANADAS, TICKS_LARGADA, TICKS_RULETA } from './constantes';
import { distancia } from './pista';
import { PODERES, pesoDe, usarPoder } from './poderes';
import type { Carrera, Dificultad, Poder } from './tipos';
import { pistas, trazadoDe } from '../pistas/registro';

/** Lleva el kart por la pista sin manejarlo, para contar vueltas. */
function empujar(c: Carrera, metros: number, paso = 1.5): Carrera['sucesos'] {
  const vistos: Carrera['sucesos'] = [];
  const k = c.karts[0]!;
  for (let hecho = 0; hecho < metros; hecho += paso) {
    const m = OVALO.muestras[(k.i + 1) % OVALO.muestras.length]!;
    Object.assign(k, { x: m.x, z: m.z, vel: 0, ex: 0, ez: 0 });
    vistos.push(...correr(c, 1));
  }
  return vistos;
}

describe('la largada', () => {
  it('nadie se mueve hasta el verde, y las luces van de a una', () => {
    const c = carreraDe(1, 3, { verde: false });
    const antes = c.karts.map((k) => k.x + k.z);
    const s = correr(c, TICKS_LARGADA - 1, { acelera: true });
    expect(c.karts.map((k) => k.x + k.z)).toEqual(antes);
    expect(s.map((x) => x.tipo)).toEqual(['semaforo', 'semaforo', 'semaforo']);
    expect(correr(c, 1)).toContainEqual({ tipo: 'verde' });
    expect(relojDe(c)).toBe(0);
  });

  it.each([
    [30, 'turbo'],
    [150, 'ahogado'],
    [5, null],
  ] as const)('acelerando %i ticks antes: %s', (antes, que) => {
    const c = carreraDe(1, 0, { verde: false });
    correr(c, TICKS_LARGADA - antes);
    const s = correr(c, antes, { acelera: true });
    expect(s.find((x) => x.tipo === 'turbo' || x.tipo === 'ahogado')?.tipo ?? null).toBe(que);
  });
});

describe('las vueltas', () => {
  it('cuenta tres y termina', () => {
    const c = carreraDe(1);
    expect(vueltaDe(c, c.karts[0]!)).toBe(1);
    const s = empujar(c, OVALO.largo * 3 + 12);
    expect(s.filter((x) => x.tipo === 'vuelta')).toHaveLength(3);
    expect(s).toContainEqual({ tipo: 'llegada', kart: 0, puesto: 1 });
    expect(c.karts[0]!.mejorVuelta).toBeGreaterThan(0);
  });

  it('volver para atrás y cruzar la meta de nuevo no suma', () => {
    const c = carreraDe(1);
    const k = c.karts[0]!;
    expect(empujar(c, 12).filter((x) => x.tipo === 'vuelta')).toEqual([]);
    for (let ida = 0; ida < 3; ida++)
      for (const paso of [-1, 1])
        for (let j = 0; j < 14; j++) {
          const m = OVALO.muestras.at((k.i + paso) % OVALO.muestras.length)!;
          Object.assign(k, { x: m.x, z: m.z, vel: 0 });
          correr(c, 1);
        }
    expect(vueltaDe(c, k)).toBe(1);
    expect(k.record).toBeLessThan(40);
  });
});

describe('cajas, empanadas y poderes', () => {
  it('la caja hace girar la ruleta y después hay poder', () => {
    const c = carreraDe(1);
    const k = c.karts[0]!;
    const caja = c.cajas[0]!;
    Object.assign(k, { x: caja.x, z: caja.z, i: Math.round(caja.s / OVALO.paso) });
    expect(correr(c, 1).map((s) => s.tipo)).toContain('caja');
    expect(k.poder).toBeNull();
    correr(c, TICKS_RULETA);
    expect(k.poder).not.toBeNull();
    expect(caja.vuelve).toBeGreaterThan(c.tick - TICKS_RULETA);
  });

  it('las empanadas suman hasta diez', () => {
    const c = carreraDe(1);
    const k = c.karts[0]!;
    k.empanadas = MAX_EMPANADAS - 1;
    for (const e of c.empanadas) {
      Object.assign(k, { x: e.x, z: e.z, i: Math.round(e.s / OVALO.paso) });
      correr(c, 1);
    }
    expect(k.empanadas).toBe(MAX_EMPANADAS);
  });

  it('al que va primero no le toca nada para alcanzar a otro, y al último, nada para defenderse', () => {
    expect(pesoDe('bug', 0)).toBe(0);
    expect(pesoDe('lag', 0)).toBe(0);
    expect(pesoDe('charco', 1)).toBe(0);
    for (const p of Object.keys(PODERES) as Poder[])
      for (const l of [0, 0.3, 0.7, 1]) expect(pesoDe(p, l)).toBeGreaterThanOrEqual(0);
  });

  /** Tres karts quietos: 0 atrás de todo, 1 en el medio y 2 adelante. */
  const enFila = () => {
    const c = carreraDe(3);
    [8, 30, 60].forEach((s, n) => {
      const i = Math.round(s / OVALO.paso);
      const m = OVALO.muestras[i]!;
      Object.assign(c.karts[n]!, { x: m.x, y: m.y, z: m.z, i, s, d: 0, avance: s, record: s });
    });
    correr(c, 1);
    expect(c.orden).toEqual([2, 1, 0]);
    return c;
  };
  const usar = (c: Carrera, n: number, poder: Poder, empanadas = 0) => {
    Object.assign(c.karts[n]!, { poder, empanadas });
    usarPoder(c, c.karts[n]!);
  };

  it('el bug le pega al de adelante, y a nadie más', () => {
    const c = enFila();
    usar(c, 0, 'bug');
    const golpes = correr(c, 200).filter((s) => s.tipo === 'golpe');
    expect(golpes).toEqual([{ tipo: 'golpe', kart: 1, autor: 0, con: 'bug' }]);
    expect(c.tiros).toEqual([]);
  });

  it('con diez empanadas salen tres barriles y tres charcos', () => {
    const c = enFila();
    usar(c, 0, 'barril', 10);
    usar(c, 2, 'charco', 10);
    expect(c.tiros).toHaveLength(3);
    expect(c.charcos).toHaveLength(3);
  });

  it('el charco hace patinar al que lo pisa y desaparece', () => {
    const c = enFila();
    usar(c, 2, 'charco');
    const o = c.charcos[0]!;
    Object.assign(c.karts[1]!, { x: o.x, y: o.y, z: o.z, i: Math.round(o.s / OVALO.paso) });
    expect(correr(c, 1)).toContainEqual({ tipo: 'golpe', kart: 1, autor: 2, con: 'charco' });
    expect(c.charcos).toEqual([]);
  });

  it('el lag es para todos los demás', () => {
    const c = enFila();
    usar(c, 0, 'lag');
    expect(c.karts.map((k) => k.lag > 0)).toEqual([false, true, true]);
  });

  it('hotfix y firewall', () => {
    const c = enFila();
    usar(c, 0, 'hotfix');
    usar(c, 1, 'firewall');
    expect(c.karts[0]!.turbo).toBeGreaterThan(60);
    expect(c.karts[1]!.escudo).toBeGreaterThan(300);
  });
});

describe('la CPU', () => {
  const llena = (id: string, dificultad: Dificultad, semilla: number) =>
    crearCarrera(
      trazadoDe(pistas.find((p) => p.id === id)!),
      Array.from({ length: 7 }, (_, i) => ({
        id: `k${i}`,
        stats: { velocidad: 3 + i, fuerza: 9 - i, aguante: 5 },
        humano: false,
      })),
      { vueltas: 1, dificultad, semilla },
    );

  it.each(pistas.map((p) => p.id))('termina la vuelta en «%s», sin perderse', (id) => {
    const c = llena(id, 'normal', 3);
    let adentro = 0;
    let total = 0;
    while (c.karts.some((k) => k.llegada === null) && c.tick < 60 * 90) {
      correr(c, 1);
      for (const k of c.karts) {
        total += 1;
        if (!k.afuera) adentro += 1;
      }
    }
    expect(c.karts.filter((k) => k.llegada === null)).toEqual([]);
    expect(adentro / total).toBeGreaterThan(0.93);
  });

  it('en difícil es más rápida que en fácil', () => {
    const tiempo = (d: Dificultad) => {
      const c = llena('barrio', d, 5);
      while (c.karts.every((k) => k.llegada === null) && c.tick < 60 * 90) correr(c, 1);
      return c.tick;
    };
    expect(tiempo('dificil')).toBeLessThan(tiempo('facil') - 120);
  });

  it('con la misma semilla y los mismos volantes sale la misma carrera', () => {
    const foto = (semilla: number) => {
      const c = carreraDe(1, 6, { semilla });
      correr(c, 900, (i) => ({ acelera: true, giro: Math.sin(i / 40), derrapa: i % 100 < 30 }));
      return JSON.stringify([c.karts, c.tiros, c.charcos, c.azar]);
    };
    expect(foto(9)).toBe(foto(9));
    expect(foto(9)).not.toBe(foto(10));
  });
});

it('los tiempos se leen como en un cronómetro', () => {
  expect(formatoTiempo(0)).toBe('0:00.00');
  expect(formatoTiempo(60 * 83 + 27)).toBe('1:23.45');
  expect(formatoTiempo(60 * 60)).toBe('1:00.00');
});

it('los de las pistas de verdad van para adelante', () => {
  for (const p of pistas) {
    const t = trazadoDe(p);
    expect(distancia(t, t.largo - 2, 3)).toBeCloseTo(5, 5);
    expect(distancia(t, 3, t.largo - 2)).toBeCloseTo(-5, 5);
  }
});
