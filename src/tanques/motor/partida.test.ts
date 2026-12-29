import { describe, expect, it } from 'vitest';
import { CPU, SUELTO, aBits } from '../bits';
import { BALA, CELDA, RADIO, TORRETA, TICKS_CUENTA, TICKS_DEFINIDA } from './constantes';
import { chocaAlgo, rebotar, seVen, trazar } from './choques';
import {
  callejones,
  celdaDe,
  laberintoDe,
  medidasPara,
  pasosDesde,
  salidasPara,
} from './laberinto';
import { avanzarPartida, crearPartida, cuantosViven, terminada } from './partida';
import { PODERES } from './poderes';
import type { Partida, Suceso, TipoDePoder } from './tipos';

const IDS = ['thiago', 'juan', 'mateo', 'mariano', 'workill', 'thiago', 'juan', 'mateo'];
const nueva = (n: number, semilla = 7, meta = 3, dificultad: Partida['dificultad'] = 'normal') =>
  crearPartida(
    IDS.slice(0, n).map((id) => ({ id, humano: false })),
    { semilla, meta, dificultad },
  );
const quietos = (s: Partida) => s.tanques.map(() => SUELTO);
const dispara = aBits({ avanza: 0, gira: 0, dispara: true });
/** `n` ticks con esos botones; devuelve todo lo que pasó. */
function pasar(s: Partida, n: number, bits: () => number[] = () => quietos(s)): Suceso[] {
  const todo: Suceso[] = [];
  for (let i = 0; i < n; i++) {
    avanzarPartida(s, bits());
    todo.push(...s.sucesos);
  }
  return todo;
}
/** Dos tanques en el mismo pasillo, mirándose, sin nada más dando vueltas. */
function enfrentados(semilla = 7): Partida {
  const s = nueva(2, semilla);
  pasar(s, TICKS_CUENTA);
  s.proxima = 1e9;
  const { lab } = s;
  for (let f = 0; f < lab.filas; f++)
    for (let c = 0; c < lab.cols - 2; c++) {
      const a = { x: (c + 0.5) * CELDA, z: (f + 0.5) * CELDA };
      const b = { x: (c + 2.5) * CELDA, z: a.z };
      if (!seVen(lab, a, b, RADIO)) continue;
      const libre = { espera: 0, apretaba: false };
      const [der, izq] = [Math.PI / 2, -Math.PI / 2];
      Object.assign(s.tanques[0]!, a, libre, { rumbo: der, torreta: der });
      Object.assign(s.tanques[1]!, b, libre, { rumbo: izq, torreta: izq });
      return s;
    }
  throw new Error('no hay un pasillo de tres');
}
const con = (s: Partida, poder: TipoDePoder) =>
  Object.assign(s.tanques[0]!, { poder, usos: PODERES[poder].usos, queda: 1200 });

describe('el laberinto', () => {
  it('crece con los que juegan', () => {
    expect(medidasPara(2)).toEqual({ cols: 7, filas: 5 });
    expect(medidasPara(8)).toEqual({ cols: 12, filas: 8 });
  });

  it('se llega a todos lados, casi sin callejones, y nadie sale encerrado ni pegado a otro', () => {
    let [celdas, sinSalida] = [0, 0];
    for (let semilla = 1; semilla <= 60; semilla++) {
      const n = 2 + (semilla % 7);
      const lab = laberintoDe(semilla, n);
      expect(Math.min(...pasosDesde(lab, 0))).toBe(0);
      celdas += lab.cols * lab.filas;
      sinSalida += callejones(lab);
      const lugares = salidasPara(lab, n, { azar: semilla });
      expect(new Set(lugares.map((l) => celdaDe(lab, l.x, l.z))).size).toBe(n);
      for (const l of lugares) {
        expect(chocaAlgo(lab, l.x, l.z, RADIO)).toBe(false);
        // Sale mirando a un pasillo.
        const [dx, dz] = [Math.round(Math.sin(l.rumbo)), Math.round(Math.cos(l.rumbo))];
        expect(seVen(lab, l, { x: l.x + dx * CELDA, z: l.z + dz * CELDA })).toBe(true);
      }
    }
    expect(sinSalida / celdas).toBeLessThan(0.02);
  });

  it('la misma semilla da el mismo, y cada ronda uno distinto', () => {
    expect(laberintoDe(5, 4).paredes).toEqual(nueva(4, 5 - 7919).lab.paredes);
    const s = nueva(2);
    const antes = s.lab;
    s.tanques[1]!.vive = false;
    pasar(s, TICKS_CUENTA + TICKS_DEFINIDA + 5);
    expect(s.ronda).toBe(2);
    expect(s.lab.semilla).not.toBe(antes.semilla);
  });
});

