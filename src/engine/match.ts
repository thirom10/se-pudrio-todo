/**
 * Match: máquina de rounds, timer, mejor de 3, reset por round, caja de empuje y eventos (S11).
 *
 * `createMatch` produce el estado; `step` es puro sobre ese estado: clona los luchadores,
 * avanza un tick y devuelve una copia nueva. El estado recibido nunca se modifica.
 */

import {
  applyPropHit,
  resolveAttack,
  resolveThrowHold,
  resolveXrayRequest,
  xrayPlan,
} from './combat';
import {
  BODY_RADIUS,
  BREAK_THROUGH,
  CRASH_DAMAGE,
  CRASH_HITSTUN,
  FOOT_HALF_WIDTH,
  GRAVITY,
  HAZARD_HALF_WIDTH,
  HAZARD_TICKS,
  NO_TIME_LIMIT,
  OBJECT_REACH,
  PRACTICE_REBUILD_TICKS,
  PRACTICE_REFILL_TICKS,
  PROP_GRAVITY,
  PROP_HAND_HEIGHT,
  PROP_PICKUP_RANGE,
  PROP_RADIUS,
  PROP_THROW_LIFT,
  PROP_THROW_SPEED,
  ROUND_TICKS,
  ROUND_TRANSITION_TICKS,
  SIDE_REACH,
  STAGE_HALF_WIDTH,
  TAG_KO_TICKS,
  TEAM_SECONDS_PER_FIGHTER,
  WEAR_HEAVY,
  WEAR_LIGHT,
  clamp,
} from './constants';
import {
  FRONT_LINE,
  along,
  aside,
  distance,
  faceTo,
  isCornered,
  isFree,
  length,
  nextAxis,
  separateOnFloor,
  settle,
  sweeps,
  touching,
} from './depth';
import {
  activeHitboxesWorld,
  advanceFighter,
  attackPhase,
  cloneFighter,
  createFighter,
  currentAttack,
  defaultArena,
  endXray,
  fighterSnapshot,
  canBeHit,
  hurtboxesWorld,
  interruptAttack,
  turnToRival,
  type ArenaBounds,
  type Fighter,
  type GrabAction,
} from './fighter';
import { addMeter, meterGainDealt, meterGainReceived } from './meter';
import {
  HELD_BUTTONS,
  advanceTeam,
  createTeam,
  entryAfterKo,
  entryOnFloor,
  nextMember,
  restartTeam,
  swapIn,
  teamHealth,
  teamSnapshot,
  wantsTag,
  type Team,
  type Teams,
} from './teams';
import { NEUTRAL_INPUT } from './types';
import type {
  DepthArena,
  EngineEvent,
  EngineEvents,
  FighterDefinition,
  FloorVector,
  HazardSnapshot,
  InputFrame,
  MatchOptions,
  MatchResult,
  MatchState,
  PropSnapshot,
  PropSpawn,
  RoundOutcome,
} from './types';

/** Objeto tirable interno (mutable dentro de un `step`; el estado público lleva copias). */
type Prop = { -readonly [K in keyof PropSnapshot]: PropSnapshot[K] } & {
  kind: string;
  /** Siempre 0 en la pelea clásica. */
  z: number;
  vz: number;
  /** Mancha que deja si toca el piso sin pegarle a nadie (la botella). */
  hazard?: 'cerveza';
  /** Quién lo sacó con un especial: de esos hay uno solo por jugador. */
  owner?: 1 | 2;
  /** Daño y envión propios, si no son los de cualquier objeto. */
  damage?: number;
  speed?: number;
  lift?: number;
};

/** Mancha interna: `immune[i]` = el jugador i+1 ya se resbaló y todavía no salió de la mancha. */
type Hazard = { -readonly [K in keyof HazardSnapshot]: HazardSnapshot[K] } & {
  z: number;
  immune: [boolean, boolean];
};

const spawnProps = (spawns: readonly PropSpawn[]): Prop[] =>
  spawns.map((p) => ({
    id: p.id,
    x: p.x,
    y: p.y ?? 0,
    z: p.z ?? 0,
    vx: 0,
    vy: 0,
    vz: 0,
    state: 'ground',
    holder: null,
    kind: p.id,
  }));

const propSnapshots = (props: readonly Prop[], arena: ArenaBounds): PropSnapshot[] =>
  props.map((p) => ({
    id: p.id,
    x: p.x,
    y: p.y,
    vx: p.vx,
    vy: p.vy,
    state: p.state,
    holder: p.holder,
    kind: p.kind,
    ...(arena.depth ? { z: p.z, vz: p.vz } : {}),
  }));

const hazardSnapshots = (hazards: readonly Hazard[], arena: ArenaBounds): HazardSnapshot[] =>
  hazards.map((h) => ({
    id: h.id,
    kind: h.kind,
    x: h.x,
    halfWidth: h.halfWidth,
    ticksLeft: h.ticksLeft,
    ...(arena.depth ? { z: h.z } : {}),
  }));

/** Separación inicial de los luchadores, en metros desde el centro. */
const START_DISTANCE = 2;

interface Internals {
  readonly f1: Fighter;
  readonly f2: Fighter;
  readonly defs: { readonly p1: FighterDefinition; readonly p2: FighterDefinition };
  readonly prevInputs: { readonly p1: InputFrame; readonly p2: InputFrame };
  readonly arena: ArenaBounds;
  readonly roundOverTicks: number;
  readonly startDistance: number;
  readonly propSpawns: readonly PropSpawn[];
  readonly props: readonly Prop[];
  readonly hazards: readonly Hazard[];
  /** Contador para los ids de objetos y manchas creados en la pelea (determinístico). */
  readonly spawnSeq: number;
  /** Solo por equipos. `f1`, `f2` y `defs` son siempre los que están peleando. */
  readonly teams?: Teams;
  /** La derecha de la pantalla; en la pelea clásica no cambia nunca. */
  readonly axis: FloorVector;
  /** Pelea 3D: el piso con todo sano, y ticks desde el último golpe contra algo. */
  readonly intact?: DepthArena | undefined;
  readonly objectsCalm: number;
}

interface InternalState extends MatchState {
  readonly internals: Internals;
}

const internal = (state: MatchState): InternalState => {
  const s = state as InternalState;
  if (s.internals === undefined)
    throw new TypeError('step() espera un estado devuelto por createMatch() o step()');
  return s;
};

const withInternals = (state: MatchState, internals: Internals): InternalState => ({
  ...state,
  internals,
});

/** Los equipos para el estado público; nada si es uno contra uno. */
const teamsPart = (teams: Teams | undefined, f1: Fighter, f2: Fighter): Partial<MatchState> =>
  teams ? { teams: [teamSnapshot(teams[0], f1), teamSnapshot(teams[1], f2)] } : {};

