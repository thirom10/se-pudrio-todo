import { describe, expect, it } from 'vitest';
import { aBits } from '../../online/entradas';
import { NEUTRAL_INPUT } from '../../engine/types';
import type { InputFrame } from '../../engine/types';
import { CPU } from '../bits';
import {
  ESTAMPADA,
  MAX_COMBO,
  PORRAZO,
  TICKS_CUENTA,
  TICKS_DE_AGARRE,
  TICKS_DE_FURIA,
  TICKS_FIN,
} from './constantes';
import { aTexto, copiarPelea, deTexto, huellaDe } from './copiar';
import { avanzarPelea, seFue, terminada } from './pelea';
import { peleaDe, todosCpu } from './prueba';
import { distancia, mirada, mirarA, vive } from './sentidos';
import type { Pelea, TipoDeSuceso } from './tipos';

const b = (...botones: (keyof InputFrame)[]): number =>
  aBits({ ...NEUTRAL_INPUT, ...Object.fromEntries(botones.map((x) => [x, true])) });
const QUIETO = 0;

/** Una pelea ya empezada, con cada uno donde se diga y nadie más en el medio. */
function armar(lugares: readonly (readonly [x: number, z: number])[], o = {}): Pelea {
  const s = peleaDe(lugares.length, { humanos: lugares.length, cosas: [], ...o });
  while (s.fase === 'cuenta') avanzarPelea(s, []);
  lugares.forEach(([x, z], i) => {
    s.peleadores[i]!.blanco = null;
    Object.assign(s.peleadores[i]!.f, { x, z });
  });
  // El 0 mira al 1, y los demás, al 0.
  s.peleadores.forEach(({ f }, i) => mirarA(f, s.peleadores[i === 0 ? 1 : 0]!.f));
  return s;
}
/** Juega lo que dure cada tanda; lo que no se dice, quieto. Devuelve lo que pasó. */
function jugar(s: Pelea, ticks: number, bits: readonly number[] = []): TipoDeSuceso[] {
  const paso: TipoDeSuceso[] = [];
  for (let i = 0; i < ticks; i++) {
    avanzarPelea(
      s,
      s.peleadores.map((_, j) => bits[j] ?? QUIETO),
    );
    paso.push(...s.sucesos.map((x) => x.tipo));
  }
  return paso;
}

describe('moverse', () => {
  it('camina para las ocho direcciones, igual de rápido, y mira para donde va', () => {
    const pasos = [
      [['right'], 1, 0],
      [['left'], -1, 0],
      [['up'], 0, -1],
      [['down'], 0, 1],
      [['right', 'up'], 1, -1],
      [['left', 'down'], -1, 1],
    ] as const;
    for (const [botones, sx, sz] of pasos) {
      const s = armar([
        [0, 0],
        [0, 4.5],
      ]);
      s.peleadores[1]!.f.x = -7;
      jugar(s, 30, [b(...botones)]);
      const { f } = s.peleadores[0]!;
      expect([Math.sign(Math.round(f.x * 100)), Math.sign(Math.round(f.z * 100))]).toEqual([
        sx,
        sz,
      ]);
      expect(Math.hypot(f.x, f.z)).toBeCloseTo(f.walkSpeed * 30, 5);
      const { x, z } = mirada(f);
      expect(x * sx + z * sz).toBeGreaterThan(0.99);
    }
  });

  it('corre con dos toques o con el botón, y salta aunque esté quieto', () => {
    const lejos = [
      [-5, 0],
      [7, 1],
    ] as const;
    const caminando = armar(lejos);
    jugar(caminando, 40, [b('right')]);
    const conToques = armar(lejos);
    jugar(conToques, 3, [b('right')]);
    jugar(conToques, 3);
    jugar(conToques, 34, [b('right')]);
    const conBoton = armar(lejos);
    jugar(conBoton, 40, [b('right', 'sideOut')]);
    const avance = (s: Pelea) => s.peleadores[0]!.f.x + 5;
    expect(avance(conToques)).toBeGreaterThan(avance(caminando) * 1.3);
    expect(avance(conBoton)).toBeGreaterThan(avance(caminando) * 1.6);
    const s = armar(lejos);
    jugar(s, 8, [b('sideIn')]);
    expect(s.peleadores[0]!.f.y).toBeGreaterThan(0.5);
  });

  it('nadie se sale ni se pierde en una pelea entera de ocho', () => {
    const afuera: string[] = [];
    for (const escenario of ['oficina', 'escuela', 'plaza-monte-grande']) {
      const s = peleaDe(8, { escenario, semilla: 5 });
      while (!terminada(s)) {
        avanzarPelea(s, todosCpu(s));
        for (const { f } of s.peleadores)
          if (
            !Number.isFinite(f.x + f.z + f.y) ||
            !(f.x > s.arena.xMin && f.x < s.arena.xMax) ||
            !(f.z > s.arena.zMin && f.z < s.arena.zMax)
          )
            afuera.push(`${escenario} ${s.tick}: ${f.x} ${f.z}`);
      }
    }
    expect(afuera).toEqual([]);
  });

  it('nadie se atraviesa: los dos se frenan', () => {
    const s = armar([
      [0, 0],
      [1.2, 0],
    ]);
    jugar(s, 60, [b('right'), b('left')]);
    const [p, q] = s.peleadores;
    expect(p!.f.x).toBeLessThan(q!.f.x);
    expect(distancia(p!.f, q!.f)).toBeGreaterThan(0.5);
  });
});

