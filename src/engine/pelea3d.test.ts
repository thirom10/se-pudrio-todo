/** Pelea 3D: pasos al costado, golpes que pasan de largo, choques contra objetos y la CPU. */
import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje, personajesJugables } from '../characters/registro';
import { createAi, mulberry32 } from './ai';
import type { AiDifficulty } from './ai';
import { withDepth } from './aiDepth';
import {
  BODY_RADIUS,
  CORNER_MAX_HITS,
  CRASH_DAMAGE,
  PRACTICE_REBUILD_TICKS,
  SIDESTEP_DISTANCE,
  SIDESTEP_TICKS,
  SIDE_TAP_TICKS,
} from './constants';
import { flatten, isFree, nextAxis, slide, stagger } from './depth';
import { createMatch, step } from './match';
import { FIXTURE, mkInput, withAttack } from './testing/fixtures';
import type {
  DepthArena,
  EngineEvent,
  FighterDefinition,
  FighterSnapshot,
  InputFrame,
  MatchOptions,
  MatchState,
  Obstacle,
} from './types';

type Entrada = (t: number, m: MatchState) => Partial<InputFrame>;

const patio = (...obstacles: Obstacle[]): DepthArena => ({
  xMin: -7,
  xMax: 7,
  zMin: -5,
  zMax: 5,
  edge: 'la pared',
  obstacles,
});

function jugar(
  p1: Entrada,
  o: {
    p2?: Entrada;
    ticks?: number;
    def1?: FighterDefinition;
    arena?: DepthArena;
    opciones?: MatchOptions;
  } = {},
) {
  let m = createMatch(
    { p1: o.def1 ?? FIXTURE, p2: FIXTURE },
    { startDistance: 1.1, ...o.opciones, depth: o.arena ?? patio() },
  );
  const estados: MatchState[] = [m];
  const eventos: EngineEvent[] = [];
  for (let t = 0; t < (o.ticks ?? 60); t++) {
    m = step(m, mkInput(p1(t, m)), mkInput(o.p2?.(t, m) ?? {}));
    estados.push(m);
    eventos.push(...m.events);
  }
  return { estados, eventos, fin: m };
}

const z = (f: FighterSnapshot): number => f.depth!.z;
const lejos = (m: MatchState): number => Math.hypot(m.p1.x - m.p2.x, z(m.p1) - z(m.p2));

