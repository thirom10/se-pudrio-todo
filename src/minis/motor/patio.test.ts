import { describe, expect, it } from 'vitest';
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import {
  AGARRE,
  SUELTOS,
  TARIMAS,
  aMano,
  armarPodio,
  avanzarPatio,
  emoteDeCpu,
  patioVacio,
  pedirEmote,
  pedirEmpujon,
  pilotearPodio,
  sincronizar,
} from './patio';
import type { Patio } from './patio';

const B: Entrada = { ...QUIETO, b: true, tocoB: true };
const A: Entrada = { ...QUIETO, a: true, tocoA: true };
const DER: Entrada = { ...QUIETO, x: 1 };

describe('el patio', () => {
  it('en la sala entran y salen sin mover a los demás, y sin nacer encima de otro', () => {
    const p = patioVacio();
    sincronizar(p, ['a', 'b', 'c']);
    for (let k = 0; k < 60; k++) avanzarPatio(p, [DER, QUIETO, QUIETO]);
    const { x } = p.gente[0]!;
    sincronizar(p, ['a', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
    expect(p.gente.map((c) => c.id)).toEqual(['a', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
    expect(p.gente[0]!.x).toBe(x);
    for (const [i, c] of p.gente.entries())
      for (const o of p.gente.slice(i + 1))
        expect(Math.hypot(c.x - o.x, c.z - o.z)).toBeGreaterThan(0.3);
  });

  it('el podio: los tres primeros arriba en orden y el resto abajo', () => {
    const p = armarPodio(['a', 'b', 'c', 'd', 'e'], [4, 1, 5, 3, 2], 1);
    for (let k = 0; k < 30; k++) avanzarPatio(p, []);
    const [d, primero, e, tercero, segundo] = p.gente;
    expect(primero!.y).toBeCloseTo(TARIMAS[0]!.alto);
    expect(segundo!.y).toBeCloseTo(TARIMAS[1]!.alto);
    expect(tercero!.y).toBeCloseTo(TARIMAS[2]!.alto);
    expect(d!.y + e!.y).toBe(0);
  });

  it('empujando se baja al que ganó, que queda en el piso un rato y se levanta', () => {
    const p = armarPodio(['a', 'b'], [1, 2], 1);
    const [a, b] = p.gente as [(typeof p.gente)[0], (typeof p.gente)[0]];
    Object.assign(b, { x: a.x - 0.8, z: a.z, y: a.y, rumbo: Math.PI / 2 });
    pedirEmpujon(p, 'b');
    avanzarPatio(p, []);
    expect(a.tumbado).toBeGreaterThan(0);
    for (let k = 0; k < 90; k++) avanzarPatio(p, []);
    expect(a.y).toBeLessThan(TARIMAS[0]!.alto);
    expect(a.tumbado).toBe(0);
  });

  it('a una tarima se sube saltando, no caminando', () => {
    const subir = (saltando: boolean) => {
      const p = armarPodio(['a', 'b', 'c', 'd'], [1, 2, 3, 4], 1);
      const d = p.gente[3]!;
      Object.assign(d, { x: TARIMAS[2]!.x + 2.2, z: TARIMAS[2]!.z });
      Object.assign(p.gente[2]!, { x: -5, z: 2, y: 0 });
      const izq = { ...DER, x: -1 };
      for (let k = 0; k < 55; k++)
        avanzarPatio(p, [QUIETO, QUIETO, QUIETO, saltando && k === 12 ? { ...A, x: -1 } : izq]);
      return d.y;
    };
    expect(subir(false)).toBe(0);
    expect(subir(true)).toBeCloseTo(TARIMAS[2]!.alto);
  });

  /** `a` con `b` adelante, sin nada más cerca. */
  const deFrente = (): Patio => {
    const p = armarPodio(['a', 'b', 'c'], [1, 2, 3], 1);
    p.sueltos = [];
    Object.assign(p.gente[0]!, { x: -2, z: 1.5, y: 0, rumbo: Math.PI / 2 });
    Object.assign(p.gente[1]!, { x: -1.1, z: 1.5, y: 0 });
    Object.assign(p.gente[2]!, { x: 5, z: -1, y: 0 });
    return p;
  };
  const pasar = (p: Patio, ticks: number, e: Entrada[] = []) => {
    for (let k = 0; k < ticks; k++) avanzarPatio(p, e);
  };

  it('agarra a otro, lo lleva arriba y lo lanza: cae lejos y queda en el piso', () => {
    const p = deFrente();
    const [a, b] = p.gente as [Patio['gente'][0], Patio['gente'][0]];
    avanzarPatio(p, [B]);
    expect(a.tiene).toEqual({ id: 'b' });
    pasar(p, 20, [{ ...QUIETO, y: -1 }]);
    expect([b.x, b.z]).toEqual([a.x, a.z]);
    expect(b.y).toBeCloseTo(a.y + AGARRE.alto);
    const { x } = a;
    avanzarPatio(p, [{ ...B, x: 1 }]);
    expect(a.tiene).toBeNull();
    expect(b.vuela).toBe(true);
    while (b.vuela) avanzarPatio(p, []);
    expect(b.x).toBeGreaterThan(x + 2.5);
    expect(b.tumbado).toBeGreaterThan(0);
    pasar(p, 60);
    expect(b.tumbado).toBe(0);
  });

  it('el agarrado zafa a los toques, y si no, se cae solo a los segundos', () => {
    const p = deFrente();
    avanzarPatio(p, [B]);
    pasar(p, AGARRE.zafa - 1, [QUIETO, A]);
    expect(p.gente[1]!.loTiene).toBe('a');
    avanzarPatio(p, [QUIETO, A]);
    expect(p.gente[1]!.loTiene).toBeNull();
    expect(p.gente[0]!.tiene).toBeNull();
    const q = deFrente();
    avanzarPatio(q, [B]);
    pasar(q, AGARRE.dura + 2);
    expect(q.gente[1]!.loTiene).toBeNull();
  });

  it('el lanzado se lleva puesto al que encuentra, pero no al que lo tiró', () => {
    const p = deFrente();
    const [a, , c] = p.gente;
    Object.assign(c!, { x: 1.5, z: 1.5 });
    avanzarPatio(p, [B]);
    avanzarPatio(p, [{ ...B, x: 1 }]);
    let cayo = false;
    for (let k = 0; k < 60; k++) {
      avanzarPatio(p, []);
      cayo ||= c!.tumbado > 0;
    }
    expect(cayo).toBe(true);
    expect(a!.tumbado).toBe(0);
  });

  it('lo del piso se agarra y se lanza, y voltea al que le pega', () => {
    for (const tipo of Object.keys(SUELTOS) as (keyof typeof SUELTOS)[]) {
      const p = deFrente();
      const [a, b] = p.gente;
      p.sueltos = [{ ...patioVacio().sueltos[0]!, tipo, x: -2, z: 1 }];
      Object.assign(b!, { x: 1, z: 1.5 });
      avanzarPatio(p, [B]);
      expect(a!.tiene, tipo).toEqual({ cosa: 0 });
      expect(aMano(p, 1)).toBeNull();
      avanzarPatio(p, [{ ...B, x: 1 }]);
      let cayo = false;
      for (let k = 0; k < 240; k++) {
        avanzarPatio(p, []);
        cayo ||= b!.tumbado > 0;
      }
      expect(cayo, tipo).toBe(true);
      const s = p.sueltos[0]!;
      expect(s.y, tipo).toBe(0);
      expect(s.vuelta, tipo).toBeLessThan(0.05);
      expect(s.tiro).toBeNull();
    }
  });

  it('un emote dura hasta que se toca algo; en el aire no se puede', () => {
    const p = deFrente();
    pedirEmote(p, 'a', 2);
    pasar(p, 30);
    expect(p.gente[0]!.emote).toMatchObject({ cual: 2 });
    avanzarPatio(p, [DER]);
    expect(p.gente[0]!.emote).toBeNull();
    avanzarPatio(p, [{ ...B, x: 0 }]);
    pedirEmote(p, 'b', 0);
    expect(p.gente[1]!.emote).toBeNull();
  });

  it('si se va el que tiene agarrado a otro, el otro queda libre', () => {
    const p = deFrente();
    avanzarPatio(p, [B]);
    sincronizar(p, ['b', 'c']);
    pasar(p, 90);
    expect(p.gente[0]).toMatchObject({ id: 'b', loTiene: null, y: 0 });
  });

  it('ocho de la CPU arman lío y nunca queda nadie colgado ni afuera', () => {
    for (const semilla of [3, 77, 1234]) {
      const ids = Array.from({ length: 8 }, (_, i) => `cpu-${i}`);
      const p = armarPodio(ids, [1, 2, 3, 4, 5, 6, 7, 8], semilla);
      let agarres = 0;
      let lanzadas = 0;
      let emotes = 0;
      for (let k = 0; k < 35 * 60; k++) {
        avanzarPatio(
          p,
          ids.map((_, i) => pilotearPodio(p, i, 0)),
        );
        ids.forEach((id, i) => {
          const cual = emoteDeCpu(p, i, 5);
          if (cual === null) return;
          expect(cual).toBeLessThan(5);
          pedirEmote(p, id, cual);
          emotes++;
        });
        for (const s of p.sucesos) {
          if (s.que === 'agarra') agarres++;
          if (s.que === 'embiste') lanzadas++;
        }
        for (const c of p.gente) {
          expect(Math.abs(c.x)).toBeLessThan(6.3);
          expect(Number.isFinite(c.y)).toBe(true);
          if (c.loTiene)
            expect(p.gente.find((o) => o.id === c.loTiene)!.tiene).toEqual({ id: c.id });
          if (c.tiene && 'id' in c.tiene) {
            const { id } = c.tiene;
            expect(p.gente.find((o) => o.id === id)!.loTiene).toBe(c.id);
          }
        }
      }
      expect(agarres).toBeGreaterThan(5);
      expect(lanzadas).toBeGreaterThan(3);
      expect(emotes).toBeGreaterThan(2);
    }
  });
});