describe('a quién le pega', () => {
  it('se da vuelta solo hacia el que tiene cerca', () => {
    const s = armar([
      [0, 0],
      [0, 1.1],
      [5, 0],
    ]);
    // Venía mirando para el otro lado.
    s.peleadores[0]!.f.line = { x: 0, z: -1 };
    expect(jugar(s, 20, [b('punchLight')])).toContain('golpe');
    expect(s.peleadores[1]!.f.health).toBeLessThan(s.peleadores[1]!.f.maxHealth);
  });

  it('entre dos que están a mano, al que apunta con la dirección', () => {
    for (const [boton, victima] of [
      ['up', 1],
      ['down', 2],
    ] as const) {
      const s = armar([
        [0, 0],
        [0, -1.1],
        [0, 1.1],
      ]);
      jugar(s, 1, [b(boton)]);
      jugar(s, 20, [b(boton, 'punchLight')]);
      expect(s.peleadores.map((p) => p.f.health < p.f.maxHealth)).toEqual([
        false,
        victima === 1,
        victima === 2,
      ]);
    }
  });

  it('Q lo cambia y lo deja fijo; después del último, vuelve a apuntar solo', () => {
    const s = armar([
      [0, 0],
      [1.5, 0],
      [-2, 0],
      [0, 3],
    ]);
    jugar(s, 1);
    const { blanco } = s.peleadores[0]!;
    expect(blanco).toBe(1);
    const vistos: (number | null)[] = [];
    for (let i = 0; i < 3; i++) {
      jugar(s, 1, [b('tag')]);
      jugar(s, 5);
      vistos.push(s.peleadores[0]!.fijo ? s.peleadores[0]!.blanco : null);
    }
    expect(vistos).toEqual([2, 3, null]);
  });

  it('una patada fuerte le pega a los dos que tiene adelante; un puño, a uno', () => {
    const lugares = [
      [0, 0],
      [1, 0.35],
      [1, -0.45],
    ] as const;
    const golpeados = (boton: 'kickHeavy' | 'punchLight') => {
      const s = armar(lugares);
      jugar(s, 40, [b(boton)]);
      return s.peleadores.filter((p) => p.f.health < p.f.maxHealth).length;
    };
    expect(golpeados('kickHeavy')).toBe(2);
    expect(golpeados('punchLight')).toBe(1);
  });

  it('cubrirse sirve de frente, no de espaldas', () => {
    const recibe = (lado: number) => {
      const s = armar([
        [0, 0],
        [1, 0],
        [2.1 * lado + (lado < 0 ? 0.1 : 0), 0],
      ]);
      // El 1 se cubre del 2; le pega el 0.
      s.peleadores[1]!.fijo = true;
      s.peleadores[1]!.blanco = lado > 0 ? 2 : 0;
      // Ya venía cubierto: si fuera justo, lo devolvería.
      jugar(s, 14, [QUIETO, b('block')]);
      return jugar(s, 20, [b('punchLight'), b('block')]);
    };
    expect(recibe(-1)).toContain('bloqueo');
    expect(recibe(1)).toContain('golpe');
  });
});