/** El piso de la pelea 3D para el estado público; nada en la clásica. */
const depthPart = (arena: ArenaBounds, axis: FloorVector): Partial<MatchState> =>
  arena.depth ? { depth: { arena: arena.depth, axis } } : {};

const emptyEvents: EngineEvents = [];

const secondsToTicks = (seconds: number): number => Math.max(1, Math.round(seconds * 60));

/** Estado inicial del match: mejor de 3, round de 99s, luchadores cara a cara. */
export const createMatch = (
  defs: { readonly p1: FighterDefinition; readonly p2: FighterDefinition },
  options: MatchOptions = {},
): MatchState => {
  const arena: ArenaBounds = {
    halfWidth: options.stageHalfWidth ?? STAGE_HALF_WIDTH,
    gravity: GRAVITY,
    ...(options.depth ? { depth: options.depth } : {}),
  };
  const startDistance = options.startDistance ?? START_DISTANCE;
  const meter = options.initialMeter ?? 0;
  const f1 = createFighter(defs.p1, -startDistance / 2, 1, arena, meter);
  const f2 = createFighter(defs.p2, startDistance / 2, -1, arena, meter);
  const propSpawns = options.props ?? [];
  const props = spawnProps(propSpawns);
  const practice = options.practice === true;
  const { p1: bench1 = [], p2: bench2 = [] } = options.bench ?? {};
  const fighters = bench1.length + bench2.length + 2;
  const teams: Teams | undefined = options.bench
    ? [
        createTeam([defs.p1, ...bench1], f1, arena, meter),
        createTeam([defs.p2, ...bench2], f2, arena, meter),
      ]
    : undefined;
  const seconds =
    options.roundSeconds === undefined && fighters > 2
      ? (fighters - 1) * TEAM_SECONDS_PER_FIGHTER
      : options.roundSeconds;
  return withInternals(
    {
      tick: 0,
      round: 1,
      roundTicks: 0,
      roundTicksLimit:
        practice || seconds === null
          ? NO_TIME_LIMIT
          : seconds === undefined
            ? ROUND_TICKS
            : secondsToTicks(seconds),
      roundWins: [0, 0],
      roundsToWin: options.roundsToWin ?? (fighters > 2 ? 1 : 2),
      phase: 'fighting',
      winner: null,
      method: null,
      stageHalfWidth: arena.halfWidth,
      gravity: arena.gravity,
      guardPressure: options.guardPressure ?? 1,
      p1: fighterSnapshot(f1, defs.p1),
      p2: fighterSnapshot(f2, defs.p2),
      inputs: { p1: NEUTRAL_INPUT, p2: NEUTRAL_INPUT },
      events: emptyEvents,
      cinematic: null,
      props: propSnapshots(props, arena),
      hazards: [],
      practice,
      ...teamsPart(teams, f1, f2),
      ...depthPart(arena, FRONT_LINE),
    },
    {
      f1,
      f2,
      defs,
      prevInputs: { p1: NEUTRAL_INPUT, p2: NEUTRAL_INPUT },
      arena,
      roundOverTicks: 0,
      startDistance,
      propSpawns,
      props,
      hazards: [],
      spawnSeq: 0,
      axis: FRONT_LINE,
      intact: options.depth,
      objectsCalm: 0,
      ...(teams ? { teams } : {}),
    },
  );
};

/**
 * Carga de la barra (S10) a partir de los golpes y bloqueos de este tick: el que recibe carga
 * `meterGainReceived` y el que pega `meterGainDealt`, sobre el daño real aplicado.
 */
const chargeMeters = (events: readonly EngineEvent[], f1: Fighter, f2: Fighter): void => {
  for (const e of events) {
    const charges =
      e.type === 'hit' || e.type === 'block' || e.type === 'throw' || e.type === 'prop_hit';
    if (!charges || !e.target || !e.damage) continue;
    const victim = e.target === 1 ? f1 : f2;
    const striker = e.player === 1 ? f1 : f2;
    victim.meter = addMeter(victim.meter, meterGainReceived(e.damage, victim.maxHealth));
    striker.meter = addMeter(striker.meter, meterGainDealt(e.damage, victim.maxHealth));
  }
};

/**
 * Cinemática del X-ray (D2, S5): congela la pelea (posiciones, timer y `tick`) e ignora los
 * inputs; solo avanza `cinematic.tick`. Cada paso juega el tick `c = cinematic.tick`: aplica los
 * golpes del guion con `tick === c` (`xray_strike`, vida con piso en 0) y después avanza; en el
 * último (`c === length - 1`) emite `xray_end`, limpia `cinematic` y deja al rival en el piso,
 * o K.O. si llegó a 0 (en práctica, sin K.O.).
 */
const stepCinematic = (s: InternalState, input1: InputFrame, input2: InputFrame): MatchState => {
  const cinematic = s.cinematic!;
  const prevInputs = { p1: input1, p2: input2 };
  const f1 = cloneFighter(s.internals.f1);
  const f2 = cloneFighter(s.internals.f2);
  const attackerNum = cinematic.attacker;
  const targetNum: 1 | 2 = attackerNum === 1 ? 2 : 1;
  const attacker = attackerNum === 1 ? f1 : f2;
  const defender = attackerNum === 1 ? f2 : f1;
  const { defs } = s.internals;
  const attackerDef = attackerNum === 1 ? defs.p1 : defs.p2;
  const { strikes } = xrayPlan(attackerDef, defender.maxHealth);
  const base = { tick: s.tick, round: s.round, player: attackerNum, target: targetNum };
  const events: EngineEvent[] = [];
  const floor = s.practice ? 1 : 0;
  strikes.forEach((hit, strike) => {
    if (hit.tick !== cinematic.tick) return;
    const damage = Math.min(hit.damage, Math.max(0, defender.health - floor));
    defender.health -= damage;
    events.push({
      ...base,
      index: events.length,
      type: 'xray_strike',
      damage,
      rawDamage: hit.damage,
      health: defender.health,
      strike,
    });
  });

  if (cinematic.tick + 1 < cinematic.length) {
    return withInternals(
      {
        ...s,
        cinematic: { ...cinematic, tick: cinematic.tick + 1 },
        p1: fighterSnapshot(f1, defs.p1),
        p2: fighterSnapshot(f2, defs.p2),
        events: events.map((e, i) => ({ ...e, index: i })),
        ...teamsPart(s.internals.teams, f1, f2),
      },
      { ...s.internals, f1, f2, prevInputs },
    );
  }
  const damage = strikes.reduce((acc, h) => acc + h.damage, 0);
  endXray(attacker);
  defender.state = defender.health <= 0 ? 'ko' : 'knockdown';
  defender.stateTicks = 0;
  defender.hitstun = 0;
  defender.blockstun = 0;
  defender.comboCount = 0;
  events.push({
    ...base,
    index: events.length,
    type: 'xray_end',
    damage,
    rawDamage: damage,
    health: defender.health,
  });
  if (defender.health <= 0) {
    events.push({
      ...base,
      index: events.length,
      player: targetNum,
      target: attackerNum,
      type: 'ko',
      quality: 'ko',
      damage: 0,
      health: 0,
    });
  }
  return finishTick(
    { ...s, cinematic: null, internals: { ...s.internals, prevInputs } },
    f1,
    f2,
    events,
    s.roundTicks,
    s.tick,
    input1,
    input2,
  );
};

