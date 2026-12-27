/** Peleas por equipos entre varias compus simuladas, con mala conexión y gente que se va. */
import { describe, expect, it } from 'vitest';
import { obtenerPersonaje, personajesJugables } from '../characters/registro';
import { mulberry32 } from '../engine/ai';
import { OPCIONES_DE_SIEMPRE } from '../ui/opciones';
import type { OpcionesDePelea } from '../ui/opciones';
import { crearRival } from '../ui/rival';
import { huella } from './cuadro';
import { crearDueloDeGrupo } from './dueloDeGrupo';
import type { DueloDeGrupo } from './dueloDeGrupo';
import { aBits, TODOS } from './entradas';
import { partidaDeEquipos, reglasDeEquipos } from './equipos';
import type { Equipos } from './equipos';
import { MAX_BITS } from './paquete';
import { escribirIda, escribirVuelta, leerIda, leerVuelta } from './paqueteDeGrupo';
import type { CalidadDeRed } from './redSimulada';

const MALA: CalidadDeRed = { ida: 45, variacion: 30, perdida: 0.1 };
const BUENA: CalidadDeRed = { ida: 18, variacion: 4, perdida: 0.01 };
const PIBES = personajesJugables.map((f) => f.id);

interface Opciones {
  /** Pelea 3D en ese escenario; si no, clásica en la oficina. */
  en3d?: string;
  calidad?: CalidadDeRed;
  semilla?: number;
  hz?: readonly number[];
  /** Qué compu está con la pestaña tapada (no dibuja), y desde cuándo hasta cuándo (ms). */
  tapada?: { quien: number; desde: number; hasta: number };
  /** Quién se va y cuándo (ms). El jefe se entera al rato. */
  seVa?: readonly { quien: number; cuando: number }[];
  /** Cada cuántos ticks piden el relevo, o si `quien` lo pide en ese tick. */
  /** Rounds y tiempo; si no, con compañeros a un solo round, para no tardar. */
  opciones?: OpcionesDePelea;
  relevo?: number | ((quien: number, tick: number) => boolean);
}

/**
 * Una pelea entera de `n1` contra `n2`, cada uno en su compu. El 0 es el jefe; los puestos se reparten
 * de a uno por equipo, como entrarían a la sala.
 */
