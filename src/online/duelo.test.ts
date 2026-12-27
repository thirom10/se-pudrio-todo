import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import type { Ficha } from '../characters/ficha';
import { personajesJugables } from '../characters/registro';
import { mulberry32 } from '../engine/ai';
import { createMatch } from '../engine/match';
import { NEUTRAL_INPUT } from '../engine/types';
import type { Obstacle } from '../engine/types';
import { arena3dDe } from '../stages/fichaEscenario';
import { obtenerEscenario } from '../stages/registro';
import { crearPartida } from '../ui/partida';
import { opcionesDePartida } from '../ui/practica';
import { crearRival } from '../ui/rival';
import { crearCuadro, huella, tickCuadro } from './cuadro';
import { crearDuelo } from './duelo';
import { aBits, deBits, TODOS } from './entradas';
import { escribirPaquete, leerPaquete, MAX_BITS } from './paquete';
import { crearRedSimulada } from './redSimulada';
import type { CalidadDeRed } from './redSimulada';
import { partidaDe } from './registro';
import { crearSesion, DEMORA, MAX_ADELANTO } from './sesion';

const nueva = (a: Ficha, b: Ficha) =>
  crearPartida(createMatch({ p1: fichaAFighter(a), p2: fichaAFighter(b) }));
const [A, B] = personajesJugables as [Ficha, Ficha];

const MALA: CalidadDeRed = { ida: 70, variacion: 40, perdida: 0.12 };

/** Una pelea entera entre dos compus con la CPU apretando los botones de cada lado. */
function pelear(
  a: Ficha,
  b: Ficha,
  calidad: CalidadDeRed,
  { semilla = 1, hz = [60, 60], corte = [0, 0], armar = () => nueva(a, b) } = {},
) {
  const azar = mulberry32(semilla);
  const red = crearRedSimulada(calidad, azar);
  const eventos: string[][] = [[], []];
  const huellas: Map<number, number>[] = [new Map(), new Map()];
  const cpu = [crearRival('dificil', semilla, a), crearRival('dificil', semilla + 1, b)];
  const duelos = ([0, 1] as const).map((i) =>
    crearDuelo({
      yo: i === 0 ? 1 : 2,
      partida: armar(),
      pelea: 1,
      enviar: (d) => {
        if (reloj < corte[0]! || reloj >= corte[1]!) red.enviar(i === 0 ? 1 : 0, d);
      },
    }),
  );
  let reloj = 0;
  let distancia = 0;
  let esperaMax = 0;
  const proximo = [0, 5];
  // Hasta 8 minutos de reloj simulado, avanzando de a milisegundo.
  while (!duelos.every((d) => d.terminado) && reloj < 480_000) {
    red.entregar(reloj, (lado, d) => duelos[lado]!.recibir(d));
    for (const i of [0, 1] as const) {
      if (reloj < proximo[i]!) continue;
      const dt = 1000 / hz[i]!;
      proximo[i]! += dt;
      const d = duelos[i]!;
      for (const ev of d.cuadro(dt / 1000, () => aBits(cpu[i]!(d.partida.match, i === 0 ? 1 : 2))))
        eventos[i]!.push(ev.type);
      for (const h of d.sacarHuellas()) huellas[i]!.set(h.tick, h.valor);
      esperaMax = Math.max(esperaMax, d.esperando);
    }
    if (reloj > 5000)
      distancia = Math.max(distancia, Math.abs(duelos[0]!.sesion.tick - duelos[1]!.sesion.tick));
    reloj++;
  }
  return { duelos, eventos, huellas, distancia, esperaMax };
}

describe('entradas', () => {
  it('los 13 botones van y vuelven', () => {
    expect(aBits(NEUTRAL_INPUT)).toBe(0);
    for (let b = 0; b <= TODOS; b++) expect(aBits(deBits(b))).toBe(b);
  });
});

describe('paquete', () => {
  const p = { pelea: 2, tick: 70_000, ventaja: -3, recibidos: 69_990, desde: 69_995, bits: [1, 5] };
  it('va y vuelve igual', () => expect(leerPaquete(escribirPaquete(p))).toEqual(p));
  it('descarta lo que no tiene la forma esperada', () => {
    expect(leerPaquete(new Uint8Array(3))).toBeNull();
    expect(leerPaquete(new Uint8Array(15))).toBeNull();
    expect(leerPaquete(new Uint8Array(14 + (MAX_BITS + 1) * 2))).toBeNull();
  });
  it('de los botones solo quedan los 13 bits que existen', () => {
    const roto = escribirPaquete({ ...p, bits: [0xffff] });
    expect(leerPaquete(roto)!.bits).toEqual([TODOS]);
  });
});

