/** Peleas por equipos: relevo, equipos desparejos, caídos, el final y los que se van. */
import { describe, expect, it } from 'vitest';
import { TAG_COOLDOWN_TICKS, TAG_KO_TICKS, TAG_SAFE_TICKS, TICKS_PER_SECOND } from './constants';
import { createAi } from './ai';
import { createMatch, retireMember, step } from './match';
import { FIXTURE, fixtureFighter, mkInput, withAttack } from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { EngineEvent, FighterDefinition, InputFrame, MatchOptions, MatchState } from './types';

const def = (id: string, over: Partial<FighterDefinition> = {}) => fixtureFighter({ id, ...over });
/** De un golpe tira a cualquiera: para llegar rápido a los finales. */
const bestia = (id: string) => withAttack(def(id), 'punch_light', { damage: 500 });

/** Un equipo contra otro; el primero de cada lista empieza peleando. */
const armar = (
  uno: readonly FighterDefinition[],
  dos: readonly FighterDefinition[],
  opciones: MatchOptions = {},
) =>
  createMatch(
    { p1: uno[0]!, p2: dos[0]! },
    { ...opciones, bench: { p1: uno.slice(1), p2: dos.slice(1) } },
  );

const TAG = mkInput({ tag: true });
const PUNO = mkInput({ punchLight: true });

/** Juega `n` ticks y junta los eventos; `en1`/`en2` dicen qué se aprieta en cada uno. */
function correr(
  s: MatchState,
  n: number,
  en1: (i: number, s: MatchState) => InputFrame = () => NEUTRAL_INPUT,
  en2: (i: number, s: MatchState) => InputFrame = () => NEUTRAL_INPUT,
) {
  const eventos: EngineEvent[] = [];
  for (let i = 0; i < n; i++) {
    s = step(s, en1(i, s), en2(i, s));
    eventos.push(...s.events);
  }
  return { s, eventos };
}
const una = (input: InputFrame) => (i: number) => (i === 0 ? input : NEUTRAL_INPUT);
const activo = (s: MatchState, lado: 0 | 1) => s.teams![lado].members[s.teams![lado].active]!.id;