function pelear(n1: number, n2: number, o: Opciones = {}) {
  const { calidad = MALA, semilla = 1, hz = [], tapada, seVa = [], relevo = 300, en3d } = o;
  const pide =
    typeof relevo === 'function' ? relevo : (j: number, t: number) => (t + j * 40) % relevo < 3;
  const azar = mulberry32(semilla);
  const total = n1 + n2;
  const unRound = { ...OPCIONES_DE_SIEMPRE, rounds: 'uno' } as const;
  const opciones = o.opciones ?? (total > 2 ? unRound : OPCIONES_DE_SIEMPRE);
  const puestos: Equipos<number> = [[], []].map((_, lado) =>
    Array.from({ length: total }, (_, j) => j).filter((j) =>
      j < 2 * Math.min(n1, n2) ? j % 2 === lado : (n1 > n2 ? 0 : 1) === lado,
    ),
  ) as [number[], number[]];
  const ids = puestos.map((l) => l.map((j) => PIBES[(j + semilla) % PIBES.length]!)) as [
    string[],
    string[],
  ];
  const lados = Array.from({ length: total }, (_, j) => (puestos[0].includes(j) ? 0 : 1) as 0 | 1);

  let reloj = 0;
  let enViaje: { llega: number; de: number; para: number; datos: Uint8Array<ArrayBuffer> }[] = [];
  const fuera = new Set<number>();
  let paquetes = 0;
  const duelos: DueloDeGrupo[] = lados.map((_, yo) =>
    crearDueloDeGrupo({
      yo,
      jefe: 0,
      pelea: 1,
      partida: partidaDeEquipos(ids, en3d ?? 'oficina', en3d ? '3d' : 'clasica', opciones),
      reglas: reglasDeEquipos(puestos),
      enviar: (para, datos) => {
        expect(yo === 0 || para === 0).toBe(true);
        paquetes++;
        if (azar() < calidad.perdida) return;
        const demora = calidad.ida + (azar() * 2 - 1) * calidad.variacion;
        enViaje.push({ llega: reloj + Math.max(1, demora), de: yo, para, datos });
      },
    }),
  );
  const cpu = lados.map((lado, j) =>
    crearRival('dificil', semilla + j, obtenerPersonaje(ids[lado][puestos[lado].indexOf(j)]!)),
  );
  const eventos: string[][] = lados.map(() => []);
  const huellas = lados.map(() => new Map<number, number>());
  const esperaMax = lados.map(() => 0);
  const atrasoMax = lados.map(() => 0);
  const proximo = lados.map((_, j) => j * 3);
  const vivos = () => duelos.filter((_, j) => !fuera.has(j));
  while (!vivos().every((d) => d.terminado) && reloj < 600_000) {
    const llegan = enViaje.filter((p) => p.llega <= reloj);
    if (llegan.length > 0) {
      enViaje = enViaje.filter((p) => p.llega > reloj);
      for (const p of llegan) if (!fuera.has(p.para)) duelos[p.para]!.recibir(p.de, p.datos);
    }
    for (const v of seVa) {
      if (reloj === v.cuando) fuera.add(v.quien);
      if (reloj === v.cuando + 1500) duelos[0]!.darDeBaja(v.quien);
    }
    for (const [j, d] of duelos.entries()) {
      if (fuera.has(j) || reloj < proximo[j]!) continue;
      if (tapada?.quien === j && reloj >= tapada.desde && reloj < tapada.hasta) continue;
      const dt = 1000 / (hz[j] ?? 60);
      proximo[j] = Math.max(proximo[j]! + dt, reloj - dt);
      // Terminó: ya no dibuja, pero sigue contestando.
      if (d.terminado) continue;
      const lado = lados[j]!;
      const leer = () => {
        const m = d.partida.match;
        return aBits({
          ...cpu[j]!(m, lado === 0 ? 1 : 2),
          tag: pide(j, d.sesion.tick),
        });
      };
      for (const ev of d.cuadro(dt / 1000, leer)) eventos[j]!.push(`${ev.type}:${ev.quality}`);
      for (const h of d.sacarHuellas()) huellas[j]!.set(h.tick, h.valor);
      esperaMax[j] = Math.max(esperaMax[j]!, d.esperando);
      if (reloj > 3000) atrasoMax[j] = Math.max(atrasoMax[j]!, d.sesion.atraso);
    }
    reloj++;
  }
  return {
    duelos,
    vivos: vivos(),
    eventos,
    huellas,
    esperaMax,
    atrasoMax,
    reloj,
    paquetes,
    puestos,
  };
}

/** Todos terminaron y vieron exactamente lo mismo, tick por tick. */
function vieronLoMismo(r: ReturnType<typeof pelear>) {
  expect(r.vivos.every((d) => d.terminado)).toBe(true);
  const finales = r.vivos.map((d) => JSON.stringify(d.sesion.seguro.partida.match));
  expect(new Set(finales).size).toBe(1);
  expect(new Set(r.vivos.map((d) => huella(d.sesion.seguro))).size).toBe(1);
  let comparadas = 0;
  for (const [tick, valor] of r.huellas[0]!)
    for (const otras of r.huellas.slice(1)) {
      if (!otras.has(tick)) continue;
      expect(otras.get(tick)).toBe(valor);
      comparadas++;
    }
  expect(comparadas).toBeGreaterThan(5);
  return r.vivos[0]!.sesion.seguro.partida.match;
}