/** Avanza un tick con los inputs de cada jugador y devuelve el estado nuevo. */
export const step = (state: MatchState, input1: InputFrame, input2: InputFrame): MatchState => {
  const s = internal(state);
  let { arena } = s.internals;

  if (s.phase === 'match_over') {
    return withInternals({ ...s, events: emptyEvents }, s.internals);
  }

  if (s.cinematic) return stepCinematic(s, input1, input2);
  if (s.phase === 'tag') return stepTagPause(s);

  let f1 = cloneFighter(s.internals.f1);
  let f2 = cloneFighter(s.internals.f2);

  // Pausa entre rounds: solo corre el reloj de transición, la pelea está congelada.
  if (s.phase === 'round_over') {
    const roundOverTicks = Math.max(0, s.internals.roundOverTicks - 1);
    if (roundOverTicks === 0) return nextRound(s, arena);
    return withInternals(
      { ...s, tick: s.tick + 1, events: emptyEvents },
      { ...s.internals, f1, f2, roundOverTicks },
    );
  }

  const events: EngineEvent[] = [];
  const props = s.internals.props.map((p) => ({ ...p }));
  const base = { tick: s.tick, round: s.round };
  let { defs, prevInputs: prev, teams } = s.internals;
  // Relevos: se cambia antes de todo, así el resto del tick ya es del que entró. En este tick nadie
  // lo maneja todavía: lo que llegó lo apretó el que se fue.
  if (teams) {
    const relay = (side: 0 | 1, input: InputFrame, before: InputFrame): Team => {
      const team = advanceTeam(teams![side], input, before);
      const out = side === 0 ? f1 : f2;
      const member = wantsTag(team, out);
      if (member === null) return team;
      dropHeldProp(out, props);
      const swap = swapIn(team, out, member, out, out.facing, arena);
      if (side === 0) {
        f1 = swap.fighter;
        defs = { ...defs, p1: team.members[member]!.def };
        prev = { ...prev, p1: HELD_BUTTONS };
        input1 = HELD_BUTTONS;
      } else {
        f2 = swap.fighter;
        defs = { ...defs, p2: team.members[member]!.def };
        prev = { ...prev, p2: HELD_BUTTONS };
        input2 = HELD_BUTTONS;
      }
      const player = side === 0 ? 1 : 2;
      events.push({ ...base, index: events.length, player, type: 'tag', quality: 'tag', member });
      return swap.team;
    };
    const { p1, p2 } = prev;
    teams = [relay(0, input1, p1), relay(1, input2, p2)];
  }
  // Las manchas cuentan hacia atrás y desaparecen en 0 (S6: 180 ticks).
  const hazards = s.internals.hazards
    .map((h) => ({
      ...h,
      immune: [h.immune[0], h.immune[1]] as [boolean, boolean],
      ticksLeft: h.ticksLeft - 1,
    }))
    .filter((h) => h.ticksLeft > 0);
  const seq = { next: s.internals.spawnSeq };

  let { axis, objectsCalm } = s.internals;
  turnToRival(f1, f2, axis);
  turnToRival(f2, f1, axis);
  advanceFighter(f1, defs.p1, input1, prev.p1, arena, grabAction(f1, props));
  advanceFighter(f2, defs.p2, input2, prev.p2, arena, grabAction(f2, props));
  const blows: ObjectBlow[] = [];
  collectCrash(f1, 1, events, base, blows);
  collectCrash(f2, 2, events, base, blows);
  // X-ray pedido este tick (D1): se decide antes que los golpes; si arranca, el rival queda
  // sin ataque y la cinemática se abre al cerrar el tick.
  let cinematic: MatchState['cinematic'] = null;
  if (resolveXrayRequest(f1, 1, f2, base, events) === 'start') {
    cinematic = {
      kind: 'xray',
      attacker: 1,
      tick: 0,
      length: xrayPlan(defs.p1, f2.maxHealth).length,
    };
  }
  if (resolveXrayRequest(f2, 2, f1, base, events) === 'start') {
    cinematic = {
      kind: 'xray',
      attacker: 2,
      tick: 0,
      length: xrayPlan(defs.p2, f1.maxHealth).length,
    };
  }
  for (const [f, player] of [
    [f1, 1],
    [f2, 2],
  ] as const) {
    if (f.specialSignal)
      events.push({ ...base, index: events.length, player, type: 'special', slot: 'special' });
    if (f.getupSignal && f.getupKind !== null)
      events.push({
        ...base,
        index: events.length,
        player,
        type: 'getup',
        getup: f.getupKind,
        quality: f.getupKind,
      });
    handlePropRequest(f, player, props, events, base);
    if (f.projectileSignal !== null) {
      const def = defs[player === 1 ? 'p1' : 'p2'];
      const projectile =
        f.projectileSignal < 0
          ? def.specialProjectile
          : def.extraSpecials?.[f.projectileSignal]?.projectile;
      if (projectile) {
        // El que había quedado tirado de antes desaparece: si no, el piso se llena.
        for (const q of props)
          if (q.owner === player && q.kind === projectile.kind && q.state === 'ground')
            q.state = 'gone';
        const p: Prop = {
          id: `${projectile.kind}-${seq.next++}`,
          x: f.x,
          y: PROP_HAND_HEIGHT,
          z: f.z,
          vx: 0,
          vy: 0,
          vz: 0,
          state: 'held',
          holder: player,
          kind: projectile.kind,
          owner: player,
          ...(projectile.hazard ? { hazard: projectile.hazard } : {}),
          ...(projectile.damage !== undefined ? { damage: projectile.damage } : {}),
          ...(projectile.speed !== undefined ? { speed: projectile.speed } : {}),
          ...(projectile.lift !== undefined ? { lift: projectile.lift } : {}),
        };
        props.push(p);
        launchProp(p, f, player, events, base);
      }
    }
  }

  resolveThrowHold(
    f1,
    1,
    defs.p1,
    f2,
    defs.p2,
    { ...base, defenderInput: input2, defenderPrev: prev.p2, guardPressure: s.guardPressure, axis },
    events,
  );
  resolveThrowHold(
    f2,
    2,
    defs.p2,
    f1,
    defs.p1,
    { ...base, defenderInput: input1, defenderPrev: prev.p1, guardPressure: s.guardPressure, axis },
    events,
  );

  resolveAttack(
    f1,
    1,
    defs.p1,
    f2,
    defs.p2,
    { ...base, defenderInput: input2, guardPressure: s.guardPressure, axis },
    events,
  );
  resolveAttack(
    f2,
    2,
    defs.p2,
    f1,
    defs.p1,
    { ...base, defenderInput: input1, guardPressure: s.guardPressure, axis },
    events,
  );

  if (arena.depth) {
    strikeObjects(f1, 1, defs.p1, f2, arena.depth, blows);
    strikeObjects(f2, 2, defs.p2, f1, arena.depth, blows);
  }

  // Al que le pegaron se le corta el golpe: si no, lo terminaba al salir del aturdimiento. Va
  // después de resolver los dos para que un choque siga siendo parejo.
  for (const f of [f1, f2])
    if (f.state === 'hit' || f.state === 'knockdown' || f.state === 'ko') interruptAttack(f);

  advanceProps(props, hazards, seq, f1, f2, defs, input1, input2, arena, events, base, blows);
  slipOnHazards(f1, 1, hazards, events, base);
  slipOnHazards(f2, 2, hazards, events, base);
  dropPropsOnHit(f1, props);
  dropPropsOnHit(f2, props);

  chargeMeters(events, f1, f2);

  separate(f1, f2, arena);
  stopRunOnContact(f1, f2);
  stopRunOnContact(f2, f1);
  if (arena.depth) {
    arena = wearObjects(arena, blows, events, base);
    objectsCalm = blows.length > 0 ? 0 : objectsCalm + 1;
    if (s.practice && objectsCalm >= PRACTICE_REBUILD_TICKS)
      arena = rebuild(arena, s.internals.intact!, f1, f2);
    axis = nextAxis(axis, f1, f2);
  }
  turnToRival(f1, f2, axis);
  turnToRival(f2, f1, axis);
  if (arena.depth) {
    f1.cornered = isCornered(arena.depth, f1, f2);
    f2.cornered = isCornered(arena.depth, f2, f1);
  }

  return finishTick(
    {
      ...s,
      cinematic,
      ...depthPart(arena, axis),
      internals: {
        ...s.internals,
        arena,
        axis,
        defs,
        props,
        hazards,
        spawnSeq: seq.next,
        objectsCalm,
        ...(teams ? { teams } : {}),
      },
    },
    f1,
    f2,
    events,
    s.roundTicks + 1,
    s.tick + 1,
    input1,
    input2,
  );
};