describe('manejar', () => {
  it('nadie se mete en una pared, haga lo que haga', () => {
    const s = nueva(8, 3);
    pasar(s, TICKS_CUENTA);
    let k = 1;
    for (let i = 0; i < 1500; i++) {
      const bits = s.tanques.map((t) => {
        k = (k * 48271) % 2147483647;
        return aBits({
          avanza: i % 300 < 220 ? 1 : -1,
          gira: ((k >> (t.n + 4)) % 3) - 1,
          dispara: false,
        });
      });
      avanzarPartida(s, bits);
      for (const t of s.tanques) {
        // Una pizca de tolerancia: entre dos que se empujan contra una esquina.
        expect(chocaAlgo(s.lab, t.x, t.z, RADIO * 0.9)).toBe(false);
        expect(t.x > 0 && t.z > 0 && t.x < s.lab.ancho && t.z < s.lab.largo).toBe(true);
      }
    }
  });

  it('un toquecito dobla menos de medio grado: se puede apuntar fino', () => {
    const s = enfrentados();
    const t = s.tanques[0]!;
    const antes = t.rumbo;
    pasar(s, 1, () => [aBits({ avanza: 0, gira: 1, dispara: false }), SUELTO]);
    pasar(s, 10);
    expect(t.rumbo).toBeGreaterThan(antes);
    expect(t.rumbo - antes).toBeLessThan((0.5 * Math.PI) / 180);
    expect(t.giro).toBe(0);
  });

  it('la torreta apunta aparte del tanque, y los tiros salen para ahí', () => {
    const s = enfrentados();
    const t = s.tanques[0]!;
    const apunta = (mira: number | null, d = false) => [
      aBits({ avanza: 0, gira: 0, dispara: d, mira }),
      SUELTO,
    ];
    pasar(s, 5, () => apunta(-Math.PI / 2));
    // Media vuelta lleva un instante: no salta.
    expect(Math.abs(t.torreta - Math.PI / 2)).toBeCloseTo((TORRETA * 5) / 60, 5);
    pasar(s, 30, () => apunta(-Math.PI / 2));
    expect(t.torreta).toBeCloseTo(-Math.PI / 2, 1);
    expect(t.rumbo).toBeCloseTo(Math.PI / 2);
    pasar(s, 1, () => apunta(-Math.PI / 2, true));
    expect(s.tiros[0]!.vx).toBeLessThan(-BALA.vel * 0.99);
    // Sin apuntar aparte, vuelve al frente y ahí queda pegada, también al doblar.
    pasar(s, 30, () => apunta(null));
    expect(t.torreta).toBe(t.rumbo);
    pasar(s, 10, () => [aBits({ avanza: 0, gira: 1, dispara: false }), SUELTO]);
    expect(t.torreta).toBe(t.rumbo);
  });

  it('en la cuenta no se mueve ni dispara nadie', () => {
    const s = nueva(2);
    const { x, z } = s.tanques[0]!;
    pasar(s, TICKS_CUENTA - 1, () => [aBits({ avanza: 1, gira: 1, dispara: true }), CPU]);
    expect(s.tanques[0]).toMatchObject({ x, z });
    expect(s.tiros).toHaveLength(0);
    expect(s.fase).toBe('cuenta');
  });
});