describe('equipos entre varias compus', () => {
  it.each([
    [2, 1],
    [1, 2],
    [2, 2],
    [3, 2],
    [3, 3],
    [1, 3],
  ])('%i contra %i con wifi malo: todos ven la misma pelea', (n1, n2) => {
    const r = pelear(n1, n2, { semilla: n1 * 10 + n2 });
    const m = vieronLoMismo(r);
    expect(m.teams!.map((t) => t.members.length)).toEqual([n1, n2]);
    expect(r.eventos[0]!.some((e) => e === 'tag:tag')).toBe(true);
  });

  it.each([
    [2, 2, 'plaza-monte-grande'],
    [3, 2, 'escuela'],
  ])('%i contra %i en 3D (%s) con wifi malo: relevos y todo, ven lo mismo', (n1, n2, en3d) => {
    const r = pelear(n1, n2, { semilla: n1 * 10 + n2, en3d });
    const m = vieronLoMismo(r);
    expect(m.depth).toBeDefined();
    expect(r.eventos[0]!.some((e) => e === 'tag:tag')).toBe(true);
  });

  it('uno contra uno en un grupo es al mejor de tres, como siempre', () => {
    const m = vieronLoMismo(pelear(1, 1));
    expect(Math.max(...m.roundWins)).toBe(2);
  });

  it('2 contra 2 al mejor de cinco y sin reloj: el round nuevo arranca igual para todos', () => {
    const opciones = { rounds: 'cinco', tiempo: 'libre' } as const;
    const m = vieronLoMismo(pelear(2, 2, { semilla: 11, opciones }));
    expect(m).toMatchObject({ method: 'ko', roundsToWin: 3 });
    expect(Math.max(...m.roundWins)).toBe(3);
    expect(m.round).toBeGreaterThanOrEqual(3);
  }, 30_000);

  it('con buena conexión nadie espera a nadie, y los que miran no se atrasan', () => {
    const r = pelear(2, 2, { calidad: BUENA, semilla: 4 });
    vieronLoMismo(r);
    // Los relevos cambian a quién se espera: ahí se perdona un parpadeo.
    expect(Math.max(...r.esperaMax)).toBeLessThan(0.15);
    expect(Math.max(...r.atrasoMax)).toBeLessThan(MAX_BITS / 4);
  });

  it('con pantallas de 144, 57 y 30 Hz van a la par', () => {
    vieronLoMismo(pelear(2, 2, { calidad: BUENA, semilla: 6, hz: [144, 57, 30, 60] }));
  });

  it('si uno que está esperando tapa la ventana, los demás ni se enteran y después se pone al día', () => {
    // Sin relevos: el 2 y el 3 miran desde el banco.
    const r = pelear(2, 2, {
      calidad: BUENA,
      semilla: 8,
      relevo: 1e9,
      tapada: { quien: 3, desde: 3000, hasta: 6000 },
    });
    vieronLoMismo(r);
    expect(Math.max(...r.esperaMax.slice(0, 3))).toBeLessThan(0.2);
    expect(r.atrasoMax[3]).toBeGreaterThan(100);
  });

  it('si el jefe está esperando y tapa la ventana, la pelea de los otros sigue, relevos incluidos', () => {
    // El jefe (0) le pasa la pelea al 2 y tapa; con él tapado, el 1 le pasa la pelea al 3.
    const r = pelear(2, 2, {
      calidad: BUENA,
      semilla: 3,
      relevo: (j, t) => (j === 0 && t >= 300 && t < 340) || (j === 1 && t >= 480 && t < 520),
      tapada: { quien: 0, desde: 6500, hasta: 11_000 },
    });
    vieronLoMismo(r);
    for (const j of [1, 2, 3])
      expect(r.eventos[j]!.filter((e) => /^tag:(?!ko)/.test(e)).length).toBe(2);
    expect(r.atrasoMax[0]).toBeGreaterThan(100);
    expect(Math.max(...r.esperaMax.slice(1))).toBeLessThan(0.3);
  });
});