describe('pasos al costado', () => {
  const quieto = { opciones: { startDistance: 3 } };

  it('los botones propios dan un paso al fondo y al frente', () => {
    const fondo = jugar((t) => ({ sideIn: t === 0 }), quieto);
    const frente = jugar((t) => ({ sideOut: t === 0 }), quieto);
    expect(z(fondo.fin.p1)).toBeLessThan(-SIDESTEP_DISTANCE * 0.8);
    expect(z(frente.fin.p1)).toBeGreaterThan(SIDESTEP_DISTANCE * 0.8);
    expect(fondo.estados.filter((s) => s.p1.dash === 'side').length).toBe(SIDESTEP_TICKS);
  });

  it('un toque corto de arriba o abajo hace lo mismo, sin saltar ni agacharse', () => {
    const arriba = jugar((t) => ({ up: t < 4 }), quieto);
    const abajo = jugar((t) => ({ down: t < 4 }), quieto);
    expect(z(arriba.fin.p1)).toBeLessThan(-0.6);
    expect(z(abajo.fin.p1)).toBeGreaterThan(0.6);
    expect(arriba.estados.some((s) => s.p1.airborne)).toBe(false);
  });

  it('manteniendo arriba salta, y en diagonal salta enseguida', () => {
    const recto = jugar(() => ({ up: true }), { ...quieto, ticks: 20 });
    const despega = recto.estados.findIndex((s) => s.p1.airborne);
    expect(despega).toBeGreaterThan(SIDE_TAP_TICKS);
    expect(despega).toBeLessThan(SIDE_TAP_TICKS + 4);
    const diagonal = jugar(() => ({ up: true, right: true }), { ...quieto, ticks: 20 });
    expect(diagonal.estados.findIndex((s) => s.p1.airborne)).toBeLessThan(3);
    expect(z(diagonal.fin.p1)).toBe(0);
  });

  it('manteniendo abajo se agacha en el momento', () => {
    const r = jugar(() => ({ down: true }), { ...quieto, ticks: 3 });
    expect(r.fin.p1.state).toBe('crouch');
  });

  it('tocar y volver a apretar para el mismo lado camina de costado y sigue mirando al rival', () => {
    const r = jugar((t) => ({ up: t < 3 || t >= 12 }), { ...quieto, ticks: 90 });
    expect(z(r.fin.p1)).toBeLessThan(-1.3);
    expect(r.estados.some((s) => s.p1.airborne)).toBe(false);
    const { p1, p2 } = r.fin;
    const d = lejos(r.fin);
    expect(p1.depth!.look.x).toBeCloseTo((p2.x - p1.x) / d, 1);
    expect(p1.depth!.look.z).toBeCloseTo((z(p2) - z(p1)) / d, 1);
    // Rodea: la distancia casi no cambia.
    expect(Math.abs(d - 3)).toBeLessThan(0.6);
  });

  it('las secuencias de los especiales no se toman como un paso', () => {
    const r = jugar((t) => ({ down: t < 6, right: t >= 3 && t < 9, punchLight: t === 8 }), {
      ...quieto,
      ticks: 40,
    });
    expect(r.estados.some((s) => s.p1.dash === 'side')).toBe(false);
  });

  it('en la pelea clásica los botones de costado no hacen nada', () => {
    const correr = (e: Partial<InputFrame>) => {
      let m = createMatch({ p1: FIXTURE, p2: FIXTURE });
      for (let t = 0; t < 40; t++) m = step(m, mkInput({ right: true, ...e }), mkInput());
      return { ...m, internals: null, inputs: null };
    };
    expect(correr({ sideIn: true })).toEqual(correr({}));
    expect(correr({}).depth).toBeUndefined();
    expect(correr({}).p1.depth).toBeUndefined();
  });

  it('caminando de costado no se cubre', () => {
    const golpe: Entrada = (t) => ({ kickHeavy: t === 0 });
    const r = jugar(golpe, { p2: () => ({ sideIn: true, block: true }), ticks: 40 });
    // Con el bloqueo apretado no camina: se cubre.
    expect(r.eventos.some((e) => e.type === 'block')).toBe(true);
  });
});

