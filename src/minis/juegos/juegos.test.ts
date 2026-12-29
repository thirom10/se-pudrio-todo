import { describe, expect, it } from 'vitest';
import { MAX_JUGADORES } from '../conexion/mensajes';
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import { puntosDe } from '../motor/comun';
import { CUENTA } from '../motor/tipos';
import type { Mini, Partida } from '../motor/tipos';
import { bug } from './bug/motor';
import { dibujante, dibujo, pelar, pista, porPoco } from './dibujo/motor';
import { PALABRAS } from './dibujo/palabras';
import { CANCHA, futbol } from './futbol/motor';
import { jefe, PASILLO } from './jefe/motor';
import { COLUMNAS, LADO, centroDe, piso } from './piso/motor';
import { reflejos } from './reflejos/motor';
import { TODOS, miniDe } from './registro';
import { MESA, sumo } from './sumo/motor';
import { CABLE, trampas } from './trampas/motor';

const LARGO_MAXIMO = 60 * 160;
const nadie = (n: number): Entrada[] => Array.from({ length: n }, () => QUIETO);
/** Pasa ticks con lo que haga cada uno; por defecto, nada. */
function pasar<P extends Partida>(
  m: Mini<P>,
  p: P,
  ticks: number,
  que: (i: number) => Partial<Entrada> = () => ({}),
) {
  const n = p as unknown as { gente?: unknown[]; puntos?: unknown[] };
  const cuantos = (n.gente ?? n.puntos)!.length;
  for (let t = 0; t < ticks && p.fase !== 'fin'; t++)
    m.avanzar(
      p,
      Array.from({ length: cuantos }, (_, i) => ({ ...QUIETO, ...que(i) })),
    );
}
const empezar = <P extends Partida>(m: Mini<P>, n: number, semilla = 5): P => {
  const p = m.crear(n, semilla);
  pasar(m, p, CUENTA);
  return p;
};

/** Todos los números de la partida son números. */
function sanos(p: object): boolean {
  return Object.values(p).every((v) =>
    typeof v === 'number' ? Number.isFinite(v) : v && typeof v === 'object' ? sanos(v) : true,
  );
}

describe.each(TODOS.filter((id) => miniDe(id).conCpu))('%s', (id) => {
  const m = miniDe(id);
  it.each([2, 3, 5, MAX_JUGADORES])('con %i termina, y todos tienen su puesto', (n) => {
    const ganaron = new Set<number>();
    for (let semilla = 1; semilla <= 10; semilla++) {
      const p = m.crear(n, semilla * 7717);
      while (p.fase !== 'fin' && p.tick < LARGO_MAXIMO) {
        m.avanzar(
          p,
          Array.from({ length: n }, (_, i) => m.pilotear(p, i)),
        );
        for (const s of p.sucesos) if (s.quien !== undefined) expect(s.quien).toBeLessThan(n);
      }
      expect(p.fase).toBe('fin');
      expect(sanos(p)).toBe(true);
      expect(p.puestos).toHaveLength(n);
      expect(Math.min(...p.puestos!)).toBe(1);
      p.puestos!.forEach((x, i) => x === 1 && ganaron.add(i));
    }
    // No gana siempre el mismo lugar.
    expect(ganaron.size).toBeGreaterThan(1);
  });

  it('nadie juega durante la cuenta, y si nadie toca nada igual termina', () => {
    const p = m.crear(4, 3);
    const antes = JSON.stringify((p as Partida & { gente: unknown }).gente);
    for (let i = 0; i < CUENTA; i++)
      m.avanzar(
        p,
        nadie(4).map(() => ({ ...QUIETO, x: 1, tocoA: true })),
      );
    expect(JSON.stringify((p as Partida & { gente: unknown }).gente)).toBe(antes);
    if (id === 'reflejos') return; // Ahí se espera a que alguien toque.
    while (p.fase !== 'fin' && p.tick < LARGO_MAXIMO) m.avanzar(p, nadie(4));
    expect(p.fase).toBe('fin');
  });
});