describe('agarrar', () => {
  const agarrados = (o = {}) => {
    const s = armar(
      [
        [0, 0],
        [1.1, 0],
      ],
      o,
    );
    jugar(s, 1, [b('grab')]);
    for (let i = 0; i < 30 && !s.peleadores[0]!.agarre; i++) jugar(s, 1);
    expect(s.peleadores[0]!.agarre).not.toBeNull();
    jugar(s, 16);
    return s;
  };

  it('lo agarra aunque se cubra', () => {
    const s = armar([
      [0, 0],
      [1.1, 0],
    ]);
    jugar(s, 1, [b('grab'), b('block')]);
    expect(jugar(s, 30, [QUIETO, b('block')])).toContain('agarre');
  });

  it('los dos se mueven juntos', () => {
    const s = agarrados();
    jugar(s, 60, [b('down')]);
    const [yo, el] = s.peleadores.map((p) => p.f);
    expect(yo!.z).toBeGreaterThan(1);
    expect(distancia(yo!, el!)).toBeCloseTo(0.84, 2);
  });

  it('lo tira para donde aprieta, y contra la pared duele más', () => {
    const daño = (x: number) => {
      const s = agarrados();
      for (const p of s.peleadores) p.f.x += x;
      const paso = jugar(s, 1, [b('right', 'grab')]);
      expect(paso).toContain('lanzar');
      const despues = jugar(s, 60);
      const { f } = s.peleadores[1]!;
      return { choco: despues.includes('choque'), saco: f.maxHealth - f.health, x: f.x };
    };
    const alMedio = daño(-4);
    const aLaPared = daño(5);
    expect(alMedio.choco).toBe(false);
    expect(alMedio.x).toBeGreaterThan(-1);
    expect(aLaPared.choco).toBe(true);
    expect(aLaPared.saco).toBeGreaterThan(alMedio.saco + PORRAZO / 2);
  });

  it('el que vuela se lleva puesto al que está en el camino', () => {
    const s = armar([
      [0, 0],
      [1.1, 0],
      [3.2, 0.1],
    ]);
    jugar(s, 1, [b('grab')]);
    jugar(s, 30);
    expect(jugar(s, 1, [b('right', 'grab')])).toContain('lanzar');
    expect(jugar(s, 30)).toContain('atropello');
    expect(s.peleadores[2]!.f.health).toBeLessThan(s.peleadores[2]!.f.maxHealth);
    expect(s.peleadores[0]!.hecho).toBeGreaterThan(10);
  });

  it('en la plaza lo agarra la gente, y después lo devuelve al medio', () => {
    const contraLaGente = () => {
      const s = agarrados({ escenario: 'plaza-monte-grande' });
      for (const p of s.peleadores) Object.assign(p.f, { x: p.f.x + 5, z: 1 });
      jugar(s, 1, [b('right', 'grab')]);
      const paso: TipoDeSuceso[] = [];
      while (!paso.includes('gente')) paso.push(...jugar(s, 1));
      expect(paso).not.toContain('choque');
      return s;
    };
    /** Cuánto lo tienen, apretando algo cada `cada` ticks. */
    const loTienen = (s: Pelea, cada: number) => {
      let n = 0;
      for (; s.peleadores[1]!.gente > 0; n++) jugar(s, 1, [0, n % cada === 0 ? b('grab') : 0]);
      return n;
    };
    const s = contraLaGente();
    const { x } = s.peleadores[1]!.f;
    const quieto = loTienen(s, 1000);
    expect(quieto).toBeGreaterThan(50);
    // Recién al soltarlo lo empujan.
    expect(s.peleadores[1]!.f.x).toBeGreaterThan(x - 0.3);
    jugar(s, 60);
    expect(s.peleadores[1]!.f.x).toBeLessThan(x - 0.6);
    // Tironeando se suelta bastante antes.
    expect(loTienen(contraLaGente(), 5)).toBeLessThan(quieto * 0.7);
  });

  it('se zafa apretando a tiempo, y si no aprieta nada igual se termina', () => {
    const s = armar([
      [0, 0],
      [1.1, 0],
    ]);
    jugar(s, 1, [b('grab')]);
    while (!s.peleadores[0]!.agarre) jugar(s, 1);
    jugar(s, 4);
    expect(jugar(s, 1, [QUIETO, b('grab')])).toContain('zafar');
    const otra = agarrados();
    expect(jugar(otra, TICKS_DE_AGARRE)).toContain('zafar');
    expect(otra.peleadores[1]!.f.grabbed).toBe(false);
  });

  it('si le pegan al que agarra, lo suelta', () => {
    const s = armar([
      [0, 0],
      [1.1, 0],
      [-1.1, 0],
    ]);
    jugar(s, 1, [b('grab')]);
    while (!s.peleadores[0]!.agarre) jugar(s, 1);
    s.peleadores[2]!.fijo = true;
    s.peleadores[2]!.blanco = 0;
    jugar(s, 20, [QUIETO, QUIETO, b('punchLight')]);
    expect(s.peleadores[0]!.agarre).toBeNull();
    expect(s.peleadores[1]!.preso).toBeNull();
    expect(s.peleadores[1]!.f.grabbed).toBe(false);
  });

  it('la estampada saca más que tirarlo al medio', () => {
    const s = agarrados();
    const paso = jugar(s, 1, [b('punchHeavy')]);
    expect(paso).toContain('estampar');
    const { f } = s.peleadores[1]!;
    expect(f.maxHealth - f.health).toBeGreaterThan(ESTAMPADA * 0.6);
    expect(f.state).toBe('knockdown');
  });
});