/**
 * Cayó uno y le queda un compañero: la pelea se frena unos ticks con él en el piso y después entra el
 * que sigue. Si cayeron los dos a la vez, entran dos.
 */
const stepTagPause = (s: InternalState): MatchState => {
  const roundOverTicks = Math.max(0, s.internals.roundOverTicks - 1);
  if (roundOverTicks > 0)
    return withInternals(
      { ...s, tick: s.tick + 1, events: emptyEvents },
      { ...s.internals, roundOverTicks },
    );
  const { arena, startDistance } = s.internals;
  let { axis } = s.internals;
  const out = [s.internals.f1, s.internals.f2] as const;
  const fighters: [Fighter, Fighter] = [cloneFighter(out[0]), cloneFighter(out[1])];
  const teams: [Team, Team] = [s.internals.teams![0], s.internals.teams![1]];
  const events: EngineEvent[] = [];
  const both = out[0].state === 'ko' && out[1].state === 'ko';
  for (const side of [0, 1] as const) {
    if (out[side].state !== 'ko') continue;
    const member = nextMember(teams[side]);
    // Justo se fue el que quedaba: lo resuelve el cierre del próximo tick.
    if (member === null) continue;
    const rival = out[side === 0 ? 1 : 0];
    const start = ((side === 0 ? -1 : 1) * startDistance) / 2;
    const at = both
      ? { x: start }
      : arena.depth
        ? entryOnFloor(out[side], rival, arena)
        : { x: entryAfterKo(out[side], rival, arena) };
    const rivalX = both ? 0 : rival.x;
    const swap = swapIn(teams[side], out[side], member, at, at.x <= rivalX ? 1 : -1, arena);
    if (both) axis = FRONT_LINE;
    else if (arena.depth) faceTo(swap.fighter, rival, axis);
    teams[side] = swap.team;
    fighters[side] = swap.fighter;
    events.push({
      tick: s.tick,
      round: s.round,
      index: events.length,
      player: side === 0 ? 1 : 2,
      type: 'tag',
      quality: 'ko',
      member,
    });
  }
  const [f1, f2] = fighters;
  const defs = {
    p1: teams[0].members[teams[0].active]!.def,
    p2: teams[1].members[teams[1].active]!.def,
  };
  return withInternals(
    {
      ...s,
      tick: s.tick + 1,
      phase: 'fighting',
      p1: fighterSnapshot(f1, defs.p1),
      p2: fighterSnapshot(f2, defs.p2),
      events,
      ...teamsPart(teams, f1, f2),
      ...depthPart(arena, axis),
    },
    {
      ...s.internals,
      axis,
      f1,
      f2,
      defs,
      teams,
      roundOverTicks: 0,
      prevInputs: { p1: HELD_BUTTONS, p2: HELD_BUTTONS },
    },
  );
};

/**
 * Saca a uno de la pelea (se desconectó). Si estaba esperando, ya no entra; si estaba peleando, cae al
 * cerrar el próximo tick y sigue un compañero. Pura, como `step`.
 */
export const retireMember = (state: MatchState, player: 1 | 2, member: number): MatchState => {
  const s = internal(state);
  const { teams, f1, f2 } = s.internals;
  if (!teams) throw new TypeError('retireMember() es solo para peleas por equipos');
  const retire = (team: Team, side: 1 | 2): Team =>
    side !== player
      ? team
      : {
          ...team,
          members: team.members.map((m, i) => (i === member ? { ...m, retired: true } : m)),
        };
  const next: Teams = [retire(teams[0], 1), retire(teams[1], 2)];
  return withInternals({ ...s, ...teamsPart(next, f1, f2) }, { ...s.internals, teams: next });
};