describe('las balas', () => {
  it('bajan de una, y el que queda gana la ronda', () => {
    const s = enfrentados();
    const todo = pasar(s, 90, () => [dispara, SUELTO]);
    expect(todo).toContainEqual(
      expect.objectContaining({ tipo: 'baja', de: 0, a: 1, con: 'bala' }),
    );
    expect(cuantosViven(s)).toBe(1);
    // Se corre para que no le vuelva ninguna.
    s.tiros = [];
    pasar(s, TICKS_DEFINIDA + 2);
    expect(s.tanques[0]).toMatchObject({ ganadas: 1, bajas: 1 });
    expect(s).toMatchObject({ ronda: 2, ganoRonda: 0 });
  });

  it('hay cinco por tanque, rebotan y a los cinco segundos desaparecen', () => {
    const s = enfrentados();
    s.tanques[1]!.vive = false;
    s.fase = 'ronda';
    s.tanques[0]!.vive = true;
    const { lab } = s;
    const b = { x: 3, z: 3, vx: 9, vz: 9 };
    let rebotes = 0;
    for (let i = 0; i < 300; i++) {
      rebotes += rebotar(lab, b, 1 / 60, BALA.radio);
      expect(chocaAlgo(lab, b.x, b.z, BALA.radio * 0.98)).toBe(false);
    }
    expect(rebotes).toBeGreaterThan(5);
    expect(Math.hypot(b.vx, b.vz)).toBeCloseTo(Math.hypot(9, 9), 9);
    const otra = enfrentados();
    // Mirando a la pared de al lado no le pega a nadie enseguida.
    otra.tanques[1]!.x += 0;
    let maximo = 0;
    pasar(otra, 400, () => {
      maximo = Math.max(maximo, otra.tiros.length);
      return [dispara, SUELTO];
    });
    expect(maximo).toBeLessThanOrEqual(5);
  });

  it('la propia también te baja si vuelve, y no suma', () => {
    const s = enfrentados();
    const t = s.tanques[0]!;
    s.tanques[1]!.x = 1.2;
    s.tanques[1]!.z = 1.2;
    // Contra la pared de costado, a quemarropa.
    t.rumbo = t.torreta = 0;
    t.z = 3;
    t.x = 3;
    s.lab = {
      ...s.lab,
      paredes: [{ x: 0, z: 6, w: 6, d: 0.4 }],
      cerca: s.lab.cerca.map(() => [{ x: 0, z: 6, w: 6, d: 0.4 }]),
    };
    s.tanques[1]!.x = 30;
    const todo = pasar(s, 60, () => [dispara, SUELTO]);
    expect(todo).toContainEqual(expect.objectContaining({ tipo: 'baja', de: 0, a: 0 }));
    expect(t).toMatchObject({ propias: 1, bajas: 0, vive: false });
  });
});

