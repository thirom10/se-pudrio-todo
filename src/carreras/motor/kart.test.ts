import { describe, expect, it } from 'vitest';
import { PLAYON, carreraDe, correr } from './ayudas';
import { EMPANADAS_POR_GOLPE, TICKS_LARGADA, VEL_MAX, ZONA_ROJA } from './constantes';
import { crearCarrera } from './carrera';
import { golpear, topeDe } from './kart';
import { crearPista } from './pista';
import type { Carrera } from './tipos';

const yo = (c: Carrera) => c.karts[0]!;
const lanzado = () => {
  const c = carreraDe(1);
  c.empanadas = [];
  c.cajas = [];
  correr(c, 90, { acelera: true });
  return c;
};
/** Salta doblando a la izquierda y queda derrapando. */
const derrapando = () => {
  const c = carreraDe(1, 0, { pista: PLAYON });
  correr(c, 90, { acelera: true });
  correr(c, 30, { acelera: true, giro: 1, derrapa: true });
  expect(yo(c).derrape).toBe(1);
  return c;
};
const hastaLaCarga = (c: Carrera, carga: number) => {
  for (let i = 0; i < 120 && yo(c).carga < carga; i++)
    correr(c, 1, { acelera: true, giro: 0.3, derrapa: true });
};

describe('el kart', () => {
  it('acelera hasta su tope, frena y va para atrás', () => {
    const c = lanzado();
    correr(c, 60, { acelera: true });
    expect(yo(c).vel).toBeGreaterThan(VEL_MAX * 0.9);
    expect(yo(c).vel).toBeLessThanOrEqual(topeDe(yo(c)) + 1e-9);
    correr(c, 60, { frena: true });
    expect(yo(c).vel).toBeLessThanOrEqual(0);
    correr(c, 60, { frena: true });
    expect(yo(c).vel).toBeLessThan(-4);
  });

  it('dobla para el lado que se pide', () => {
    const c = lanzado();
    const antes = yo(c).rumbo;
    correr(c, 10, { acelera: true, giro: 1 });
    expect(yo(c).rumbo).toBeGreaterThan(antes);
    correr(c, 40, { acelera: true, giro: -1 });
    expect(yo(c).rumbo).toBeLessThan(antes);
  });

  it('por la banquina va más lento', () => {
    const c = lanzado();
    yo(c).afuera = true;
    expect(topeDe(yo(c))).toBeLessThan(VEL_MAX * 0.6);
  });

  it('nunca atraviesa la pared, ni yendo de frente ni saltando', () => {
    const c = lanzado();
    correr(c, 600, (i) => ({ acelera: true, giro: 1, derrapa: i % 90 < 40 }));
    for (let i = 0; i < 300; i++) {
      correr(c, 1, { acelera: true, giro: -1 });
      expect(Math.abs(yo(c).d)).toBeLessThan(9);
    }
  });

  it('rozar la pared casi no frena; de frente, sí', () => {
    const golpe = (angulo: number) => {
      const c = lanzado();
      Object.assign(yo(c), { x: 7, rumbo: angulo, vel: 24 });
      correr(c, 20, { acelera: true });
      return yo(c).vel;
    };
    expect(golpe(0.12)).toBeGreaterThan(golpe(1.4) + 1.5);
  });
});

describe('el derrape', () => {
  it('sin doblar es un saltito nomás', () => {
    const c = lanzado();
    correr(c, 40, { acelera: true, derrapa: true });
    expect(yo(c)).toMatchObject({ derrape: 0, enPiso: true });
  });

  it('tocar el turbo en la zona roja empuja, hasta tres veces', () => {
    const c = derrapando();
    for (let n = 1; n <= 3; n++) {
      hastaLaCarga(c, ZONA_ROJA + 0.1);
      const s = correr(c, 1, { acelera: true, derrapa: true, turbo: true });
      expect(s).toContainEqual({ tipo: 'turbo', kart: 0, de: 'derrape', cadena: n });
    }
    expect(yo(c).ahogado).toBe(true);
    correr(c, 30, { acelera: true, derrapa: true, giro: 1 });
    expect(yo(c).carga).toBe(0);
  });

  it('tocarlo antes no da nada y vacía la barra', () => {
    const c = derrapando();
    yo(c).carga = 0;
    hastaLaCarga(c, 0.3);
    const s = correr(c, 1, { acelera: true, derrapa: true, turbo: true });
    expect(s.filter((x) => x.tipo === 'turbo')).toEqual([]);
    expect(yo(c).carga).toBe(0);
  });

  it('pasarse lo ahoga', () => {
    const s = correr(derrapando(), 60, { acelera: true, derrapa: true, giro: 0.2 });
    expect(s.map((x) => x.tipo)).toContain('ahogado');
  });

  it('soltar en rojo también da turbo; antes, no', () => {
    for (const [carga, da] of [
      [ZONA_ROJA + 0.05, true],
      [0.25, false],
    ] as const) {
      const c = derrapando();
      yo(c).carga = 0;
      hastaLaCarga(c, carga);
      const s = correr(c, 1, { acelera: true });
      expect(s.some((x) => x.tipo === 'turbo')).toBe(da);
      expect(yo(c).derrape).toBe(0);
    }
  });
});

describe('rampas y golpes', () => {
  it('en la rampa vuela, y al caer sale con turbo', () => {
    const pista = crearPista({
      id: 'recta',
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
      rampas: [{ tipo: 'rampa', en: 85 }],
      cajas: [],
      empanadas: [],
    });
    const c = crearCarrera(pista, [
      { id: 'a', stats: { velocidad: 5, fuerza: 5, aguante: 5 }, humano: true },
    ]);
    correr(c, TICKS_LARGADA);
    const s = correr(c, 420, { acelera: true });
    expect(s).toContainEqual({ tipo: 'turbo', kart: 0, de: 'salto', cadena: 0 });
  });

  it('un golpe lo deja en trompo, sin turbo y con menos empanadas, y no le pegan dos seguidas', () => {
    const c = lanzado();
    Object.assign(yo(c), { empanadas: 5, turbo: 50 });
    expect(golpear(yo(c), c.sucesos)).toBe(true);
    expect(yo(c)).toMatchObject({ turbo: 0, empanadas: 5 - EMPANADAS_POR_GOLPE });
    expect(yo(c).trompo).toBeGreaterThan(30);
    expect(golpear(yo(c), c.sucesos)).toBe(false);
    correr(c, 100, { acelera: true });
    expect(yo(c).trompo).toBe(0);
    expect(yo(c).vel).toBeGreaterThan(5);
  });

  it('el firewall se come el golpe', () => {
    const c = lanzado();
    yo(c).escudo = 100;
    expect(golpear(yo(c), c.sucesos)).toBe(false);
    expect(yo(c)).toMatchObject({ escudo: 0, trompo: 0 });
  });
});