describe('relevo', () => {
  it('entra el compañero cayendo desde arriba y el que sale guarda su vida', () => {
    let s = armar(
      [def('a'), def('b', { stats: { speed: 5, strength: 5, stamina: 9 } })],
      [def('x')],
      {
        startDistance: 1,
      },
    );
    // Le pegan al primero antes de que salga.
    ({ s } = correr(s, 60, undefined, una(PUNO)));
    const herido = s.p1.health;
    expect(herido).toBeLessThan(s.p1.maxHealth);
    const x = s.p1.x;
    const r = correr(s, 1, una(TAG));
    expect(r.eventos).toContainEqual(
      expect.objectContaining({ type: 'tag', player: 1, member: 1, quality: 'tag' }),
    );
    s = r.s;
    expect(activo(s, 0)).toBe('b');
    expect(s.p1).toMatchObject({ x, state: 'jump', health: s.p1.maxHealth });
    expect(s.p1.y).toBeGreaterThan(2);
    expect(s.teams![0].members[0]!.health).toBe(herido);
    expect(s.teams![0].leaving).toMatchObject({ member: 0, ticks: 0 });
    ({ s } = correr(s, 40));
    expect(s.p1).toMatchObject({ state: 'idle', y: 0 });
    // Y vuelve tal como se fue.
    ({ s } = correr(s, TAG_COOLDOWN_TICKS));
    ({ s } = correr(s, 1, una(TAG)));
    expect(activo(s, 0)).toBe('a');
    expect(s.p1.health).toBe(herido);
  });

  it('mantener apretado no cambia dos veces y hay que esperar para el siguiente', () => {
    const s0 = armar([def('a'), def('b'), def('c')], [def('x')]);
    const { s, eventos } = correr(s0, TAG_COOLDOWN_TICKS + 60, () => TAG);
    expect(eventos.filter((e) => e.type === 'tag')).toHaveLength(1);
    expect(activo(s, 0)).toBe('b');
    const enseguida = correr(correr(s0, 1, una(TAG)).s, 60, (i) =>
      i === 30 ? TAG : NEUTRAL_INPUT,
    );
    expect(enseguida.eventos).toEqual([]);
    expect(enseguida.s.teams![0].cooldown).toBeGreaterThan(0);
  });

  it('con tres va pasando de a uno y da la vuelta', () => {
    let s = armar([def('a'), def('b'), def('c')], [def('x')]);
    const orden: string[] = [];
    for (let i = 0; i < 4; i++) {
      orden.push(activo(s, 0));
      ({ s } = correr(s, TAG_COOLDOWN_TICKS + 1, una(TAG)));
    }
    expect(orden).toEqual(['a', 'b', 'c', 'a']);
  });

  it('no salva de un golpe: aturdido o pegando no sale, y apretado un ratito antes queda anotado', () => {
    const s = armar([def('a'), def('b')], [def('x')], { startDistance: 1 });
    const golpeado = correr(s, 30, undefined, una(PUNO)).s;
    let t = golpeado;
    while (t.p1.state !== 'hit') t = step(t, NEUTRAL_INPUT, PUNO);
    expect(activo(correr(t, 1, una(TAG)).s, 0)).toBe('a');
    // A mitad del golpe propio, sale recién al terminar.
    const pegando = correr(s, 11, una(PUNO)).s;
    expect(pegando.p1.state).toBe('attack');
    const r = correr(pegando, 12, una(TAG));
    expect(r.eventos.filter((e) => e.type === 'tag')).toHaveLength(1);
  });

  it('al que entra no le pueden pegar hasta que cae, salvo que ataque', () => {
    const s = armar([def('a'), def('b')], [def('x')], { startDistance: 1 });
    const r = correr(correr(s, 1, una(TAG)).s, TAG_SAFE_TICKS - 2, undefined, (i) =>
      i % 2 ? PUNO : NEUTRAL_INPUT,
    );
    expect(r.eventos.filter((e) => e.type === 'hit')).toEqual([]);
    expect(r.s.p1.health).toBe(r.s.p1.maxHealth);
  });

  it('un botón que ya tenía apretado el que esperaba no sale como golpe', () => {
    const s = armar([def('a'), def('b')], [def('x')]);
    const { s: despues } = correr(correr(s, 1, una(TAG)).s, 40, () => PUNO);
    expect(despues.p1.state).toBe('idle');
  });

  it('sin compañeros la tecla no hace nada', () => {
    const solo = createMatch({ p1: FIXTURE, p2: FIXTURE });
    expect(solo.teams).toBeUndefined();
    expect(correr(solo, 5, () => TAG).eventos).toEqual([]);
    const dosContraUno = armar([def('a'), def('b')], [def('x')]);
    expect(correr(dosContraUno, 5, undefined, () => TAG).eventos).toEqual([]);
  });

  it('el X-ray no se gasta contra el que está entrando', () => {
    const s = armar([def('a'), def('b')], [def('x')], { startDistance: 1, initialMeter: 1 });
    const xray = mkInput({ punchHeavy: true, kickHeavy: true });
    const r = correr(correr(s, 1, una(TAG)).s, 3, undefined, una(xray));
    expect(r.eventos.map((e) => e.type)).toContain('xray_denied');
    expect(r.s.p2.meter).toBe(1);
  });
});

