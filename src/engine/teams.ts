/**
 * Equipos con relevo: quién está peleando, quiénes esperan y cómo se cambian. En cada lado pelea uno
 * solo (el `p1` o el `p2` de siempre); los demás guardan su vida y su barra hasta que les toca.
 * Lo usa `match.ts`, que decide cuándo; acá está el cómo.
 */
import {
  HOP_TICKS,
  TAG_BUFFER_TICKS,
  TAG_COOLDOWN_TICKS,
  TAG_ENTRY_HEIGHT,
  TAG_KO_DISTANCE,
  TAG_SAFE_TICKS,
  clamp,
} from './constants';
import { FRONT_LINE, distance, isFree, settle } from './depth';
import { createFighter, depthPlace, type ArenaBounds, type Fighter } from './fighter';
import { NEUTRAL_INPUT } from './types';
import type { FighterDefinition, FloorVector, InputFrame, TeamSnapshot } from './types';

export interface TeamMember {
  readonly def: FighterDefinition;
  /** Cómo quedó la última vez que peleó. El del que está peleando se actualiza recién cuando sale. */
  readonly fighter: Fighter;
  readonly retired: boolean;
}

export interface Team {
  readonly members: readonly TeamMember[];
  readonly active: number;
  readonly cooldown: number;
  /** Ticks que le quedan a un relevo pedido que todavía no pudo salir. */
  readonly request: number;
  readonly leaving: TeamSnapshot['leaving'];
}

export type Teams = readonly [Team, Team];

/** Ticks que se recuerda al que salió: alcanza para dibujar cómo se va. */
const LEAVING_TICKS = 45;

/**
 * Lo que el motor supone que venía apretando el que entra: los botones, sí, para que uno que ya tenía
 * apretado mientras esperaba no salga como un golpe.
 */
export const HELD_BUTTONS: InputFrame = Object.freeze({
  ...NEUTRAL_INPUT,
  punchLight: true,
  punchHeavy: true,
  kickLight: true,
  kickHeavy: true,
  grab: true,
  tag: true,
});

export const createTeam = (
  defs: readonly FighterDefinition[],
  first: Fighter,
  arena: ArenaBounds,
  meter: number,
): Team => ({
  members: defs.map((def, i) => ({
    def,
    fighter: i === 0 ? first : createFighter(def, first.x, first.facing, arena, meter),
    retired: false,
  })),
  active: 0,
  cooldown: 0,
  request: 0,
  leaving: null,
});

/** El próximo que puede entrar, en orden y dando la vuelta; `null` si no queda nadie. */
export const nextMember = (team: Team): number | null => {
  const n = team.members.length;
  for (let i = 1; i < n; i++) {
    const at = (team.active + i) % n;
    const m = team.members[at]!;
    if (!m.retired && m.fighter.health > 0) return at;
  }
  return null;
};

/**
 * El equipo para un round nuevo: todos con la vida llena y la barra que tenían, y arranca el primero que
 * siga en la pelea. El que se fue ya no cuenta: tampoco para comparar vidas si se acaba el tiempo.
 */
export const restartTeam = (
  team: Team,
  out: Fighter,
  x: number,
  facing: -1 | 1,
  arena: ArenaBounds,
): { team: Team; fighter: Fighter } => {
  const members = team.members.map((m, i) => {
    const { meter } = i === team.active ? out : m.fighter;
    const fighter = createFighter(m.def, x, facing, arena, meter);
    if (m.retired) fighter.health = fighter.maxHealth = 0;
    return { ...m, fighter };
  });
  // Si se fueron todos queda el primero, y la pelea termina en el próximo tick.
  const active = Math.max(
    0,
    members.findIndex((m) => !m.retired),
  );
  return {
    team: { members, active, cooldown: 0, request: 0, leaving: null },
    fighter: members[active]!.fighter,
  };
};

const TAG_STATES = ['idle', 'walk', 'crouch', 'block'];

/** Solo se sale parado en el piso y libre: un relevo no salva de un golpe que ya entró. */
const canLeave = (f: Fighter): boolean =>
  TAG_STATES.includes(f.state) &&
  f.y === 0 &&
  f.hitstun === 0 &&
  f.blockstun === 0 &&
  f.attackSlot === null &&
  f.xrayTick === null &&
  f.xrayPending === null &&
  f.holding === null &&
  !f.grabbed;

/** Un tick del equipo: corre los relojes y anota si pidieron el relevo. */
export const advanceTeam = (team: Team, input: InputFrame, prev: InputFrame): Team => {
  const { leaving } = team;
  const pressed = !!input.tag && !prev.tag;
  return {
    ...team,
    cooldown: Math.max(0, team.cooldown - 1),
    request: pressed ? TAG_BUFFER_TICKS : Math.max(0, team.request - 1),
    leaving:
      leaving && leaving.ticks < LEAVING_TICKS ? { ...leaving, ticks: leaving.ticks + 1 } : null,
  };
};