describe('cuadro', () => {
  const puno = aBits({ ...NEUTRAL_INPUT, punchLight: true });
  const enPausa = (pausa: number) => ({ ...crearCuadro({ ...nueva(A, B), espera: 0, pausa }) });

  it('lo que se aprieta durante la pausa del golpe sale cuando sigue la pelea', () => {
    let c = tickCuadro(enPausa(2), puno, 0);
    c = tickCuadro(c, 0, 0);
    expect(c.partida.match.p1.attackSlot).toBeNull();
    c = tickCuadro(c, 0, 0);
    expect(c.leido).toEqual([puno, 0]);
    expect(c.partida.match.p1.attackSlot).toBe('punch_light');
    expect(tickCuadro(c, 0, 0).leido).toEqual([0, 0]);
  });

  it('si ya estaba apretado, primero va un tick suelto para que cuente como otro toque', () => {
    let c = { ...enPausa(2), crudo: [puno, 0] as const, leido: [puno, 0] as const };
    c = tickCuadro(c, 0, 0) as typeof c;
    c = tickCuadro(c, puno, 0) as typeof c;
    c = tickCuadro(c, puno, 0) as typeof c;
    expect(c.leido[0]).toBe(0);
    c = tickCuadro(c, puno, 0) as typeof c;
    expect(c.leido[0]).toBe(puno);
  });
});

describe('sesión de rollback', () => {
  it('sin noticias del rival se adelanta hasta el tope y espera', () => {
    const s = crearSesion(1, crearCuadro(nueva(A, B)));
    while (s.puedeAvanzar()) s.avanzar(0);
    expect(s.tick).toBe(MAX_ADELANTO);
    s.recibir(0, [0, 0]);
    expect(s.puedeAvanzar()).toBe(true);
  });

  it('un hueco no cuenta y lo repetido no se suma dos veces', () => {
    const s = crearSesion(1, crearCuadro(nueva(A, B)));
    s.recibir(1, [4]);
    expect(s.recibidos).toBe(0);
    s.recibir(0, [1, 2]);
    s.recibir(0, [1, 2, 3]);
    expect(s.suyas).toEqual([1, 2, 3]);
  });

  it('si supuso mal, rehace y queda como si lo hubiera sabido desde el principio', () => {
    const inicial = crearCuadro({ ...nueva(A, B), espera: 0 });
    const s = crearSesion(1, inicial);
    const derecha = aBits({ ...NEUTRAL_INPUT, right: true });
    const izquierda = aBits({ ...NEUTRAL_INPUT, left: true });
    for (let i = 0; i < 6; i++) s.avanzar(derecha);
    s.recibir(
      0,
      Array.from({ length: 6 }, () => izquierda),
    );
    let c = inicial;
    for (let i = 0; i < 6; i++) c = tickCuadro(c, i < DEMORA ? 0 : derecha, izquierda);
    expect(s.correcciones).toEqual({ veces: 1, ticks: 6 });
    expect(huella(s.cuadro)).toBe(huella(c));
  });
});