/** El que se fue estando adentro cae acá, con su `ko` como cualquiera. */
const dropRetired = (
  teams: Teams,
  f1: Fighter,
  f2: Fighter,
  events: EngineEvent[],
  base: TickBase,
): void => {
  for (const [side, f] of [f1, f2].entries()) {
    const team = teams[side]!;
    if (!team.members[team.active]!.retired || f.state === 'ko') continue;
    interruptAttack(f);
    f.xrayTick = null;
    f.health = 0;
    f.state = 'ko';
    f.stateTicks = 0;
    events.push({
      ...base,
      index: events.length,
      player: side === 0 ? 1 : 2,
      target: side === 0 ? 2 : 1,
      type: 'ko',
      quality: 'retired',
      damage: 0,
      health: 0,
    });
  }
};

/** Cómo termina el round por equipos: `null` si sigue, `tag` si cayó uno pero hay quien lo reemplace. */
const teamOutcome = (
  teams: Teams,
  f1: Fighter,
  f2: Fighter,
  timeUp: boolean,
): { outcome: RoundOutcome; winner: 1 | 2 | 0 } | 'tag' | null => {
  const lost1 = f1.state === 'ko' && nextMember(teams[0]) === null;
  const lost2 = f2.state === 'ko' && nextMember(teams[1]) === null;
  if (lost1 || lost2)
    return lost1 && lost2
      ? { outcome: 'draw', winner: 0 }
      : { outcome: 'ko', winner: lost1 ? 2 : 1 };
  if (timeUp) {
    // Gana el que conserva más de lo suyo: si no, el equipo más grande arrancaría ganando.
    const [a, b] = [teamHealth(teams[0], f1), teamHealth(teams[1], f2)];
    const [left, right] = [a.now * b.max, b.now * a.max];
    return left === right
      ? { outcome: 'draw', winner: 0 }
      : { outcome: 'time', winner: left > right ? 1 : 2 };
  }
  return f1.state === 'ko' || f2.state === 'ko' ? 'tag' : null;
};

/** Cierre del tick: fin de round/match, snapshots y estado nuevo (S11). */
const finishTick = (
  s: InternalState,
  f1: Fighter,
  f2: Fighter,
  eventsIn: EngineEvent[],
  roundTicks: number,
  nextTick: number,
  input1: InputFrame,
  input2: InputFrame,
): MatchState => {
  const { arena, defs, teams } = s.internals;
  let events = eventsIn;
  if (s.practice) {
    practiceRules(f1, s.internals.f1.health);
    practiceRules(f2, s.internals.f2.health);
    events = events.filter((e) => e.type !== 'ko');
  }
  let phase: MatchState['phase'] = 'fighting';
  let winner: 1 | 2 | 0 | null = s.winner;
  let method: MatchResult | null = s.method;
  let roundWins: [number, number] = s.roundWins;
  let roundOverTicks = 0;

  if (teams) dropRetired(teams, f1, f2, events, { tick: s.tick, round: s.round });
  const byTeams = teams && teamOutcome(teams, f1, f2, roundTicks >= s.roundTicksLimit);
  if (byTeams === 'tag') {
    phase = 'tag';
    roundOverTicks = TAG_KO_TICKS;
  }
  const outcome = teams
    ? byTeams && byTeams !== 'tag'
      ? byTeams.outcome
      : null
    : roundOutcome(f1, f2, roundTicks, s.roundTicksLimit);
  if (outcome !== null) {
    winner =
      byTeams && byTeams !== 'tag'
        ? byTeams.winner
        : f1.state === 'ko'
          ? 2
          : f2.state === 'ko'
            ? 1
            : f1.health > f2.health
              ? 1
              : f1.health < f2.health
                ? 2
                : 0;
    phase = 'round_over';
    roundOverTicks = ROUND_TRANSITION_TICKS;
    roundWins = [s.roundWins[0], s.roundWins[1]];
    if (winner === 1) roundWins[0] += 1;
    else if (winner === 2) roundWins[1] += 1;
    events.push({
      index: events.length,
      player: winner === 0 ? 1 : winner,
      target: winner === 0 ? undefined : winner === 1 ? 2 : 1,
      tick: s.tick,
      round: s.round,
      type: 'round_end',
      winner,
      reason: outcome,
      rounds: roundWins,
    });
    // A un solo round, un empate también termina la pelea; y si se fue un equipo entero, no hay otro.
    const last = s.roundsToWin === 1 || teams?.some((t) => t.members.every((m) => m.retired));
    if (last || roundWins[0] >= s.roundsToWin || roundWins[1] >= s.roundsToWin) {
      phase = 'match_over';
      method = winner === 0 ? 'draw' : outcome === 'ko' ? 'ko' : 'time';
      events.push({
        index: events.length,
        player: winner === 0 ? 1 : winner,
        target: winner === 0 ? undefined : winner,
        tick: s.tick,
        round: s.round,
        type: 'match_end',
        winner,
        method,
        rounds: roundWins,
      });
    }
  }

  return withInternals(
    {
      ...s,
      tick: nextTick,
      roundTicks,
      roundWins,
      phase,
      winner,
      method,
      p1: fighterSnapshot(f1, defs.p1),
      p2: fighterSnapshot(f2, defs.p2),
      inputs: { p1: input1, p2: input2 },
      events: events.map((e, i) => ({ ...e, index: i })),
      props: propSnapshots(s.internals.props, arena),
      hazards: hazardSnapshots(s.internals.hazards, arena),
      ...teamsPart(teams, f1, f2),
    },
    {
      ...s.internals,
      f1,
      f2,
      defs,
      prevInputs: { p1: input1, p2: input2 },
      arena,
      roundOverTicks,
    },
  );
};

/** KO o timer agotado; null si el round sigue vivo (S11). */
const roundOutcome = (
  f1: Fighter,
  f2: Fighter,
  roundTicks: number,
  limit: number,
): RoundOutcome | null => {
  if (f1.state === 'ko' || f2.state === 'ko') return 'ko';
  if (roundTicks >= limit) return f1.health === f2.health ? 'draw' : 'time';
  return null;
};