describe('cuando alguien se va en plena pelea', () => {
  it('uno que estaba esperando: la pelea ni se frena y él ya no entra', () => {
    const r = pelear(3, 2, {
      calidad: BUENA,
      semilla: 5,
      relevo: 1e9,
      seVa: [{ quien: 4, cuando: 4000 }],
    });
    const m = vieronLoMismo(r);
    expect(m.teams!.flatMap((t) => t.members).filter((x) => x.retired)).toHaveLength(1);
    expect(Math.max(...r.esperaMax.slice(0, 4))).toBeLessThan(0.2);
  });

  it('uno que estaba peleando: se lo espera, cae y entra su compañero', () => {
    const r = pelear(2, 2, {
      calidad: MALA,
      semilla: 9,
      relevo: 1e9,
      seVa: [{ quien: 1, cuando: 4000 }],
    });
    const m = vieronLoMismo(r);
    expect(m.teams![1].members[0]).toMatchObject({ retired: true, health: 0 });
    for (const j of [0, 2, 3]) {
      expect(r.eventos[j]).toContain('ko:retired');
      expect(r.eventos[j]!.filter((e) => e === 'tag:ko').length).toBeGreaterThan(0);
    }
    expect(r.esperaMax[0]).toBeLessThan(2.5);
  });

  it('el que se fue en el primer round no vuelve en el segundo, y todos ven lo mismo', () => {
    const r = pelear(2, 2, {
      semilla: 7,
      opciones: { rounds: 'cinco', tiempo: 'normal' },
      seVa: [{ quien: 1, cuando: 3000 }],
    });
    const m = vieronLoMismo(r);
    expect(m.round).toBeGreaterThanOrEqual(3);
    // Cae una sola vez: en los rounds que siguen arranca su compañero.
    expect(r.eventos[0]!.filter((e) => e === 'ko:retired').length).toBeLessThanOrEqual(2);
    expect(m.teams![1].members[0]).toMatchObject({ retired: true, health: 0, maxHealth: 0 });
  }, 30_000);

  it('el único de un equipo: ganan los otros', () => {
    const r = pelear(2, 1, { semilla: 2, seVa: [{ quien: 1, cuando: 3000 }] });
    expect(vieronLoMismo(r)).toMatchObject({ winner: 1 });
  });

  it.each([1, 2, 3, 4, 5, 6])('dos casi juntos y con mala conexión, semilla %i', (semilla) => {
    const r = pelear(3, 3, {
      semilla,
      relevo: 200,
      seVa: [
        { quien: 1, cuando: 3000 + semilla * 137 },
        { quien: 2, cuando: 3100 + semilla * 290 },
      ],
    });
    const m = vieronLoMismo(r);
    expect(m.teams!.flatMap((t) => t.members).filter((x) => x.retired)).toHaveLength(2);
  });
});

describe('paquetes de grupo', () => {
  const ida = {
    pelea: 3,
    tick: 90_000,
    ventaja: -4,
    recibidos: [9, 8, 7],
    desde: 5,
    bits: [1, TODOS],
  };
  const vuelta = {
    pelea: 3,
    orden: 12,
    recibidos: 77,
    bajas: [[2, 4000]] as const,
    tiras: [
      { jugador: 1, ventaja: 2, desde: 70, bits: [1, 2, 3] },
      { jugador: 2, ventaja: 0, desde: 0, bits: [] },
    ],
  };
  it('van y vuelven igual', () => {
    expect(leerIda(escribirIda(ida))).toEqual(ida);
    expect(leerVuelta(escribirVuelta(vuelta))).toEqual(vuelta);
  });
  it('cortados, con basura o de más se descartan', () => {
    for (const [datos, lee] of [
      [escribirIda(ida), leerIda],
      [escribirVuelta(vuelta), leerVuelta],
    ] as const) {
      for (let n = 0; n < datos.length; n++) expect(lee(datos.slice(0, n))).toBeNull();
      expect(lee(new Uint8Array([...datos, 0]))).toBeNull();
      expect(lee(new Uint8Array(60).fill(255))).toBeNull();
    }
  });
  it('ninguno mide lo mismo que un ping, que va por el mismo canal', () => {
    expect(escribirIda({ ...ida, recibidos: [0, 0], bits: [] }).length).toBeGreaterThan(9);
    expect(escribirVuelta({ ...vuelta, bajas: [], tiras: [] }).length).toBeGreaterThan(9);
  });
});