describe('golpes', () => {
  const golpea = (boton: keyof InputFrame, esquiva: Entrada) =>
    jugar((t) => ({ [boton]: t === 0 }), { p2: esquiva, ticks: 40 }).eventos.some(
      (e) => e.type === 'hit',
    );

  it('de frente entran igual que siempre', () => {
    for (const b of ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy'] as const)
      expect(
        golpea(b, () => ({})),
        b,
      ).toBe(true);
  });

  it('un paso al costado a tiempo esquiva el puño fuerte, para los dos lados', () => {
    expect(golpea('punchHeavy', (t) => ({ sideIn: t === 0 }))).toBe(false);
    expect(golpea('punchHeavy', (t) => ({ sideOut: t === 0 }))).toBe(false);
  });

  it('la patada fuerte barre y agarra igual al que se corrió', () => {
    expect(golpea('kickHeavy', (t) => ({ sideIn: t === 0 }))).toBe(true);
  });

  it('el que erró queda mirando adonde estaba el otro hasta que termina el golpe', () => {
    const r = jugar((t) => ({ punchHeavy: t === 0 }), {
      p2: (t) => ({ sideIn: t < 30 }),
      ticks: 60,
    });
    const pegando = r.estados.filter((s) => s.p1.state === 'attack');
    const [primero, ultimo] = [pegando[0]!, pegando[pegando.length - 1]!];
    expect(ultimo.p1.depth!.look).toEqual(primero.p1.depth!.look);
    const d = lejos(r.fin);
    expect(r.fin.p1.depth!.look.z).toBeCloseTo((z(r.fin.p2) - z(r.fin.p1)) / d, 1);
  });

  it('lo que se tira vuela derecho y también se esquiva', () => {
    const opciones: MatchOptions = { startDistance: 3.4, props: [{ id: 'mate', x: -1.7 }] };
    const tira: Entrada = (t) => ({ grab: t === 0 || t === 20 });
    const pega = (p2: Entrada) =>
      jugar(tira, { p2, opciones, ticks: 90 }).eventos.some((e) => e.type === 'prop_hit');
    expect(pega(() => ({}))).toBe(true);
    expect(pega((t) => ({ sideIn: t > 20 }))).toBe(false);
  });
});

describe('choques', () => {
  const escritorio: Obstacle = {
    id: 'escritorio',
    name: 'el escritorio',
    x: 2.4,
    z: 0,
    halfX: 0.4,
    halfZ: 0.75,
    height: 0.77,
  };
  const poste: Obstacle = { id: 'poste', name: 'el poste', x: 0, z: -2, radius: 0.06, height: 3 };

  it('un objeto frena al que camina y al que salta', () => {
    for (const e of [{ left: true }, { left: true, up: true }]) {
      const mueble = { ...escritorio, x: -2.4 };
      const r = jugar(() => e, { arena: patio(mueble), ticks: 200 });
      expect(r.fin.p1.x).toBeGreaterThanOrEqual(-2 + BODY_RADIUS - 1e-6);
      expect(r.eventos.some((x) => x.type === 'crash')).toBe(false);
    }
  });

  it('un golpe fuerte contra el objeto duele y aturde más, una sola vez', () => {
    const empuja = withAttack(FIXTURE, 'kick_heavy', { pushback: 3 });
    const patea: Entrada = (t) => ({ kickHeavy: t === 0 });
    const libre = jugar(patea, { def1: empuja, ticks: 60 });
    const contra = jugar(patea, { def1: empuja, arena: patio(escritorio), ticks: 60 });
    const choques = contra.eventos.filter((e) => e.type === 'crash');
    expect(choques).toHaveLength(1);
    expect(choques[0]).toMatchObject({ player: 1, target: 2, quality: 'el escritorio' });
    expect(contra.fin.p2.health).toBe(libre.fin.p2.health - CRASH_DAMAGE);
    const aturdido = (r: typeof libre) =>
      r.estados.filter((s) => s.p2.state === 'hit' || s.p2.state === 'knockdown').length;
    expect(aturdido(contra)).toBeGreaterThan(aturdido(libre));
  });

  it('el choque nunca deja K.O.', () => {
    const roza = withAttack(FIXTURE, 'kick_heavy', { pushback: 3, damage: 122 });
    const r = jugar((t) => ({ kickHeavy: t === 0 }), {
      def1: roza,
      arena: patio(escritorio),
      ticks: 60,
    });
    expect(r.eventos.some((e) => e.type === 'crash')).toBe(true);
    expect(r.fin.p2.health).toBe(1);
  });

  it('resbala contra las cosas y no se saltea un poste fino por más rápido que vaya', () => {
    const arena = patio(poste);
    const p = { x: 0.1, z: 0 };
    slide(arena, p, 0, -4);
    expect(Math.hypot(p.x - poste.x, p.z - poste.z)).toBeGreaterThanOrEqual(0.41 - 1e-6);
    expect(isFree(arena, p)).toBe(true);
    const contraPared = { x: 6, z: 0 };
    slide(arena, contraPared, 3, 1);
    expect(contraPared.x).toBeCloseTo(7 - BODY_RADIUS);
    expect(contraPared.z).toBeCloseTo(1);
  });

  it('lo que se tira pasa por arriba de lo bajo y se cae contra lo alto, a mano', () => {
    const cae = (height: number) => {
      const arena = patio({ ...escritorio, x: 1, halfX: 0.2, height });
      const r = jugar((t) => ({ grab: t === 0 || t === 20 }), {
        p2: () => ({ sideIn: true }),
        arena,
        opciones: { startDistance: 6, props: [{ id: 'mate', x: -3 }] },
        ticks: 160,
      });
      const p = r.fin.props![0]!;
      expect(p.state).toBe('ground');
      expect(isFree(arena, { x: p.x, z: p.z! })).toBe(true);
      return p.x;
    };
    expect(cae(0.3)).toBeGreaterThan(1);
    expect(cae(2.5)).toBeLessThan(1);
  });
});

describe('objetos que se rompen', () => {
  const silla = (extra: Partial<Obstacle> = {}): Obstacle => ({
    id: 'silla',
    name: 'la silla',
    x: 1,
    z: 0,
    radius: 0.3,
    height: 1,
    toughness: 3,
    ...extra,
  });
  /** Pegándole a la silla que tiene adelante, con el rival bien lejos. */
  const solo = { arena: patio(silla()), opciones: { startDistance: 1 } };
  const alLado = { ...solo, opciones: { startDistance: 6 } };
  const cerca = (o: Obstacle) => ({ ...alLado, arena: patio({ ...o, x: -2.2 }) });
  const de = (r: ReturnType<typeof jugar>, tipo: EngineEvent['type']) =>
    r.eventos.filter((e) => e.type === tipo);
  const quedan = (r: ReturnType<typeof jugar>) => r.fin.depth!.arena.obstacles.map((o) => o.id);

  it('aguanta los golpes que dice la ficha y al último desaparece', () => {
    const r = jugar((t) => ({ punchLight: t % 40 === 0 }), { ...cerca(silla()), ticks: 60 });
    expect(de(r, 'object_hit')).toHaveLength(2);
    expect(r.fin.depth!.arena.obstacles[0]!.wear).toBe(2);
    const roto = jugar((t) => ({ punchLight: t % 40 === 0 }), { ...cerca(silla()), ticks: 120 });
    expect(de(roto, 'object_break')).toEqual([
      expect.objectContaining({ player: 1, prop: 'silla', quality: 'la silla' }),
    ]);
    expect(quedan(roto)).toEqual([]);
  });

  it('un golpe fuerte vale por dos y cada golpe cuenta una sola vez', () => {
    const r = jugar((t) => ({ kickHeavy: t === 0 }), { ...cerca(silla()), ticks: 80 });
    expect(de(r, 'object_hit')).toHaveLength(1);
    expect(r.fin.depth!.arena.obstacles[0]!.wear).toBe(2);
  });

  it('la embestida lo rompe de una y sigue de largo', () => {
    const thiago = fichaAFighter(obtenerPersonaje('thiago')!);
    const r = jugar((t) => ({ down: t < 6, right: t >= 3 && t < 9, punchLight: t === 8 }), {
      ...cerca(silla({ toughness: 5 })),
      def1: thiago,
      ticks: 60,
    });
    expect(de(r, 'special')).toHaveLength(1);
    expect(de(r, 'object_hit')).toHaveLength(0);
    expect(de(r, 'object_break')).toHaveLength(1);
    expect(r.fin.p1.x).toBeGreaterThan(-2.4);
  });

  it('corriendo de frente se la lleva puesta, y caminando no le hace nada', () => {
    const corre: Entrada = (t) => ({ right: t < 3 || t > 6 });
    const r = jugar(corre, { ...cerca(silla({ toughness: 2 })), ticks: 25 });
    expect(de(r, 'object_hit')).toHaveLength(1);
    expect(r.fin.p1.dash).toBeNull();
    const camina = jugar(() => ({ right: true }), { ...cerca(silla()), ticks: 120 });
    expect(camina.eventos).toEqual([]);
  });

  it('al rival lo tiran contra ella: a los tumbos la sacude, volando la rompe y sigue', () => {
    const patea: Entrada = (t) => ({ kickHeavy: t === 0 });
    const mesa = silla({ x: 2.2, toughness: 5 });
    const def = (extra: object) => withAttack(FIXTURE, 'kick_heavy', { pushback: 3, ...extra });
    const o = { arena: patio(mesa), ticks: 60 };
    const tumbos = jugar(patea, { ...o, def1: def({ knockdown: false }) });
    expect(de(tumbos, 'crash')).toHaveLength(1);
    expect(tumbos.fin.depth!.arena.obstacles[0]!.wear).toBe(2);
    expect(tumbos.fin.p2.x).toBeLessThan(mesa.x);
    const volando = jugar(patea, { ...o, def1: def({ knockdown: true }) });
    expect(de(volando, 'object_break')).toHaveLength(1);
    expect(de(volando, 'object_break')[0]!.player).toBe(1);
    expect(volando.fin.p2.x).toBeGreaterThan(tumbos.fin.p2.x + 0.1);
  });

  it('el que está en el medio tapa lo que tiene atrás', () => {
    const r = jugar((t) => ({ punchLight: t === 0 }), {
      arena: patio(silla({ x: 1.25 })),
      p2: () => ({ block: true }),
      ticks: 30,
    });
    expect(de(r, 'block')).toHaveLength(1);
    expect(de(r, 'object_hit')).toHaveLength(0);
  });

  it('lo que se tira también gasta', () => {
    const r = jugar((t) => ({ grab: t === 0 || t === 20 }), {
      arena: patio(silla({ x: 0, height: 2.5, toughness: 1 })),
      opciones: { startDistance: 6, props: [{ id: 'mate', x: -3 }] },
      ticks: 120,
    });
    expect(de(r, 'object_break')).toHaveLength(1);
  });

  it('las paredes, los postes y todo lo que no tiene aguante no se rompen', () => {
    const poste = silla();
    delete (poste as { toughness?: number }).toughness;
    const r = jugar((t) => ({ kickHeavy: t % 60 === 0 }), { ...cerca(poste), ticks: 600 });
    expect(quedan(r)).toEqual(['silla']);
    expect(r.eventos.filter((e) => e.type.startsWith('object'))).toEqual([]);
  });

  it('sigue roto en el round que viene y vuelve en la pelea siguiente', () => {
    const o = { ...cerca(silla({ toughness: 1 })), ticks: 400 };
    const r = jugar((t) => ({ punchLight: t === 0 }), {
      ...o,
      opciones: { ...o.opciones, roundSeconds: 2 },
    });
    expect(r.fin.round).toBeGreaterThan(1);
    expect(quedan(r)).toEqual([]);
    const otra = jugar(() => ({}), { ...o, ticks: 1 });
    expect(quedan(otra)).toEqual(['silla']);
  });

  it('en la práctica se arma sola al rato, si no hay nadie parado ahí', () => {
    const o = { ...cerca(silla({ toughness: 1 })), ticks: PRACTICE_REBUILD_TICKS + 40 };
    const practica = { ...o.opciones, practice: true };
    const pega: Entrada = (t) => ({ punchLight: t === 0 });
    expect(quedan(jugar(pega, { ...o, opciones: practica }))).toEqual(['silla']);
    const encima: Entrada = (t) => ({ punchLight: t === 0, right: t > 40 && t < 56 });
    expect(quedan(jugar(encima, { ...o, opciones: practica }))).toEqual([]);
    expect(quedan(jugar(pega, o))).toEqual([]);
  });
});

describe('contra la pared', () => {
  /** p2 pegado a la pared de la derecha y p1 encima. */
  const pared = (zMax = 5): DepthArena => ({ ...patio(), xMax: 0.55 + BODY_RADIUS, zMax });
  const quieto = { arena: pared(), opciones: { practice: true } };

  it('ni los golpes ni los empujones lo despegan ni lo corren', () => {
    for (const cubre of [false, true]) {
      // El otro le pega y se le tira encima desde todos los ángulos.
      const r = jugar(
        (t) => ({
          right: t % 50 < 30,
          sideIn: t % 180 === 40,
          sideOut: t % 180 === 130,
          kickLight: t % 50 === 35,
          punchHeavy: t % 50 === 10,
        }),
        { ...quieto, p2: () => ({ block: cubre }), ticks: 600 },
      );
      expect(r.eventos.some((e) => e.type === (cubre ? 'block' : 'hit'))).toBe(true);
      for (const s of r.estados.slice(1)) {
        expect(s.p2.x).toBeCloseTo(0.55, 5);
        expect(z(s.p2)).toBeCloseTo(0, 5);
        expect(s.p2.depth!.cornered).toBe(true);
      }
    }
  });

  it('el que cae de costado contra la pared no resbala', () => {
    const p = { x: 6, z: 0 };
    const choque = stagger(patio(), p, 3, 1);
    expect(choque).toMatchObject({ id: null, name: 'la pared' });
    expect(p.x).toBeCloseTo(7 - BODY_RADIUS);
    expect(p.z).toBeLessThan(0.3);
  });

  it('sale caminando de costado, saltando o empujando, aunque lo tapen', () => {
    // En la esquina, con el otro caminándole encima todo el tiempo.
    const rincon = { ...quieto, arena: pared(BODY_RADIUS) };
    const encima: Entrada = (_, m) => ({ [m.p2.x > m.p1.x ? 'right' : 'left']: true });
    const costado = jugar(encima, { ...rincon, p2: () => ({ sideIn: true }), ticks: 90 });
    expect(Math.min(...costado.estados.map((s) => z(s.p2)))).toBeLessThan(-1);
    const salto = jugar(encima, {
      ...rincon,
      p2: (t) => ({ left: true, up: t < 10 }),
      ticks: 90,
    });
    expect(salto.estados.some((s) => !s.p2.depth!.cornered && s.p2.x < 0)).toBe(true);
    const empuja = jugar(() => ({}), { ...rincon, p2: () => ({ left: true }), ticks: 90 });
    expect(empuja.fin.p2.x).toBeLessThan(0.3);
  });

  it('ningún personaje lo deja ahí para siempre: los golpes seguidos se cortan', () => {
    const botones: Partial<InputFrame>[] = [
      { punchLight: true },
      { punchHeavy: true },
      { kickLight: true },
      { kickHeavy: true },
      { down: true, punchLight: true },
      { down: true, kickLight: true },
      {},
    ];
    const defensa = fichaAFighter(personajesJugables[0]!);
    for (const ficha of personajesJugables)
      for (let semilla = 1; semilla <= 4; semilla++) {
        const azar = mulberry32(semilla);
        let m = createMatch(
          { p1: fichaAFighter(ficha), p2: defensa },
          { ...quieto.opciones, startDistance: 1.1, depth: pared() },
        );
        let [seguidos, peor, boton] = [0, 0, {} as Partial<InputFrame>];
        let corrido = 0;
        for (let t = 0; t < 1200; t++) {
          if (t % 5 === 0) boton = botones[Math.floor(azar() * botones.length)]!;
          const p1 = mkInput({ right: !boton.down, ...(t % 5 < 3 ? boton : {}) });
          m = step(m, p1, mkInput({ sideIn: t % 6 < 3 }));
          if (['idle', 'walk', 'knockdown'].includes(m.p2.state)) seguidos = 0;
          seguidos += m.events.filter((e) => e.type === 'hit' && e.target === 2).length;
          peor = Math.max(peor, seguidos);
          corrido = Math.max(corrido, Math.abs(z(m.p2)));
        }
        expect(peor, ficha.id).toBeLessThanOrEqual(CORNER_MAX_HITS);
        expect(corrido, ficha.id).toBeGreaterThan(1);
      }
  });

  it('pasados los golpes de siempre, cae y puede levantarse', () => {
    const liviano = withAttack(FIXTURE, 'punch_light', { hitstun: 60, pushback: 0, damage: 1 });
    const r = jugar((t) => ({ punchLight: t % 20 < 2 }), {
      ...quieto,
      def1: liviano,
      ticks: 60 * 10,
    });
    const caidas = r.estados.filter(
      (s, i) => s.p2.state === 'knockdown' && r.estados[i - 1]!.p2.state !== 'knockdown',
    );
    expect(caidas.length).toBeGreaterThan(1);
    expect(Math.max(...r.estados.map((s) => s.p2.comboCount))).toBe(CORNER_MAX_HITS);
  });
});

describe('cámara', () => {
  it('la derecha de la pantalla sigue a los dos sin darse vuelta de golpe', () => {
    let eje = { x: 1, z: 0 };
    for (let i = 0; i <= 200; i++) {
      const a = (i / 200) * Math.PI * 2;
      const antes = eje;
      eje = nextAxis(eje, { x: 0, z: 0 }, { x: 2 * Math.cos(a), z: 2 * Math.sin(a) });
      expect(antes.x * eje.x + antes.z * eje.z).toBeGreaterThan(0.99);
    }
    expect(eje.x).toBeCloseTo(1);
  });

  it('el que pasa por arriba del otro cambia de lado', () => {
    const r = jugar((t) => ({ up: t < 12, right: t < 60 }), { ticks: 80 });
    expect(r.fin.p1.x).toBeGreaterThan(r.fin.p2.x);
    expect(r.fin.depth!.axis.x).toBeCloseTo(1);
    expect(r.fin.p1.facing).toBe(-1);
  });
});

describe('la CPU en la pelea 3D', () => {
  const arena = patio(
    { id: 'mesa', name: 'la mesa', x: 2, z: -2, halfX: 0.75, halfZ: 0.4, height: 0.77 },
    { id: 'poste', name: 'el poste', x: -1, z: 2, radius: 0.08, height: 2 },
    { id: 'perro', x: -3, z: -1, radius: 0.45, height: 0.6 },
    { id: 'heladera', name: 'la heladera', x: 3.5, z: 1.5, halfX: 0.5, halfZ: 0.4, height: 1.9 },
  );
  const cpu = (seed: number, difficulty: AiDifficulty) =>
    withDepth(createAi({ seed, difficulty }), { seed, difficulty });

  const pelea = (seed: number, difficulty: AiDifficulty) => {
    let m = createMatch(
      { p1: FIXTURE, p2: FIXTURE },
      { depth: arena, props: [{ id: 'mate', x: 1, z: 0.5 }] },
    );
    const [a, b] = [cpu(seed, difficulty), cpu(seed + 100, difficulty)];
    const visto = { side: 0, hit: 0, jump: 0 };
    let t = 0;
    for (; t < 60 * 300 && m.phase !== 'match_over'; t++) {
      const antes = m;
      m = step(m, a(m, 1), b(m, 2));
      for (const f of [m.p1, m.p2])
        if (!isFree(arena, { x: f.x, z: z(f) })) throw new Error(`metido en algo, tick ${t}`);
      if (m.p1.dash === 'side' && antes.p1.dash !== 'side') visto.side++;
      if (m.p1.airborne && !antes.p1.airborne && m.p1.state === 'jump') visto.jump++;
      visto.hit += m.events.filter((e) => e.type === 'hit').length;
    }
    return { visto, fin: { ...m, internals: null }, t };
  };

  it('pelea hasta el final, usa los costados y nadie queda metido en nada', () => {
    for (const dificultad of ['facil', 'normal', 'dificil'] as const) {
      const total = { side: 0, hit: 0, jump: 0 };
      for (let seed = 1; seed <= 4; seed++) {
        const r = pelea(seed, dificultad);
        expect(r.fin.phase, `${dificultad} ${seed}`).toBe('match_over');
        for (const k of ['side', 'hit', 'jump'] as const) total[k] += r.visto[k];
      }
      for (const [que, veces] of Object.entries(total))
        expect(veces, `${dificultad}: ${que}`).toBeGreaterThan(3);
    }
  });

  it('con la misma semilla, la misma pelea', () => {
    expect(pelea(7, 'normal')).toEqual(pelea(7, 'normal'));
  });

  it('en la clásica juega igual que siempre', () => {
    const correr = (costados: boolean) => {
      const hacer = (seed: number) => {
        const base = createAi({ seed, difficulty: 'dificil' });
        return costados ? withDepth(base, { seed, difficulty: 'dificil' }) : base;
      };
      const [a, b] = [hacer(3), hacer(4)];
      let m = createMatch({ p1: FIXTURE, p2: FIXTURE });
      for (let t = 0; t < 3000; t++) m = step(m, a(m, 1), b(m, 2));
      return { ...m, internals: null };
    };
    expect(correr(true)).toEqual(correr(false));
  });

  it('`flatten` deja la distancia de verdad', () => {
    const r = jugar((t) => ({ sideIn: t < 80 }), { opciones: { startDistance: 3 }, ticks: 80 });
    const plano = flatten(r.fin);
    expect(Math.abs(plano.p2.x - plano.p1.x)).toBeCloseTo(lejos(r.fin), 2);
  });
});