describe('las reglas', () => {
  it('sumo: el que se va de la mesa queda afuera y gana el otro', () => {
    const p = empezar(sumo, 2);
    p.gente[0]!.x = MESA.x - 0.1;
    pasar(sumo, p, 40, (i) => (i === 0 ? { x: 1 } : {}));
    expect(p.puestos).toEqual([2, 1]);
  });

  it('sumo: la embestida empuja más que caminar', () => {
    const lejos = (embiste: boolean) => {
      const p = empezar(sumo, 2);
      Object.assign(p.gente[0]!, { x: -1, z: 0, rumbo: Math.PI / 2 });
      Object.assign(p.gente[1]!, { x: 0, z: 0 });
      pasar(sumo, p, 1, (i) => (i === 0 ? { x: 1, tocoA: embiste } : {}));
      pasar(sumo, p, 50, (i) => (i === 0 ? { x: 1 } : {}));
      return p.gente[1]!.x;
    };
    expect(lejos(true)).toBeGreaterThan(lejos(false) + 0.4);
    expect(lejos(true)).toBeLessThan(MESA.x);
  });

  it('bug: tocando a otro se lo pasa, y no se lo devuelven enseguida', () => {
    const p = empezar(bug, 2);
    pasar(bug, p, 2);
    const de = p.bichos[0]!.de;
    const otro = 1 - de;
    Object.assign(p.gente[de]!, { x: 0, z: 0 });
    Object.assign(p.gente[otro]!, { x: 0.5, z: 0 });
    pasar(bug, p, 1);
    expect(p.bichos[0]!.de).toBe(otro);
    pasar(bug, p, 10);
    expect(p.bichos[0]!.de).toBe(otro);
    p.bichos[0]!.mecha = 1;
    pasar(bug, p, 1);
    expect(p.puestos![de]).toBe(1);
  });

  it('jefe: al que ve moverse lo manda al principio, y al quieto no', () => {
    const p = empezar(jefe, 2);
    for (const c of p.gente) c.x = 0;
    p.jefe = { mira: 'mirando', lleva: 0, quedan: 90, amaga: false };
    pasar(jefe, p, 60, (i) => (i === 0 ? { x: 1 } : {}));
    expect(p.gente[0]!.x).toBe(PASILLO.salida);
    expect(p.gente[1]!.x).toBe(0);
  });

  it('piso: la baldosa se gasta parado arriba, y saltando se pasa un agujero', () => {
    const cruza = (salta: boolean) => {
      const p = empezar(piso, 2);
      const [a, hueco] = [3 * COLUMNAS + 2, 3 * COLUMNAS + 3];
      Object.assign(p.baldosas[hueco]!, { vida: 0, tiembla: 999 });
      Object.assign(p.gente[0]!, centroDe(a));
      const borde = centroDe(hueco).x - LADO / 2;
      pasar(piso, p, 45, (i) =>
        i === 0 ? { x: 1, tocoA: salta && p.gente[0]!.x > borde - 0.2 } : {},
      );
      return p.gente[0]!.afuera === null;
    };
    expect(cruza(true)).toBe(true);
    expect(cruza(false)).toBe(false);
    const p = empezar(piso, 2);
    Object.assign(p.gente[0]!, centroDe(12));
    pasar(piso, p, 60 * 8);
    expect(p.puestos).toEqual([2, 1]);
  });

  it('fútbol: gol en el arco de la derecha es del equipo que ataca para ahí', () => {
    const p = empezar(futbol, 4);
    Object.assign(p.pelota, { x: CANCHA.x - 1, z: 0, vx: 12, vz: 0 });
    for (const c of p.gente) c.z = 3;
    pasar(futbol, p, 20);
    expect(p.goles).toEqual([1, 0]);
    pasar(futbol, p, 120);
    expect(Math.abs(p.pelota.x)).toBeLessThan(0.5);
  });

  it('uno contra todos: el cable se salta, y el que se queda parado lo sufre', () => {
    const p = empezar(trampas, 3);
    const [salta, parado] = [0, 1, 2].filter((i) => i !== p.malo) as [number, number];
    for (const [k, i] of [salta, parado].entries())
      Object.assign(p.gente[i]!, { x: k * 3 - 1.5, z: 1 });
    p.trampas = [{ tipo: 'cable', x: 0, z: 1, hace: 0 }];
    const antes = p.gente[salta]!.vidas;
    pasar(trampas, p, CABLE.avisa + CABLE.dura + 5, (i) => ({
      tocoA: i === salta && p.trampas[0]?.hace === CABLE.avisa - 8,
    }));
    expect(p.gente[salta]!.vidas).toBe(antes);
    expect(p.gente[parado]!.vidas).toBe(antes - 1);
  });

  it('reflejos: el que toca antes queda afuera, y después el más lento', () => {
    const p = empezar(reflejos, 3);
    pasar(reflejos, p, 20);
    pasar(reflejos, p, 1, (i) => ({ tocoA: i === 2 }));
    while (p.momento === 'espera') pasar(reflejos, p, 1);
    pasar(reflejos, p, 12);
    pasar(reflejos, p, 1, (i) => ({ tocoA: i === 1 }));
    expect(p.gente.map((c) => c.afuera !== null)).toEqual([true, false, true]);
    pasar(reflejos, p, 60);
    expect(p.puestos![1]).toBe(1);
  });

  it('dibujo: dibuja cada uno una vez, el que adivina suma y la palabra no se filtra', () => {
    const p = empezar(dibujo, 3);
    const dibujaron: number[] = [];
    for (let k = 0; k < 3; k++) {
      pasar(dibujo, p, 1);
      const d = dibujante(p);
      dibujaron.push(d);
      const [a, b] = [0, 1, 2].filter((i) => i !== d) as [number, number];
      expect(dibujo.celular!(p, d).titulo).toBe(p.palabra);
      expect(JSON.stringify(dibujo.celular!(p, a))).not.toContain(p.palabra);
      dibujo.alCelular!(p, d, { t: 'trazo', puntos: [0.1, 0.1, 0.5, 0.5], color: 1, sigue: false });
      dibujo.alCelular!(p, a, { t: 'trazo', puntos: [0, 0], color: 1, sigue: false });
      expect(p.trazos).toHaveLength(1);
      dibujo.alCelular!(p, d, { t: 'texto', texto: p.palabra });
      dibujo.alCelular!(p, a, { t: 'texto', texto: 'cualquiera' });
      expect(p.acertaron).toEqual([]);
      dibujo.alCelular!(p, a, { t: 'texto', texto: ` ${p.palabra.toUpperCase()} ` });
      dibujo.alCelular!(p, b, { t: 'texto', texto: p.palabra });
      expect(p.acertaron).toEqual([a, b]);
      expect(JSON.stringify(p.charla)).not.toContain(p.palabra);
      pasar(dibujo, p, 60 * 4);
    }
    pasar(dibujo, p, 5);
    expect([...dibujaron].sort()).toEqual([0, 1, 2]);
    expect(p.fase).toBe('fin');
  });

  it('las palabras: sin acentos ni mayúsculas vale igual, y por una letra avisa', () => {
    expect(pelar('  Pingüino ')).toBe(pelar('pinguino'));
    expect(pelar('ARAÑA')).toBe(pelar('arana'));
    expect(porPoco('guitara', 'guitarra')).toBe(true);
    expect(porPoco('guitarra', 'guitarra')).toBe(false);
    expect(porPoco('mesa', 'guitarra')).toBe(false);
    expect(new Set(PALABRAS.map(pelar)).size).toBe(PALABRAS.length);
    // La ayuda nunca da la palabra entera.
    const p = empezar(dibujo, 2);
    pasar(dibujo, p, 1);
    for (const palabra of PALABRAS)
      expect(pista({ ...p, palabra, quedan: 1 }).match(/_/g)!.length).toBeGreaterThan(1);
  });

  it('los puntos: uno por cada uno que quedó atrás, y uno más para el que ganó', () => {
    expect(puntosDe([1, 2, 3, 4])).toEqual([4, 2, 1, 0]);
    expect(puntosDe([1, 1, 3, 3])).toEqual([3, 3, 0, 0]);
  });
});