/** A quién le toca entrar por un relevo pedido este tick, o `null`. */
export const wantsTag = (team: Team, f: Fighter): number | null =>
  team.request > 0 && team.cooldown === 0 && canLeave(f) ? nextMember(team) : null;

/** Dónde entra uno; `z` y `line` solo cuentan en la pelea 3D. */
export interface EntryPlace {
  readonly x: number;
  readonly z?: number;
  readonly line?: FloorVector | null;
}

/** Entra `member` cayendo desde arriba en `at`, con la vida y la barra que tenía. */
export const swapIn = (
  team: Team,
  out: Fighter,
  member: number,
  at: EntryPlace,
  facing: -1 | 1,
  arena: ArenaBounds,
): { team: Team; fighter: Fighter } => {
  const { def, fighter: saved } = team.members[member]!;
  const limit = arena.halfWidth - saved.pushBox.halfWidth;
  const x = arena.depth ? at.x : clamp(at.x, -limit, limit);
  const fighter = createFighter(def, x, facing, arena, saved.meter);
  if (arena.depth) {
    fighter.z = at.z ?? 0;
    fighter.line = at.line ?? FRONT_LINE;
    // El que sale estaba bien parado: si el lugar nuevo no sirve, entra donde estaba él.
    settle(arena.depth, fighter, out);
  }
  fighter.health = saved.health;
  fighter.y = TAG_ENTRY_HEIGHT;
  fighter.airborne = true;
  fighter.state = 'jump';
  // Cuenta como un salto corto ya resuelto: puede pegar al caer, pero se tapa de las dos formas.
  fighter.hop = true;
  fighter.jumpTicks = HOP_TICKS;
  fighter.safeTicks = TAG_SAFE_TICKS;
  return {
    fighter,
    team: {
      members: team.members.map((m, i) => (i === team.active ? { ...m, fighter: out } : m)),
      active: member,
      cooldown: TAG_COOLDOWN_TICKS,
      request: 0,
      // El que cayó no se va caminando: ya se lo vio en el piso.
      leaving:
        out.health > 0
          ? {
              member: team.active,
              ticks: 0,
              x: out.x,
              facing: out.facing,
              ...(out.line ? { depth: depthPlace(out, out.line) } : {}),
            }
          : null,
    },
  };
};

/** Dónde entra el que reemplaza a un caído: del mismo lado, lejos del rival si la pared lo deja. */
export const entryAfterKo = (fallen: Fighter, rival: Fighter, arena: ArenaBounds): number => {
  const side = fallen.x === rival.x ? -rival.facing : fallen.x > rival.x ? 1 : -1;
  const x = rival.x + side * TAG_KO_DISTANCE;
  // Contra la pared no hay lugar: entra del otro lado.
  return Math.abs(x) > arena.halfWidth - fallen.pushBox.halfWidth
    ? rival.x - side * TAG_KO_DISTANCE
    : x;
};

/** Lo mismo en la pelea 3D: del lado del caído y, si ahí no entra, del otro o a los costados del rival. */
export const entryOnFloor = (fallen: Fighter, rival: Fighter, arena: ArenaBounds): EntryPlace => {
  const line = rival.line ?? FRONT_LINE;
  const d = distance(rival, fallen);
  const away =
    d > 1e-6
      ? { x: (fallen.x - rival.x) / d, z: (fallen.z - rival.z) / d }
      : { x: -rival.facing * line.x, z: -rival.facing * line.z };
  const ways = [
    away,
    { x: -away.x, z: -away.z },
    { x: away.z, z: -away.x },
    { x: -away.z, z: away.x },
  ];
  const places = ways.map((w) => ({
    x: rival.x + w.x * TAG_KO_DISTANCE,
    z: rival.z + w.z * TAG_KO_DISTANCE,
  }));
  const place = places.find((p) => arena.depth !== undefined && isFree(arena.depth, p));
  return { ...(place ?? { x: fallen.x, z: fallen.z }), line };
};

/** Vida que le queda al equipo y la que tenía al empezar; el que se fue no suma. */
export const teamHealth = (team: Team, f: Fighter): { now: number; max: number } =>
  team.members.reduce(
    (acc, m, i) => ({
      now: acc.now + (m.retired ? 0 : i === team.active ? f.health : m.fighter.health),
      max: acc.max + m.fighter.maxHealth,
    }),
    { now: 0, max: 0 },
  );

export const teamSnapshot = (team: Team, f: Fighter): TeamSnapshot => ({
  active: team.active,
  members: team.members.map((m, i) => {
    const { health, maxHealth, meter } = i === team.active ? f : m.fighter;
    return { id: m.def.id, health, maxHealth, meter, retired: m.retired };
  }),
  cooldown: team.cooldown,
  leaving: team.leaving,
});