describe('los poderes', () => {
  const apretarUnaVez = (s: Partida, ticks: number) => {
    let primera = true;
    return pasar(s, ticks, () => {
      const b = primera ? dispara : SUELTO;
      primera = false;
      return [b, SUELTO];
    });
  };

  it('el láser llega en el acto y se gasta', () => {
    const s = enfrentados();
    con(s, 'laser');
    const todo = apretarUnaVez(s, 1);
    expect(todo.map((x) => x.tipo)).toEqual(['laser', 'baja']);
    expect(s.tanques[0]!.poder).toBeNull();
  });

  it('el teledirigido da la vuelta por los pasillos hasta el rival', () => {
    let alRival = 0;
    for (let semilla = 1; semilla <= 12; semilla++) {
      const s = nueva(2, semilla);
      pasar(s, TICKS_CUENTA);
      s.proxima = 1e9;
      s.tanques[0]!.apretaba = false;
      con(s, 'misil');
      const baja = apretarUnaVez(s, 700).find((x) => x.tipo === 'baja');
      // Si para ir tiene que volver sobre el que lo tiró, y ese se quedó quieto, lo baja a él.
      expect(baja).toMatchObject({ con: 'misil' });
      if (baja?.tipo === 'baja' && baja.a === 1) alRival++;
    }
    expect(alRival).toBeGreaterThanOrEqual(7);
  });

  it('la ametralladora tira 25 manteniendo apretado', () => {
    const s = enfrentados();
    s.tanques[1]!.z = -90;
    s.lab = { ...s.lab, cerca: s.lab.cerca.map(() => []) };
    con(s, 'rafaga');
    const todo = pasar(s, 25 * 4 + 1, () => [dispara, SUELTO]);
    expect(todo.filter((x) => x.tipo === 'tiro' && x.que === 'rafaga')).toHaveLength(25);
  });

  it('la granada estalla al volver a apretar, en 18 esquirlas', () => {
    const s = enfrentados();
    con(s, 'granada');
    apretarUnaVez(s, 20);
    expect(s.tanques[0]!.granada).not.toBeNull();
    expect(apretarUnaVez(s, 1).map((x) => x.tipo)).toContain('estalla');
    expect(s.tiros.filter((t) => t.tipo === 'esquirla').length).toBe(18);
    expect(s.tanques[0]!.granada).toBeNull();
  });

  it('la mina tarda en armarse y baja al que la pisa, sea de quien sea', () => {
    const s = enfrentados();
    con(s, 'minas');
    apretarUnaVez(s, 30);
    expect(s.minas).toHaveLength(1);
    expect(s.tanques[0]!.vive).toBe(true);
    // Vuelve sobre su propia mina, que se arma recién al rato.
    const todo = pasar(s, 90, () => [aBits({ avanza: -1, gira: 0, dispara: false }), SUELTO]);
    expect(todo).toContainEqual(
      expect.objectContaining({ tipo: 'baja', de: 0, a: 0, con: 'mina' }),
    );
  });

  it('se levanta de la caja, uno por vez, y se pierde si se guarda mucho', () => {
    const s = enfrentados();
    const { x, z } = s.tanques[0]!;
    s.cajas = [{ id: 900, tipo: 'misil', x, z }];
    expect(pasar(s, 1)).toContainEqual(expect.objectContaining({ tipo: 'caja', poder: 'misil' }));
    s.cajas = [{ id: 901, tipo: 'laser', x, z }];
    pasar(s, 5);
    expect(s.tanques[0]!.poder).toBe('misil');
    expect(s.cajas).toHaveLength(1);
    s.cajas = [];
    pasar(s, 1200);
    expect(s.tanques[0]!.poder).toBeNull();
  });

  it('aparecen cajas, con un tope según cuántos juegan', () => {
    const s = nueva(4, 9);
    pasar(s, TICKS_CUENTA);
    const todo = pasar(s, 60 * 40);
    expect(todo.filter((x) => x.tipo === 'aparece').length).toBeGreaterThan(1);
    expect(s.cajas.length).toBeLessThanOrEqual(3);
  });
});

describe('la CPU', () => {
  it.each(['facil', 'normal', 'dificil'] as const)(
    'en %s, sola se define: hay bajas, poderes y un ganador con las rondas pedidas',
    (dificultad) => {
      const s = nueva(6, 21, 2, dificultad);
      const todo: Suceso[] = [];
      for (let i = 0; i < 60 * 60 * 15 && !terminada(s); i++) {
        avanzarPartida(s, []);
        todo.push(...s.sucesos);
      }
      expect(terminada(s)).toBe(true);
      expect(s.tanques[s.ganador!]!.ganadas).toBe(2);
      const cuenta = (t: Suceso['tipo']) => todo.filter((x) => x.tipo === t).length;
      expect(cuenta('baja')).toBeGreaterThan(8);
      expect(cuenta('caja')).toBeGreaterThan(2);
    },
  );
});

describe('el recorrido de un tiro', () => {
  it('es el mismo que hace la bala', () => {
    const s = enfrentados();
    const t = s.tanques[0]!;
    const [dx, dz] = [Math.sin(1), Math.cos(1)];
    const puntos = trazar(s.lab, t, dx, dz, { largo: 20, rebotes: 2, radio: BALA.radio });
    const b = { x: t.x, z: t.z, vx: dx * BALA.vel, vz: dz * BALA.vel };
    const largo = puntos
      .slice(1)
      .reduce((a, [x, z], i) => a + Math.hypot(x - puntos[i]![0], z - puntos[i]![1]), 0);
    rebotar(s.lab, b, largo / BALA.vel, BALA.radio);
    const [x, z] = puntos.at(-1)!;
    expect(Math.hypot(b.x - x, b.z - z)).toBeLessThan(0.3);
  });
});