/** Reset de posiciones, vida y timer para el round siguiente (S11). */
const nextRound = (s: InternalState, arena: ArenaBounds): MatchState => {
  const { startDistance } = s.internals;
  let { defs, f1, f2, teams } = s.internals;
  const x = startDistance / 2;
  // La barra de X-ray se conserva entre rounds (S10).
  if (teams) {
    const one = restartTeam(teams[0], f1, -x, 1, arena);
    const two = restartTeam(teams[1], f2, x, -1, arena);
    teams = [one.team, two.team];
    [f1, f2] = [one.fighter, two.fighter];
    defs = {
      p1: teams[0].members[teams[0].active]!.def,
      p2: teams[1].members[teams[1].active]!.def,
    };
  } else {
    f1 = createFighter(defs.p1, -x, 1, arena, f1.meter);
    f2 = createFighter(defs.p2, x, -1, arena, f2.meter);
  }
  // Los objetos vuelven a su lugar en cada round.
  const props = spawnProps(s.internals.propSpawns);
  return withInternals(
    {
      ...s,
      cinematic: null,
      round: s.round + 1,
      roundTicks: 0,
      phase: 'fighting',
      winner: null,
      method: null,
      p1: fighterSnapshot(f1, defs.p1),
      p2: fighterSnapshot(f2, defs.p2),
      inputs: { p1: NEUTRAL_INPUT, p2: NEUTRAL_INPUT },
      events: emptyEvents,
      props: propSnapshots(props, arena),
      hazards: [],
      ...teamsPart(teams, f1, f2),
      ...depthPart(arena, FRONT_LINE),
    },
    {
      ...s.internals,
      axis: FRONT_LINE,
      f1,
      f2,
      defs,
      ...(teams ? { teams } : {}),
      prevInputs: { p1: NEUTRAL_INPUT, p2: NEUTRAL_INPUT },
      arena,
      roundOverTicks: 0,
      startDistance,
      props,
      // Las manchas y las botellas en vuelo no pasan al round siguiente.
      hazards: [],
    },
  );
};

/* ---------- Objetos tirables (issue #8, S4/S6) ---------- */

/**
 * Qué hace H este tick: con un objeto en la mano lo tira; con un objeto en el piso a
 * `PROP_PICKUP_RANGE`, lo levanta; si no, nada. Al rival no se lo agarra: la llave se sacó
 * porque era molesta de jugar.
 */
const grabAction = (f: Fighter, props: readonly Prop[]): GrabAction => {
  if (f.heldProp !== null) return 'throw_prop';
  return nearestGroundProp(f, props) ? 'pickup' : 'none';
};

/** De los pies del luchador a algo que está en el piso. */
const howFar = (f: Fighter, p: { readonly x: number; readonly z: number }): number =>
  f.line === null ? Math.abs(p.x - f.x) : length(p.x - f.x, p.z - f.z);

const nearestGroundProp = (f: Fighter, props: readonly Prop[]): Prop | null => {
  let best: Prop | null = null;
  for (const p of props) {
    const d = howFar(f, p);
    if (p.state === 'ground' && d < PROP_PICKUP_RANGE && (!best || d < howFar(f, best))) best = p;
  }
  return best;
};

type TickBase = { readonly tick: number; readonly round: number };

const handlePropRequest = (
  f: Fighter,
  player: 1 | 2,
  props: Prop[],
  events: EngineEvent[],
  base: TickBase,
): void => {
  if (f.propRequest === 'pickup') {
    const p = nearestGroundProp(f, props);
    if (!p) return;
    p.state = 'held';
    p.holder = player;
    p.x = f.x;
    p.y = PROP_HAND_HEIGHT;
    p.z = f.z;
    f.heldProp = p.id;
    events.push({ ...base, index: events.length, player, type: 'prop_pickup', prop: p.id });
  } else if (f.propRequest === 'throw_prop') {
    const p = props.find((q) => q.id === f.heldProp);
    f.heldProp = null;
    if (!p) return;
    launchProp(p, f, player, events, base);
  }
};

/**
 * Tira un objeto desde la mano de `f` hacia donde mira (`prop_throw`). Lo usan los objetos del
 * escenario (H) y los proyectiles de los especiales (la botella, la llave, el casco).
 */
const launchProp = (
  p: Prop,
  f: Fighter,
  player: 1 | 2,
  events: EngineEvent[],
  base: TickBase,
): void => {
  p.state = 'flying';
  p.holder = player;
  p.x = f.x + f.facing * f.pushBox.halfWidth;
  p.y = PROP_HAND_HEIGHT;
  p.vx = f.facing * (p.speed ?? PROP_THROW_SPEED);
  p.vy = p.lift ?? PROP_THROW_LIFT;
  if (f.line) {
    // Sale sobre la línea del que tira, así que también se esquiva de costado.
    const [out, speed] = [f.facing * f.pushBox.halfWidth, p.vx];
    p.x = f.x + out * f.line.x;
    p.z = f.z + out * f.line.z;
    p.vx = speed * f.line.x;
    p.vz = speed * f.line.z;
  }
  events.push({ ...base, index: events.length, player, type: 'prop_throw', prop: p.id });
};

const dropProp = (p: Prop, x: number, z: number): void => {
  p.state = 'ground';
  p.holder = null;
  p.x = x;
  p.y = 0;
  p.z = z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
};

/** Al que le pegan (o lo agarran, o lo tiran) se le cae el objeto. */
const dropPropsOnHit = (f: Fighter, props: Prop[]): void => {
  if (f.state !== 'hit' && f.state !== 'knockdown' && f.state !== 'ko' && !f.grabbed) return;
  dropHeldProp(f, props);
};

/** Suelta lo que tiene en la mano, donde está parado. */
const dropHeldProp = (f: Fighter, props: Prop[]): void => {
  if (f.heldProp === null) return;
  const p = props.find((q) => q.id === f.heldProp);
  f.heldProp = null;
  if (p) dropProp(p, f.x, f.z);
};

