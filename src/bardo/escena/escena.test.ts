import { describe, expect, it } from 'vitest';
import { escenarios } from '../../stages/registro';
import { useBardo } from '../estado';
import { CARTELES } from './carteles';
import { tomaDe } from './encuadre';
import { armarRonda, estorban } from './ronda';
import { anotarSuceso, pesoDe, suavizar } from './visto';
import type { Visto } from './visto';

const pelea = (cuantos: number, escenario = 'escuela') => {
  useBardo.getState().volver();
  useBardo.getState().elegir({ cuantos, escenario });
  useBardo.getState().pelearSolo(3);
  const s = useBardo.getState().pelea!;
  s.fase = 'pelea';
  return s;
};

describe('la cámara', () => {
  it('sigue al que uno maneja, se corre hacia los que tiene cerca y se aleja si se abren', () => {
    const s = pelea(4);
    const yo = s.peleadores[0]!.f;
    Object.assign(yo, { x: 0, z: 0 });
    s.peleadores.slice(1).forEach((p) => Object.assign(p.f, { x: 1.2, z: 0 }));
    const juntos = tomaDe(s, 0);
    expect(juntos.x).toBeGreaterThan(0);
    expect(juntos.x).toBeLessThan(1.2);
    s.peleadores.slice(1).forEach((p) => Object.assign(p.f, { x: 5, z: 1 }));
    expect(tomaDe(s, 0).lejos).toBeGreaterThan(juntos.lejos);
    // A uno que está en la otra punta no se lo persigue.
    s.peleadores.slice(1).forEach((p) => Object.assign(p.f, { x: 7.5, z: 4 }));
    expect(tomaDe(s, 0).x).toBe(0);
  });

  it('en la oficina no pasa el techo, y en pantallas angostas se aleja', () => {
    for (const cuantos of [2, 8]) {
      const s = pelea(cuantos, 'oficina');
      s.fase = 'cuenta';
      const t = tomaDe(s, 0);
      expect(t.y + t.alto).toBeLessThan(3.7);
    }
    const s = pelea(4);
    expect(tomaDe(s, 0, 0.6).lejos).toBeGreaterThan(tomaDe(s, 0, 1.8).lejos);
  });
});

describe('la gente', () => {
  it.each(escenarios.map((e) => [e.id, e] as const))(
    'en «%s» están todos afuera, sin pisar nada, mirando la pelea',
    (id, e) => {
      const ronda = armarRonda(e);
      // Contra las paredes de la oficina no entra nadie.
      if (id === 'oficina') return expect(ronda).toHaveLength(0);
      const gente = ronda.flatMap((m) => m.gente);
      expect(gente.length).toBeGreaterThan(20);
      const { xMin, xMax, zMin, zMax } = e.pelea3d!.limites;
      for (const p of gente) {
        expect(p.x < xMin || p.x > xMax || p.z < zMin || p.z > zMax).toBe(true);
        expect(Math.sin(p.giro) * -p.x + Math.cos(p.giro) * -p.z).toBeGreaterThan(0);
      }
    },
  );
  it('los del frente se corren cuando tapan, y si se los ve por encima se quedan', () => {
    const foco = { y: 1, z: 4 };
    expect(estorban({ y: 3.6, z: 10 }, foco, 5.6)).toBe(true);
    expect(estorban({ y: 5, z: 7 }, { y: 1, z: -2 }, 5.6)).toBe(false);
    // Con la pelea en el fondo quedan a espaldas de la cámara.
    expect(estorban({ y: 3.6, z: 3 }, { y: 1, z: -3 }, 5.6)).toBe(false);
  });
  it('los carteles entran en la textura', () => {
    expect(() => CARTELES.acomodar()).not.toThrow();
  });
});

describe('cómo se ve cada uno', () => {
  const escenario = escenarios.find((e) => e.id === 'escuela')!;
  it('alcanza al motor enseguida, y una corrección se disimula', () => {
    const s = pelea(2);
    const vistos: Visto[] = [];
    suavizar(vistos, s, escenario, null, 1 / 60);
    s.peleadores[0]!.f.x += 0.3;
    for (let i = 0; i < 8; i++) suavizar(vistos, s, escenario, null, 1 / 60);
    expect(vistos[0]!.x).toBeCloseTo(s.peleadores[0]!.f.x, 2);
    const corridos = s.peleadores.map(() => ({ x: 0.5, y: 0, z: 0, rumbo: 0 }));
    for (let i = 0; i < 8; i++) suavizar(vistos, s, escenario, corridos, 1 / 60);
    expect(vistos[0]!.x).toBeCloseTo(s.peleadores[0]!.f.x + 0.5, 2);
    // De una punta a la otra no se arrastra: aparece.
    s.peleadores[0]!.f.x -= 5;
    suavizar(vistos, s, escenario, null, 1 / 60);
    expect(vistos[0]!.x).toBeCloseTo(s.peleadores[0]!.f.x, 5);
  });
  it('los golpazos pesan: los dos quedan clavados un instante, y la pelea sigue', () => {
    const s = pelea(2);
    const vistos: Visto[] = [];
    suavizar(vistos, s, escenario, null, 1 / 60);
    expect(pesoDe({ tipo: 'golpe', de: 0, a: 1, danio: 4 })).toBe(0);
    const { x } = s.peleadores[1]!.f;
    anotarSuceso(vistos, { tipo: 'golpe', de: 0, a: 1, danio: 14 });
    s.peleadores[1]!.f.x += 0.5;
    suavizar(vistos, s, escenario, null, 1 / 60);
    expect(vistos[1]!.x).toBeCloseTo(x, 5);
    for (let i = 0; i < 15; i++) suavizar(vistos, s, escenario, null, 1 / 60);
    expect(vistos[1]!.x).toBeCloseTo(x + 0.5, 2);
    // Más que esto ya se siente como que se traba.
    for (const tipo of ['golpe', 'contra', 'estampar', 'choque'] as const)
      expect(pesoDe({ tipo, de: 0, a: 1, danio: 80 })).toBeLessThan(0.14);
  });
  it('un golpe lo hace temblar un rato, y el rodillazo se ve en el que lo da', () => {
    const s = pelea(2);
    const vistos: Visto[] = [];
    suavizar(vistos, s, escenario, null, 1 / 60);
    anotarSuceso(vistos, { tipo: 'rodillazo', de: 0, a: 1, danio: 4 });
    expect(vistos[1]!.golpe).toBeGreaterThan(0.4);
    expect(vistos[0]!.gesto?.pose).toBe('rodilla');
    for (let i = 0; i < 60; i++) suavizar(vistos, s, escenario, null, 1 / 60);
    expect(vistos[1]!.golpe).toBe(0);
    expect(vistos[0]!.gesto).toBeNull();
  });
});