describe('que nadie quede encerrado', () => {
  it('entre tres que no paran de pegarle, siempre vuelve a tener el control', () => {
    for (const boton of ['punchLight', 'kickLight', 'punchHeavy'] as const) {
      const s = armar([
        [0, 0],
        [1, 0],
        [-0.6, 0.9],
        [-0.6, -0.9],
      ]);
      for (const p of s.peleadores.slice(1)) Object.assign(p, { fijo: true, blanco: 0 });
      const { f } = s.peleadores[0]!;
      f.health = f.maxHealth = 1e6;
      let sin = 0;
      let peor = 0;
      let combo = 0;
      let libres = 0;
      for (let t = 0; t < 1500; t++) {
        const aprieta = t % 6 < 2 ? b(boton) : QUIETO;
        jugar(s, 1, [QUIETO, aprieta, aprieta, aprieta]);
        const puede = ['idle', 'walk', 'block', 'attack'].includes(f.state);
        sin = puede ? 0 : sin + 1;
        if (puede) libres++;
        peor = Math.max(peor, sin);
        combo = Math.max(combo, f.comboCount);
      }
      // Lo que dura el peor combo más la caída: menos de cuatro segundos.
      expect(peor).toBeLessThan(240);
      expect(combo).toBeLessThanOrEqual(MAX_COMBO);
      expect(libres).toBeGreaterThan(150);
    }
  });
});

describe('la furia', () => {
  it('con la barra llena, los dos fuertes juntos: los saca de encima y pega más', () => {
    const s = armar([
      [0, 0],
      [1, 0],
      [-1, 0],
    ]);
    s.peleadores[0]!.f.meter = 1;
    expect(jugar(s, 2, [b('punchHeavy', 'kickHeavy')])).toContain('furia');
    expect(s.peleadores[0]!.furia).toBeGreaterThan(TICKS_DE_FURIA - 5);
    jugar(s, 15);
    expect(distancia(s.peleadores[0]!.f, s.peleadores[1]!.f)).toBeGreaterThan(1.6);
    expect(distancia(s.peleadores[0]!.f, s.peleadores[2]!.f)).toBeGreaterThan(1.6);
    // Nada queda congelado: los demás siguen.
    const antes = s.peleadores[1]!.f.x;
    jugar(s, 30, [QUIETO, b('right')]);
    expect(s.peleadores[1]!.f.x).toBeGreaterThan(antes);
  });
  it('sin la barra llena no pasa nada', () => {
    const s = armar([
      [0, 0],
      [4, 0],
    ]);
    expect(jugar(s, 10, [b('punchHeavy', 'kickHeavy')])).not.toContain('furia');
  });
});