/** Mueve los objetos: en la mano siguen al luchador, en vuelo caen en arco y pueden pegar. */
const advanceProps = (
  props: Prop[],
  hazards: Hazard[],
  seq: { next: number },
  f1: Fighter,
  f2: Fighter,
  defs: Internals['defs'],
  input1: InputFrame,
  input2: InputFrame,
  arena: ArenaBounds,
  events: EngineEvent[],
  base: TickBase,
  blows: ObjectBlow[],
): void => {
  for (const p of props) {
    if (p.state === 'held') {
      const holder = p.holder === 1 ? f1 : f2;
      p.x = holder.x;
      p.y = PROP_HAND_HEIGHT;
      p.z = holder.z;
      continue;
    }
    if (p.state !== 'flying') continue;
    const from = { x: p.x, z: p.z };
    p.vy -= PROP_GRAVITY;
    p.x += p.vx;
    p.y += p.vy;
    p.z += p.vz;
    const thrower = p.holder ?? 1;
    const target = thrower === 1 ? f2 : f1;
    const targetDef = thrower === 1 ? defs.p2 : defs.p1;
    // En la 3D, a qué distancia pasa: la caja del rival se toma puesta en 0.
    const px = target.line ? howFar(target, p) : p.x;
    const hurt = hurtboxesWorld(target, targetDef, target.line ? 0 : target.x);
    const touches = hurt.some(
      (r) =>
        px + PROP_RADIUS > r.minX &&
        px - PROP_RADIUS < r.maxX &&
        p.y + PROP_RADIUS > r.minY &&
        p.y - PROP_RADIUS < r.maxY,
    );
    if (touches && canBeHit(target)) {
      const input = thrower === 1 ? input2 : input1;
      applyPropHit(
        thrower,
        target,
        p.id,
        target.line ? p.vx * target.line.x + p.vz * target.line.z : p.vx,
        { ...base, defenderInput: input },
        events,
        p.damage,
      );
      p.state = 'gone';
      p.holder = null;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      continue;
    }
    const wall = arena.halfWidth;
    if (arena.depth) {
      // Pasa por arriba de lo que sea más bajo; contra lo demás se cae ahí mismo.
      const low = {
        ...arena.depth,
        obstacles: arena.depth.obstacles.filter((o) => o.height > p.y),
      };
      if (p.y > 0 && isFree(low, p, PROP_RADIUS)) continue;
      const against = touching(arena.depth, p, PROP_RADIUS, Math.max(0, p.y));
      if (against) blows.push({ id: against.id, power: WEAR_LIGHT, player: thrower });
      const spot = { x: p.x, z: p.z };
      // Queda donde alguien pueda ir a buscarlo, no adentro de un mueble.
      settle(arena.depth, spot, from, BODY_RADIUS);
      p.x = spot.x;
      p.z = spot.z;
    } else if (p.y > 0 && Math.abs(p.x) < wall) continue;
    const x = arena.depth ? p.x : clamp(p.x, -wall, wall);
    if (!p.hazard) {
      dropProp(p, x, p.z);
      continue;
    }
    // La botella que no le pegó a nadie se rompe y deja una mancha (S6, D3).
    const h: Hazard = {
      id: `${p.hazard}-${seq.next++}`,
      kind: p.hazard,
      x: arena.depth ? x : clamp(x, -wall + HAZARD_HALF_WIDTH, wall - HAZARD_HALF_WIDTH),
      z: p.z,
      halfWidth: HAZARD_HALF_WIDTH,
      ticksLeft: HAZARD_TICKS,
      immune: [false, false],
    };
    hazards.push(h);
    events.push({
      ...base,
      index: events.length,
      player: thrower,
      type: 'hazard_spawn',
      prop: h.id,
    });
    p.state = 'gone';
    p.holder = null;
    p.x = x;
    p.y = 0;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
  }
};

/** Estados en los que pisar una mancha hace caer (en el piso y en pie). */
const SLIPPABLE = new Set(['idle', 'walk', 'crouch', 'block', 'attack']);

/**
 * Mancha de cerveza (S6, D2): un luchador en el piso y en pie cuyos pies (`FOOT_HALF_WIDTH`) tocan
 * una mancha se resbala (`slip`): cae (`knockdown`, sin daño) y queda golpeable con golpes bajos
 * (`slipped`, ver `isOtg`). Cualquiera se resbala, también el que la tiró. Para que no haya loop,
 * queda inmune a esa mancha hasta que salga de ella estando de pie.
 */
const slipOnHazards = (
  f: Fighter,
  player: 1 | 2,
  hazards: Hazard[],
  events: EngineEvent[],
  base: TickBase,
): void => {
  const i = player - 1;
  for (const h of hazards) {
    const touching = howFar(f, h) < h.halfWidth + FOOT_HALF_WIDTH;
    const standing = f.state !== 'knockdown' && f.state !== 'getup' && f.state !== 'ko';
    if (h.immune[i]) {
      if (!touching && standing) h.immune[i] = false;
      continue;
    }
    const canSlip =
      touching &&
      f.y === 0 &&
      SLIPPABLE.has(f.state) &&
      !f.grabbed &&
      f.holding === null &&
      f.xrayTick === null;
    if (!canSlip) continue;
    h.immune[i] = true;
    interruptAttack(f);
    f.state = 'knockdown';
    f.stateTicks = 0;
    f.hitstun = 0;
    f.blockstun = 0;
    f.vx = 0;
    f.vy = 0;
    f.comboCount = 0;
    f.getupChoice = null;
    f.slipped = true;
    events.push({ ...base, index: events.length, player, target: player, type: 'slip' });
    return;
  }
};

/* ---------- Choques (pelea 3D) ---------- */

/**
 * Un golpe fuerte lo mandó contra un objeto o contra el borde: le duele un poco más y queda aturdido
 * otro rato, lo que deja seguirle pegando. El choque nunca deja K.O.: eso lo hace un golpe.
 */
const collectCrash = (
  f: Fighter,
  player: 1 | 2,
  events: EngineEvent[],
  base: TickBase,
  blows: ObjectBlow[],
): void => {
  if (f.ramSignal !== null) blows.push({ id: f.ramSignal, power: WEAR_LIGHT, player });
  f.ramSignal = null;
  const against = f.crashSignal;
  if (against === null) return;
  f.crashSignal = null;
  // El que vuela por un golpe que tira se lleva puesto lo que sea; a los tumbos, lo sacude.
  if (against.id !== null)
    blows.push({
      id: against.id,
      power: f.state === 'knockdown' ? Infinity : WEAR_HEAVY,
      player: player === 1 ? 2 : 1,
      thrown: { f, vx: against.vx },
    });
  const damage = Math.min(CRASH_DAMAGE, Math.max(0, f.health - 1));
  f.health -= damage;
  if (f.state === 'hit') f.hitstun += CRASH_HITSTUN;
  events.push({
    ...base,
    index: events.length,
    player: player === 1 ? 2 : 1,
    target: player,
    type: 'crash',
    damage,
    rawDamage: CRASH_DAMAGE,
    health: f.health,
    quality: against.name,
  });
};

/* ---------- Práctica ---------- */

/**
 * Práctica: nadie queda KO (la vida no baja de 1 y el KO pasa a caída) y la vida se llena sola
 * después de `PRACTICE_REFILL_TICKS` ticks sin recibir daño.
 */
const practiceRules = (f: Fighter, healthBefore: number): void => {
  if (f.state === 'ko') {
    f.state = 'knockdown';
    f.stateTicks = 0;
  }
  if (f.health < 1) f.health = 1;
  if (f.health < healthBefore) f.calmTicks = 0;
  else f.calmTicks += 1;
  if (f.calmTicks >= PRACTICE_REFILL_TICKS) f.health = f.maxHealth;
};

/* ---------- Pelea 3D: objetos que se rompen ---------- */