describe('cuando cae uno', () => {
  it('entra el que sigue, y la pelea termina cuando no queda nadie', () => {
    let s = armar([bestia('a')], [def('x'), def('y'), def('z')], { startDistance: 1 });
    const caidas: string[] = [];
    const entran: (number | undefined)[] = [];
    let ticks = 0;
    let previo = NEUTRAL_INPUT;
    while (s.phase !== 'match_over' && ticks++ < 3000) {
      // Se acerca y pega.
      const lejos = Math.abs(s.p2.x - s.p1.x) > 1;
      const input = lejos
        ? mkInput(s.p2.x > s.p1.x ? { right: true } : { left: true })
        : previo.punchLight
          ? NEUTRAL_INPUT
          : PUNO;
      previo = input;
      const antes = activo(s, 1);
      s = step(s, input, NEUTRAL_INPUT);
      for (const e of s.events) {
        if (e.type === 'ko') caidas.push(antes);
        if (e.type === 'tag') entran.push(e.member);
      }
    }
    expect(caidas).toEqual(['x', 'y', 'z']);
    expect(entran).toEqual([1, 2]);
    expect(s).toMatchObject({ winner: 1, method: 'ko', round: 1, roundWins: [1, 0] });
  });

  it('se frena con el caído en el piso y el nuevo entra lejos del rival', () => {
    let s = armar([bestia('a')], [def('x'), def('y')], { startDistance: 1 });
    while (s.phase === 'fighting') s = step(s, s.tick % 20 ? NEUTRAL_INPUT : PUNO, NEUTRAL_INPUT);
    expect(s).toMatchObject({ phase: 'tag', winner: null });
    expect(s.p2.state).toBe('ko');
    const reloj = s.roundTicks;
    const r = correr(s, TAG_KO_TICKS, () => PUNO);
    expect(r.eventos).toEqual([
      expect.objectContaining({ type: 'tag', player: 2, member: 1, quality: 'ko' }),
    ]);
    expect(r.s).toMatchObject({ phase: 'fighting', roundTicks: reloj });
    expect(activo(r.s, 1)).toBe('y');
    expect(Math.abs(r.s.p2.x - r.s.p1.x)).toBeGreaterThan(1.5);
    expect(r.s.teams![1].leaving).toBeNull();
  });

  it('contra la pared entra del otro lado, siempre adentro del escenario', () => {
    let s = armar([bestia('a')], [def('x'), def('y')], { startDistance: 1, stageHalfWidth: 2 });
    while (s.phase === 'fighting') {
      const cerca = Math.abs(s.p2.x - s.p1.x) < 0.9 && s.p1.x > 0.7;
      s = step(
        s,
        cerca ? (s.tick % 2 ? PUNO : NEUTRAL_INPUT) : mkInput({ right: true }),
        NEUTRAL_INPUT,
      );
    }
    ({ s } = correr(s, TAG_KO_TICKS));
    expect(Math.abs(s.p2.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(s.p2.x - s.p1.x)).toBeGreaterThan(1.2);
  });

  it('si caen los dos a la vez entran dos; y si no queda nadie de ninguno, es empate', () => {
    // Los dos pegan en el mismo tick.
    const s = armar([bestia('a'), bestia('b')], [bestia('x'), bestia('y')], { startDistance: 1 });
    let r = correr(s, 20, una(PUNO), una(PUNO));
    expect(r.s).toMatchObject({ phase: 'tag' });
    r = correr(r.s, TAG_KO_TICKS);
    expect(r.eventos.filter((e) => e.type === 'tag')).toHaveLength(2);
    expect([activo(r.s, 0), activo(r.s, 1)]).toEqual(['b', 'y']);
    expect(r.s.p1.x).toBeLessThan(r.s.p2.x);
    // Se dejan caer, se arriman y se pegan otra vez a la vez.
    let t = correr(r.s, 40).s;
    while (t.phase === 'fighting') {
      const input = Math.abs(t.p2.x - t.p1.x) > 1 ? {} : { punchLight: t.tick % 20 === 0 };
      t = step(
        t,
        mkInput({ ...input, right: Math.abs(t.p2.x - t.p1.x) > 1 }),
        mkInput({ ...input, left: Math.abs(t.p2.x - t.p1.x) > 1 }),
      );
    }
    expect(t).toMatchObject({ phase: 'match_over', winner: 0, method: 'draw' });
  });
});

describe('por tiempo', () => {
  it('dura más cuantos más haya, y gana el que conserva más de lo suyo', () => {
    expect(armar([def('a'), def('b')], [def('x')]).roundTicksLimit).toBe(120 * TICKS_PER_SECOND);
    expect(armar([def('a'), def('b')], [def('x'), def('y')]).roundTicksLimit).toBe(
      180 * TICKS_PER_SECOND,
    );
    // 1 contra 2, sin un golpe: están iguales aunque un equipo sume el doble.
    const s = armar([def('a')], [def('x'), def('y')], { roundSeconds: 1, startDistance: 1 });
    expect(correr(s, 61).s).toMatchObject({ phase: 'match_over', winner: 0 });
    expect(correr(s, 61, una(PUNO)).s).toMatchObject({ winner: 1, method: 'time' });
  });
});

describe('a varios rounds', () => {
  /** `a` tira de un golpe a los que entren, hasta que termina el round o la pelea. */
  const ganarRound = (s: MatchState): MatchState => {
    let previo = NEUTRAL_INPUT;
    const { round } = s;
    for (let i = 0; i < 3000 && s.round === round && s.phase !== 'match_over'; i++) {
      const lejos = Math.abs(s.p2.x - s.p1.x) > 1;
      const input = lejos
        ? mkInput(s.p2.x > s.p1.x ? { right: true } : { left: true })
        : previo.punchLight
          ? NEUTRAL_INPUT
          : PUNO;
      previo = input;
      s = step(s, input, NEUTRAL_INPUT);
    }
    return s;
  };

  it('en el round siguiente vuelven todos, con la vida llena, y arranca el primero', () => {
    const s = armar([bestia('a'), def('b')], [def('x'), def('y')], { roundsToWin: 2 });
    // Con un compañero herido en el banco y otro peleando en su lugar.
    let r = correr(s, 60, undefined, una(PUNO)).s;
    const fin = ganarRound(r);
    expect(fin).toMatchObject({ round: 2, roundTicks: 0, roundWins: [1, 0], phase: 'fighting' });
    expect(fin.teams!.map((t) => t.active)).toEqual([0, 0]);
    for (const t of fin.teams!)
      for (const m of t.members) expect(m).toMatchObject({ health: m.maxHealth, retired: false });
    expect([fin.p1.x, fin.p2.x]).toEqual([s.p1.x, s.p2.x]);
    expect(fin.p2.health).toBe(fin.p2.maxHealth);
    // La barra de cada uno se conserva, como en la de uno contra uno.
    expect(fin.teams![1].members.some((m) => m.meter > 0)).toBe(true);
    r = ganarRound(fin);
    expect(r).toMatchObject({ round: 2, phase: 'match_over', winner: 1, roundWins: [2, 0] });
  });

  it('el que se fue no vuelve en el round siguiente, ni cuenta para el que gana por tiempo', () => {
    let s = armar([bestia('a')], [def('x'), def('y'), def('z')], {
      roundsToWin: 2,
      roundSeconds: 60,
    });
    s = ganarRound(retireMember(s, 2, 0));
    expect(s.round).toBe(2);
    expect(activo(s, 1)).toBe('y');
    expect(s.teams![1].members.map((m) => [m.retired, m.health > 0])).toEqual([
      [true, false],
      [false, true],
      [false, true],
    ]);
    // Nadie se toca: los dos equipos tienen todo lo suyo.
    ({ s } = correr(s, 60 * TICKS_PER_SECOND));
    expect(s).toMatchObject({ phase: 'round_over', winner: 0, roundWins: [1, 0] });
  });

  it('un empate no suma: se juega otro round', () => {
    let s = armar([def('a'), def('b')], [def('x')], { roundsToWin: 2, roundSeconds: 1 });
    ({ s } = correr(s, 61));
    expect(s).toMatchObject({ phase: 'round_over', winner: 0, roundWins: [0, 0] });
    expect(correr(s, 60).s).toMatchObject({ round: 2, phase: 'fighting' });
  });

  it('si se va un equipo entero, no hay más rounds: gana el otro', () => {
    const s = armar([def('a'), def('b')], [def('x'), def('y')], { roundsToWin: 3 });
    const peleando = correr(retireMember(retireMember(s, 1, 0), 1, 1), 1).s;
    expect(peleando).toMatchObject({ phase: 'match_over', winner: 2, round: 1 });
    // Lo mismo si se van entre un round y otro.
    const entre = correr(
      armar([def('a'), def('b')], [def('x'), def('y')], { roundsToWin: 3, roundSeconds: 1 }),
      61,
    ).s;
    expect(entre.phase).toBe('round_over');
    expect(correr(retireMember(retireMember(entre, 1, 0), 1, 1), 60).s).toMatchObject({
      phase: 'match_over',
      winner: 2,
    });
  });
});

describe('el que se va', () => {
  it('esperando: ya no puede entrar', () => {
    let s = retireMember(armar([def('a'), def('b'), def('c')], [def('x')]), 1, 1);
    expect(s.teams![0].members.map((m) => m.retired)).toEqual([false, true, false]);
    ({ s } = correr(s, 1, una(TAG)));
    expect(activo(s, 0)).toBe('c');
  });

  it('peleando: cae y sigue un compañero; si era el último, pierde', () => {
    const s = armar([def('a'), def('b')], [def('x')]);
    const r = correr(retireMember(s, 1, 0), 1 + TAG_KO_TICKS);
    expect(r.eventos.map((e) => [e.type, e.quality])).toEqual([
      ['ko', 'retired'],
      ['tag', 'ko'],
    ]);
    expect(activo(r.s, 0)).toBe('b');
    expect(correr(retireMember(s, 2, 0), 1).s).toMatchObject({ phase: 'match_over', winner: 1 });
  });

  it('justo cuando iba a entrar: termina la pelea en vez de quedarse esperando', () => {
    let s = correr(retireMember(armar([def('a'), def('b')], [def('x')]), 1, 0), 10).s;
    expect(s.phase).toBe('tag');
    s = correr(retireMember(s, 1, 1), TAG_KO_TICKS + 1).s;
    expect(s).toMatchObject({ phase: 'match_over', winner: 2 });
  });

  it('no toca el estado anterior', () => {
    const s = armar([def('a'), def('b')], [def('x')]);
    const copia = JSON.stringify(s);
    retireMember(s, 1, 0);
    correr(s, 5, una(TAG));
    expect(JSON.stringify(s)).toBe(copia);
  });
});

describe('peleas enteras por equipos', () => {
  const EQUIPOS = [
    [2, 1],
    [2, 2],
    [3, 2],
    [3, 3],
    [1, 3],
  ] as const;
  /** La CPU de los dos lados, pidiendo relevo cada tanto. */
  const pelear = (n1: number, n2: number, semilla: number) => {
    const lista = (n: number, id: string) => Array.from({ length: n }, (_, i) => def(`${id}${i}`));
    let s = armar(lista(n1, 'a'), lista(n2, 'x'));
    const cpu = [
      createAi({ seed: semilla, difficulty: 'dificil' }),
      createAi({ seed: semilla + 1, difficulty: 'dificil' }),
    ];
    const eventos: EngineEvent[] = [];
    while (s.phase !== 'match_over') {
      const con = (lado: 0 | 1, cada: number): InputFrame => ({
        ...cpu[lado]!(s, lado === 0 ? 1 : 2),
        tag: s.tick % cada === 0,
      });
      s = step(s, con(0, 400), con(1, 530));
      eventos.push(...s.events);
    }
    return { s, eventos };
  };

  it.each(EQUIPOS)('%i contra %i: termina, y termina siempre igual', (n1, n2) => {
    const a = pelear(n1, n2, 7);
    expect(JSON.stringify(pelear(n1, n2, 7).s)).toBe(JSON.stringify(a.s));
    expect(a.eventos.filter((e) => e.type === 'match_end')).toHaveLength(1);
    if (a.s.method === 'ko') {
      const perdio = a.s.teams![a.s.winner === 1 ? 1 : 0];
      expect(perdio.members.every((m) => m.health <= 0)).toBe(true);
    }
    expect(a.eventos.some((e) => e.type === 'tag' && e.quality === 'tag')).toBe(true);
  });
});