describe('quién gana', () => {
  it('el último en pie; los puestos salen de cuándo cayó cada uno', () => {
    for (const n of [2, 3, 5, 8]) {
      const s = peleaDe(n, { semilla: n });
      while (!terminada(s)) avanzarPelea(s, todosCpu(s));
      const puestos = s.peleadores.map((p) => p.puesto!).sort((a, z) => a - z);
      expect(puestos[0]).toBe(1);
      expect(s.peleadores[s.ganador!]!.puesto).toBe(1);
      expect(s.peleadores.filter(vive)).toHaveLength(1);
      expect(s.peleadores.reduce((t, p) => t + p.bajados, 0)).toBe(n - 1);
    }
  });

  it('por tiempo, el más entero', () => {
    const s = armar(
      [
        [-4, 0],
        [4, 0],
        [0, 3],
      ],
      { segundos: 1 },
    );
    s.peleadores[0]!.f.health = 40;
    s.peleadores[2]!.f.health -= 5;
    const paso = jugar(s, 61);
    expect(paso.at(-1)).toBe('fin');
    expect(s.peleadores.map((p) => p.puesto)).toEqual([3, 1, 2]);
    expect(s.ganador).toBe(1);
    jugar(s, TICKS_FIN);
    expect(terminada(s)).toBe(true);
  });

  it('en la cuenta nadie se mueve, y al que cayó lo sacan del medio', () => {
    const s = peleaDe(3, { humanos: 3 });
    const antes = s.peleadores.map((p) => p.f.x);
    jugar(s, TICKS_CUENTA - 1, [b('right'), b('punchLight'), b('left')]);
    expect(s.peleadores.map((p) => p.f.x)).toEqual(antes);
    jugar(s, 1);
    s.peleadores[1]!.f.health = 0;
    s.peleadores[1]!.f.state = 'ko';
    jugar(s, 1);
    expect(s.peleadores[1]!.puesto).toBe(3);
    expect(seFue(s.peleadores[1]!)).toBe(false);
    jugar(s, 200);
    expect(seFue(s.peleadores[1]!)).toBe(true);
  });
});

describe('copiar una pelea', () => {
  const avanzada = () => {
    const s = peleaDe(8, { semilla: 3, humanos: 4 });
    for (let i = 0; i < 900; i++) avanzarPelea(s, todosCpu(s));
    return s;
  };

  it('queda igual, sigue igual y no comparte nada que cambie', () => {
    const s = avanzada();
    const otra = peleaDe(8, { semilla: 1, humanos: 4 });
    copiarPelea(s, otra);
    expect(otra).toEqual(s);
    const antes = huellaDe(s);
    for (let i = 0; i < 700; i++) avanzarPelea(otra, todosCpu(otra));
    expect(huellaDe(s)).toBe(antes);
    for (let i = 0; i < 700; i++) avanzarPelea(s, todosCpu(s));
    expect(huellaDe(otra)).toBe(huellaDe(s));
  });

  it('va y vuelve como texto en cualquier momento de la pelea', () => {
    const s = peleaDe(8, { semilla: 11, humanos: 4 });
    const otra = peleaDe(8, { semilla: 11, humanos: 4 });
    while (!terminada(s)) {
      avanzarPelea(s, todosCpu(s));
      if (s.tick % 7) continue;
      expect(deTexto(otra, aTexto(s))).toBe(true);
      expect(huellaDe(otra)).toBe(huellaDe(s));
    }
  });

  it('lo que no tiene la forma justa se rechaza sin tocar nada', () => {
    const s = avanzada();
    const limpia = peleaDe(8, { semilla: 3, humanos: 4 });
    const antes = huellaDe(limpia);
    const romper = (como: (d: Pelea) => void) => {
      const d = JSON.parse(aTexto(s)) as Pelea;
      como(d);
      return JSON.stringify(d);
    };
    for (const malo of [
      '',
      'null',
      '[]',
      '{}',
      romper((d) => d.peleadores.pop()),
      romper((d) => (d.peleadores[0]!.f.x = 'x' as never)),
      romper((d) => (d.peleadores[0]!.f.line = null)),
      romper((d) => (d.peleadores[0]!.f.attackSlot = 'nada' as never)),
      romper((d) => (d.peleadores[0]!.agarre = { quien: 40, ticks: 0, golpes: 0, espera: 0 })),
      romper((d) => (d.peleadores[0]!.f.dash = {} as never)),
      romper((d) => Object.assign(d.arena, { obstacles: [{}] })),
      romper((d) => (d.ganador = 1.5)),
    ])
      expect(deTexto(limpia, malo)).toBe(false);
    expect(huellaDe(limpia)).toBe(antes);
  });

  it('la misma semilla da la misma pelea, y otra, otra', () => {
    const jugada = (semilla: number) => {
      const s = peleaDe(6, { semilla });
      for (let i = 0; i < 1200; i++)
        avanzarPelea(
          s,
          s.peleadores.map(() => CPU),
        );
      return huellaDe(s);
    };
    expect(jugada(4)).toBe(jugada(4));
    expect(jugada(4)).not.toBe(jugada(5));
  });
});