describe('dos compus', () => {
  it.each(
    personajesJugables.map((f, i) => [f, personajesJugables[(i + 1) % personajesJugables.length]!]),
  )('$0.id contra $1.id con wifi malo: ven la misma pelea', (a, b) => {
    const { duelos, huellas } = pelear(a, b, MALA, { semilla: 11 });
    expect(duelos.every((d) => d.terminado)).toBe(true);
    expect(huella(duelos[0]!.sesion.seguro)).toBe(huella(duelos[1]!.sesion.seguro));
    expect(huellas[0]!.size).toBeGreaterThan(5);
    for (const [tick, valor] of huellas[0]!)
      if (huellas[1]!.has(tick)) expect(huellas[1]!.get(tick)).toBe(valor);
  });

  it.each([
    ['oficina', 0],
    ['escuela', 2],
    ['plaza-monte-grande', 4],
  ])('pelea 3D en %s con wifi malo: ven lo mismo, tick por tick', (lugar, i) => {
    const de = (n: number) => personajesJugables[n % personajesJugables.length]!;
    const [a, b] = [de(i), de(i + 1)];
    const { duelos, huellas, eventos } = pelear(a, b, MALA, {
      semilla: 20 + i,
      armar: () => partidaDe(a.id, b.id, lugar, '3d'),
    });
    expect(duelos.every((d) => d.terminado)).toBe(true);
    const [uno, dos] = duelos.map((d) => d.sesion.seguro);
    expect(uno!.partida.match.depth!.arena.obstacles.length).toBeGreaterThan(5);
    expect(huella(uno!)).toBe(huella(dos!));
    let comparadas = 0;
    for (const [tick, valor] of huellas[0]!)
      if (huellas[1]!.has(tick)) {
        expect(huellas[1]!.get(tick)).toBe(valor);
        comparadas++;
      }
    expect(comparadas).toBeGreaterThan(5);
    expect(eventos[0]).toContain('hit');
  });

  it('lo que se rompe en 3D se rompe en las dos compus, aunque haya que rehacer ticks', () => {
    const [a, b] = [personajesJugables[1]!, personajesJugables[3]!];
    const oficina = obtenerEscenario('oficina')!;
    // Cajas flojas alrededor de donde arrancan, para que vuelen seguro.
    const caja = (x: number, z: number): Obstacle => ({
      id: `caja${x},${z}`,
      name: 'la caja',
      x,
      z,
      radius: 0.3,
      height: 1,
      toughness: 2,
    });
    const obstacles = [-2.4, 2.4].flatMap((x) => [-0.8, 0, 0.8].map((z) => caja(x, z)));
    const depth = { ...arena3dDe(oficina), obstacles };
    const { duelos, huellas, eventos } = pelear(a, b, MALA, {
      semilla: 31,
      armar: () =>
        crearPartida(
          createMatch(
            { p1: fichaAFighter(a), p2: fichaAFighter(b) },
            { ...opcionesDePartida(oficina, false, '3d'), depth },
          ),
        ),
    });
    const [uno, dos] = duelos.map((d) => d.sesion.seguro);
    expect(eventos[0]).toContain('object_break');
    expect(uno!.partida.match.depth!.arena.obstacles.length).toBeLessThan(obstacles.length);
    expect(uno!.partida.match.depth).toEqual(dos!.partida.match.depth);
    for (const [tick, valor] of huellas[0]!)
      if (huellas[1]!.has(tick)) expect(huellas[1]!.get(tick)).toBe(valor);
  });

  it('con buena conexión casi no hay que rehacer nada ni esperar', () => {
    const { duelos, esperaMax } = pelear(A, B, { ida: 35, variacion: 6, perdida: 0.01 });
    const s = duelos[0]!.sesion;
    expect(s.correcciones.veces / (s.tick / 60)).toBeLessThan(1);
    expect(esperaMax).toBe(0);
  });

  it('al rehacer no se repiten los golpes: cada lado oye casi los mismos', () => {
    const { duelos, eventos } = pelear(A, B, MALA, { semilla: 5 });
    // Los de verdad: la misma pelea con los botones ya conocidos.
    const s = duelos[0]!.sesion;
    let c = crearCuadro(nueva(A, B));
    const reales: string[] = [];
    for (let t = 0; t < Math.min(s.tick, s.recibidos); t++) {
      c = tickCuadro(c, s.mias[t]!, s.suyas[t]!);
      reales.push(...c.partida.eventos.map((e) => e.type));
    }
    const cuantos = (l: string[], tipo: string) => l.filter((x) => x === tipo).length;
    for (const lado of eventos) {
      expect(cuantos(lado, 'round_end')).toBe(cuantos(reales, 'round_end'));
      expect(cuantos(lado, 'hit')).toBeGreaterThanOrEqual(cuantos(reales, 'hit'));
      // Alguno se oye de más (se vio pegar y al final lo había bloqueado), pero pocos.
      expect(cuantos(lado, 'hit')).toBeLessThanOrEqual(cuantos(reales, 'hit') * 1.15 + 2);
    }
  });

  it('con un monitor de 144 Hz y otro más lento que 60, van a la par', () => {
    const { duelos, distancia } = pelear(
      A,
      B,
      { ida: 40, variacion: 8, perdida: 0.02 },
      { hz: [144, 57] },
    );
    expect(duelos.every((d) => d.terminado)).toBe(true);
    expect(distancia).toBeLessThanOrEqual(MAX_ADELANTO + 2);
  });

  it('un corte de tres segundos los frena y después sigue la misma pelea', () => {
    const { duelos, esperaMax } = pelear(
      A,
      B,
      { ida: 30, variacion: 5, perdida: 0 },
      { corte: [6000, 9000] },
    );
    expect(esperaMax).toBeGreaterThan(2);
    expect(esperaMax).toBeLessThan(4);
    expect(duelos.every((d) => d.terminado)).toBe(true);
    expect(huella(duelos[0]!.sesion.seguro)).toBe(huella(duelos[1]!.sesion.seguro));
  });
});