/** Un golpe que recibió un objeto en este tick. */
interface ObjectBlow {
  readonly id: string;
  /** Contra `toughness`; `Infinity` lo rompe de una. */
  readonly power: number;
  /** Quién lo causó. */
  readonly player: 1 | 2;
  /** Si fue un cuerpo, para que siga de largo cuando lo rompe. */
  readonly thrown?: { readonly f: Fighter; readonly vx: number };
}

/** Los golpes al aire también pegan contra lo que haya adelante, una vez por ataque y objeto. */
const strikeObjects = (
  f: Fighter,
  player: 1 | 2,
  def: FighterDefinition,
  rival: Fighter,
  arena: DepthArena,
  blows: ObjectBlow[],
): void => {
  const attack = currentAttack(f, def);
  const phase = attack && attackPhase(attack.frames, f.attackTick);
  if (!attack || phase === 'startup') {
    if (f.struck.length > 0) f.struck = [];
    return;
  }
  if (phase !== 'active' || f.attackSlot === 'grab') return;
  const boxes = activeHitboxesWorld(f, def, 0);
  if (boxes.length === 0) return;
  let reach = Math.max(...boxes.map((b) => (f.facing === 1 ? b.maxX : -b.minX)));
  const width = SIDE_REACH[f.attackSlot ?? 'kick_light'];
  // El rival tapa lo que tenga atrás: a eso se lo rompe tirándolo a él.
  const ahead = along(f, rival) * f.facing;
  if (ahead > 0 && Math.abs(aside(f, rival)) <= width) reach = Math.min(reach, ahead - BODY_RADIUS);
  if (reach <= BODY_RADIUS) return;
  const power =
    f.attackSlot === 'special'
      ? Infinity
      : f.attackSlot === 'punch_heavy' || f.attackSlot === 'kick_heavy'
        ? WEAR_HEAVY
        : WEAR_LIGHT;
  for (const o of arena.obstacles) {
    if (o.toughness === undefined || f.y >= o.height || f.struck.includes(o.id)) continue;
    if (!sweeps(o, f, BODY_RADIUS, reach, Math.min(width, BODY_RADIUS) + OBJECT_REACH)) continue;
    f.struck = [...f.struck, o.id];
    blows.push({ id: o.id, power, player });
  }
};

/** Gasta los objetos golpeados. El que no da más sale del piso: desde el tick que viene no frena. */
const wearObjects = (
  arena: ArenaBounds,
  blows: readonly ObjectBlow[],
  events: EngineEvent[],
  base: TickBase,
): ArenaBounds => {
  let depth = arena.depth!;
  for (const { id, power, player, thrown } of blows) {
    const o = depth.obstacles.find((q) => q.id === id);
    if (o?.toughness === undefined) continue;
    const wear = Math.min(o.toughness, (o.wear ?? 0) + power);
    const broken = wear >= o.toughness;
    events.push({
      ...base,
      index: events.length,
      player,
      type: broken ? 'object_break' : 'object_hit',
      prop: id,
      ...(o.name === undefined ? {} : { quality: o.name }),
    });
    depth = {
      ...depth,
      obstacles: broken
        ? depth.obstacles.filter((q) => q !== o)
        : depth.obstacles.map((q) => (q === o ? { ...o, wear } : q)),
    };
    if (broken && thrown) thrown.f.vx = thrown.vx * BREAK_THROUGH;
  }
  return depth === arena.depth ? arena : { ...arena, depth };
};

/** Práctica: vuelve todo a su lugar, si no hay nadie parado ahí. */
const rebuild = (arena: ArenaBounds, intact: DepthArena, f1: Fighter, f2: Fighter): ArenaBounds =>
  arena.depth !== intact && isFree(intact, f1) && isFree(intact, f2)
    ? { ...arena, depth: intact }
    : arena;

/** El que corre se frena al chocar al rival: no lo lleva puesto hasta la pared. */
const stopRunOnContact = (f: Fighter, rival: Fighter): void => {
  if (f.dash?.kind !== 'run' || f.y > 0 || rival.y > 0) return;
  const gap = distance(f, rival) - f.pushBox.halfWidth - rival.pushBox.halfWidth;
  if (gap < 0.01 && along(f, rival) * f.dash.dir > 0) f.dash = null;
};

/** Los luchadores no se atraviesan: se separa la caja de empuje y se ajusta al escenario (S11). */
export const separate = (a: Fighter, b: Fighter, arena: ArenaBounds): void => {
  // En el aire no hay choque (S3): el que salta pasa por encima del rival. Al caer, si quedaron
  // superpuestos, se separan hacia el lado en que ya está cada uno (empujando al otro en la pared).
  if (a.y > 0 || b.y > 0) return;
  const minGap = a.pushBox.halfWidth + b.pushBox.halfWidth;
  if (arena.depth) return separateOnFloor(a, b, minGap, arena.depth);
  const limitA = arena.halfWidth - a.pushBox.halfWidth;
  const limitB = arena.halfWidth - b.pushBox.halfWidth;
  let delta = b.x - a.x;
  if (Math.abs(delta) >= minGap) return;
  const sign = delta === 0 ? (a.x <= b.x ? 1 : -1) : delta > 0 ? 1 : -1;
  const clampBoth = (): void => {
    a.x = clamp(a.x, -limitA, limitA);
    b.x = clamp(b.x, -limitB, limitB);
  };
  a.x -= (sign * (minGap - Math.abs(delta))) / 2;
  b.x += (sign * (minGap - Math.abs(delta))) / 2;
  clampBoth();
  // Si la pared bloqueó a uno, el resto de la superposición la carga el otro.
  delta = b.x - a.x;
  if (Math.abs(delta) < minGap) {
    const rest = minGap - Math.abs(delta);
    const stuck = (f: Fighter, limit: number): boolean =>
      f.x <= -limit + 1e-9 || f.x >= limit - 1e-9;
    const aStuck = stuck(a, limitA);
    const bStuck = stuck(b, limitB);
    if (aStuck && !bStuck) b.x = clamp(b.x + sign * rest, -limitB, limitB);
    else if (bStuck && !aStuck) a.x = clamp(a.x - sign * rest, -limitA, limitA);
    else {
      a.x = clamp(a.x - sign * rest * 0.5, -limitA, limitA);
      b.x = clamp(b.x + sign * rest * 0.5, -limitB, limitB);
    }
  }
};

/* ---------- Helpers de lectura (UI, tests, replay) ---------- */

/** True si el match terminó. */
export const isOver = (state: MatchState): boolean => state.phase === 'match_over';

/** Ganador del round (0 = empate, null si sigue). */
export const roundWinner = (state: MatchState): 1 | 2 | 0 | null => state.winner;

export { defaultArena };
