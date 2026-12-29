/**
 * Lo que hay en el escenario: lo que se levanta y se tira, las manchas y los muebles que se rompen. Las
 * reglas son las de la pelea 3D (`engine/match.ts`), para cualquier cantidad de gente.
 */
import { applyPropHit } from '../../engine/combat';
import {
  BODY_RADIUS,
  BREAK_THROUGH,
  FOOT_HALF_WIDTH,
  HAZARD_HALF_WIDTH,
  HAZARD_TICKS,
  OBJECT_REACH,
  PROP_DAMAGE,
  PROP_GRAVITY,
  PROP_HAND_HEIGHT,
  PROP_PICKUP_RANGE,
  PROP_RADIUS,
  PROP_THROW_LIFT,
  PROP_THROW_SPEED,
  SIDE_REACH,
  WEAR_HEAVY,
  WEAR_LIGHT,
} from '../../engine/constants';
import { isFree, settle, sweeps, touching } from '../../engine/depth';
import {
  activeHitboxesWorld,
  attackPhase,
  canBeHit,
  currentAttack,
  hurtboxesWorld,
  interruptAttack,
} from '../../engine/fighter';
import type { Fighter } from '../../engine/fighter';
import { NEUTRAL_INPUT } from '../../engine/types';
import type { EngineEvent, PropSpawn, SpecialProjectile } from '../../engine/types';
import { sortear } from '../../carreras/motor/azar';
import {
  AGUANTE_COMUN,
  AGUANTE_DE_COSA,
  ALTO_DE_CAIDA,
  CERCA_DE_LA_GENTE,
  TICKS_ENTRE_COSAS,
  TICKS_ENTRE_REGALOS,
} from './constantes';
import { anotarDanio, avisar } from './golpes';
import { distancia, mirada, vive } from './sentidos';
import type { Cosa, Pelea } from './tipos';

export const cosaDe = (p: PropSpawn): Cosa => ({
  id: p.id,
  kind: p.id,
  x: p.x,
  y: 0,
  z: p.z ?? 0,
  vx: 0,
  vy: 0,
  vz: 0,
  state: 'ground',
  holder: null,
  owner: null,
  hazard: null,
  damage: PROP_DAMAGE,
  speed: PROP_THROW_SPEED,
  lift: PROP_THROW_LIFT,
  usos: usosDe(p.id),
});

/** Cuántos golpes aguanta, según qué es. */
const usosDe = (kind: string): number =>
  Object.entries(AGUANTE_DE_COSA).find(([k]) => kind.includes(k))?.[1] ?? AGUANTE_COMUN;

/** Un golpe que recibió un mueble en este tick. */
export interface Machucon {
  id: string;
  /** Contra su aguante; `Infinity` lo rompe de una. */
  fuerza: number;
  de: number;
  /** Quién fue a parar contra eso: si lo rompe, sigue de largo. */
  cuerpo?: { quien: number; vx: number };
}

/* ---------- Levantar y tirar ---------- */

/** Lo que tiene a mano en el piso. */
export function aMano(s: Pelea, f: Fighter): Cosa | null {
  let mejor: Cosa | null = null;
  for (const c of s.cosas) {
    if (c.state !== 'ground' || c.y > 0.5 || distancia(f, c) >= PROP_PICKUP_RANGE) continue;
    if (!mejor || distancia(f, c) < distancia(f, mejor)) mejor = c;
  }
  return mejor;
}

const aLaMano = (c: Cosa, yo: number, f: Fighter): void => {
  c.state = 'held';
  c.holder = yo;
  c.x = f.x;
  c.y = PROP_HAND_HEIGHT;
  c.z = f.z;
};

const alPiso = (c: Cosa, x: number, z: number): void => {
  Object.assign(c, { state: 'ground', holder: null, x, y: 0, z, vx: 0, vy: 0, vz: 0 });
};

const afuera = (c: Cosa): void => {
  Object.assign(c, { state: 'gone', holder: null, y: 0, vx: 0, vy: 0, vz: 0 });
};

function tirar(s: Pelea, yo: number, c: Cosa): void {
  const { f } = s.peleadores[yo]!;
  const d = mirada(f);
  c.state = 'flying';
  c.holder = yo;
  c.x = f.x + d.x * f.pushBox.halfWidth;
  c.z = f.z + d.z * f.pushBox.halfWidth;
  c.y = PROP_HAND_HEIGHT;
  c.vx = d.x * c.speed;
  c.vz = d.z * c.speed;
  c.vy = c.lift;
  avisar(s, { tipo: 'tira', de: yo, que: c.kind });
}

/** Lo que pidió con agarrar, y lo que suelta un especial de tirar algo. */
export function usarManos(s: Pelea, yo: number): void {
  const p = s.peleadores[yo]!;
  const { f } = p;
  if (f.propRequest === 'pickup') {
    const c = aMano(s, f);
    if (c) {
      aLaMano(c, yo, f);
      f.heldProp = c.id;
      avisar(s, { tipo: 'levanta', de: yo, que: c.kind });
    }
  } else if (f.propRequest === 'throw_prop') {
    const c = s.cosas.find((q) => q.id === f.heldProp);
    f.heldProp = null;
    if (c) tirar(s, yo, c);
  }
  if (f.projectileSignal === null) return;
  const proyectil =
    f.projectileSignal < 0
      ? p.def.specialProjectile
      : p.def.extraSpecials?.[f.projectileSignal]?.projectile;
  if (proyectil) sacar(s, yo, proyectil);
}

function sacar(s: Pelea, yo: number, proyectil: SpecialProjectile): void {
  // Una sola por jugador: la anterior que quedó tirada desaparece. Las que ya no están, se olvidan.
  s.cosas = s.cosas.filter(
    (c) => c.owner === null || (c.state !== 'gone' && !(c.owner === yo && c.state === 'ground')),
  );
  const c: Cosa = {
    ...cosaDe({ id: `${proyectil.kind}-${s.serie++}`, x: 0 }),
    kind: proyectil.kind,
    usos: usosDe(proyectil.kind),
    owner: yo,
    hazard: proyectil.hazard ?? null,
    damage: proyectil.damage ?? PROP_DAMAGE,
    speed: proyectil.speed ?? PROP_THROW_SPEED,
    lift: proyectil.lift ?? PROP_THROW_LIFT,
  };
  s.cosas.push(c);
  tirar(s, yo, c);
}

/** Al que le pegan, o lo agarran, se le cae lo que tenía. */
export function soltarCosas(s: Pelea): void {
  for (const { f } of s.peleadores) {
    if (f.heldProp === null) continue;
    if (f.state !== 'hit' && f.state !== 'knockdown' && f.state !== 'ko' && !f.grabbed) continue;
    const c = s.cosas.find((q) => q.id === f.heldProp);
    f.heldProp = null;
    if (c) alPiso(c, f.x, f.z);
  }
}

/* ---------- Pegar con lo que se tiene ---------- */

/** Un golpe menos de aguante. La última vez se le rompe en la mano. */
export function gastar(s: Pelea, yo: number): void {
  const { f } = s.peleadores[yo]!;
  const c = s.cosas.find((q) => q.id === f.heldProp);
  if (!c || --c.usos > 0) return;
  f.heldProp = null;
  avisar(s, { tipo: 'gastada', de: yo, que: c.kind });
  afuera(c);
}

/** Pasa de una mano a la otra; si el que la recibe ya tiene algo, cae al piso. */
export function sacarle(s: Pelea, de: number, a: number): void {
  const [f, otro] = [s.peleadores[de]!.f, s.peleadores[a]!.f];
  const c = s.cosas.find((q) => q.id === f.heldProp);
  if (!c) return;
  f.heldProp = null;
  if (otro.heldProp !== null) return alPiso(c, f.x, f.z);
  otro.heldProp = c.id;
  aLaMano(c, a, otro);
}

/** Lo que puede aparecer en cada lugar. */
const COSAS_DE_ADENTRO = ['silla', 'monitor', 'llave', 'taza'] as const;
const COSAS_DE_AFUERA = ['botella', 'termo', 'mochila', 'llave', 'pelota'] as const;

function nueva(s: Pelea, x: number, z: number): Cosa {
  const que = s.conGente ? COSAS_DE_AFUERA : COSAS_DE_ADENTRO;
  const kind = que[Math.floor(sortear(s) * que.length)]!;
  // Las que ya no están, se olvidan.
  s.cosas = s.cosas.filter((c) => c.state !== 'gone');
  const c = { ...cosaDe({ id: `${kind}-${s.serie++}`, x, z }), kind };
  s.cosas.push(c);
  return c;
}

/** Cada tanto cae algo nuevo, si no queda bastante en el piso. */
export function reponer(s: Pelea): void {
  if (s.proximoRegalo > 0) s.proximoRegalo -= 1;
  if (--s.proximaCosa > 0) return;
  s.proximaCosa = TICKS_ENTRE_COSAS;
  const tope = 2 + Math.floor(s.peleadores.filter(vive).length / 3);
  if (s.cosas.filter((c) => c.state !== 'gone' && c.owner === null).length >= tope) return;
  const { xMin, xMax, zMin, zMax } = s.arena;
  for (let intento = 0; intento < 8; intento++) {
    const x = xMin + 1 + sortear(s) * (xMax - xMin - 2);
    const z = zMin + 1 + sortear(s) * (zMax - zMin - 2);
    if (!isFree(s.arena, { x, z }, BODY_RADIUS)) continue;
    const c = nueva(s, x, z);
    c.y = ALTO_DE_CAIDA;
    avisar(s, { tipo: 'aparece', de: 0, que: c.kind, x, z });
    return;
  }
}

/** ¿Está contra la gente, mirándola, y le pueden alcanzar algo? */
export function puedePedir(s: Pelea, f: Fighter): boolean {
  if (!s.conGente || s.proximoRegalo > 0 || f.heldProp !== null) return false;
  const d = mirada(f);
  const { xMin, xMax, zMin, zMax } = s.arena;
  return (
    (d.x < -0.5 && f.x - xMin < CERCA_DE_LA_GENTE) ||
    (d.x > 0.5 && xMax - f.x < CERCA_DE_LA_GENTE) ||
    (d.z < -0.5 && f.z - zMin < CERCA_DE_LA_GENTE) ||
    (d.z > 0.5 && zMax - f.z < CERCA_DE_LA_GENTE)
  );
}

/** La gente le da algo para pegar. */
export function pedir(s: Pelea, yo: number): void {
  const { f } = s.peleadores[yo]!;
  s.proximoRegalo = TICKS_ENTRE_REGALOS;
  const c = nueva(s, f.x, f.z);
  f.heldProp = c.id;
  aLaMano(c, yo, f);
  avisar(s, { tipo: 'regalo', de: yo, que: c.kind });
}

/* ---------- En el aire ---------- */

/** ¿Lo toca a esa altura y a esa distancia? */
const toca = (s: Pelea, j: number, c: Cosa): boolean => {
  const p = s.peleadores[j]!;
  const lejos = distancia(p.f, c);
  return hurtboxesWorld(p.f, p.def, 0).some(
    (r) =>
      lejos + PROP_RADIUS > r.minX &&
      lejos - PROP_RADIUS < r.maxX &&
      c.y + PROP_RADIUS > r.minY &&
      c.y - PROP_RADIUS < r.maxY,
  );
};

export function moverCosas(s: Pelea, machucones: Machucon[]): void {
  for (const c of s.cosas) {
    if (c.state === 'held') {
      aLaMano(c, c.holder!, s.peleadores[c.holder!]!.f);
      continue;
    }
    if (c.state === 'ground' && c.y > 0) {
      // Recién cae del cielo.
      c.vy -= PROP_GRAVITY;
      c.y = Math.max(0, c.y + c.vy);
      if (c.y === 0) c.vy = 0;
    }
    if (c.state !== 'flying') continue;
    const desde = { x: c.x, z: c.z };
    c.vy -= PROP_GRAVITY;
    c.x += c.vx;
    c.y += c.vy;
    c.z += c.vz;
    const de = c.holder!;
    const j = s.peleadores.findIndex(
      (p, k) => k !== de && vive(p) && canBeHit(p.f) && toca(s, k, c),
    );
    if (j >= 0) {
      const { f } = s.peleadores[j]!;
      const eventos: EngineEvent[] = [];
      applyPropHit(
        1,
        f,
        c.id,
        c.vx * f.line!.x + c.vz * f.line!.z,
        { tick: s.tick, round: 1, defenderInput: NEUTRAL_INPUT },
        eventos,
        c.damage,
      );
      const golpe = eventos[0]!;
      anotarDanio(s, de, j, golpe.damage ?? 0);
      avisar(s, {
        tipo: 'cosazo',
        de,
        a: j,
        danio: golpe.damage ?? 0,
        calidad: golpe.quality ?? 'hit',
        que: c.kind,
      });
      // La botella se rompe; lo demás rebota y queda para el que lo quiera.
      if (c.hazard) afuera(c);
      else alPiso(c, desde.x, desde.z);
      continue;
    }
    const bajos = { ...s.arena, obstacles: s.arena.obstacles.filter((o) => o.height > c.y) };
    if (c.y > 0 && isFree(bajos, c, PROP_RADIUS)) continue;
    const contra = touching(s.arena, c, PROP_RADIUS, Math.max(0, c.y));
    if (contra) machucones.push({ id: contra.id, fuerza: WEAR_LIGHT, de });
    const lugar = { x: c.x, z: c.z };
    // Queda donde alguien la pueda ir a buscar, no adentro de un mueble.
    settle(s.arena, lugar, desde, BODY_RADIUS);
    if (!c.hazard) {
      alPiso(c, lugar.x, lugar.z);
      continue;
    }
    s.manchas.push({
      id: `${c.hazard}-${s.serie++}`,
      ...lugar,
      ticksLeft: HAZARD_TICKS,
      immune: [],
    });
    avisar(s, { tipo: 'mancha', de });
    afuera(c);
  }
}

const RESBALABLES: ReadonlySet<string> = new Set(['idle', 'walk', 'crouch', 'block', 'attack']);

/** La mancha tira a cualquiera que la pise; hasta que no salga de ahí, no lo tira de nuevo. */
export function resbalar(s: Pelea): void {
  s.manchas = s.manchas.filter((m) => --m.ticksLeft > 0);
  s.peleadores.forEach(({ f }, i) => {
    for (const m of s.manchas) {
      const pisa = distancia(f, m) < HAZARD_HALF_WIDTH + FOOT_HALF_WIDTH;
      const parado = f.state !== 'knockdown' && f.state !== 'getup' && f.state !== 'ko';
      if (m.immune.includes(i)) {
        if (!pisa && parado) m.immune = m.immune.filter((k) => k !== i);
        continue;
      }
      if (!pisa || f.y > 0 || !RESBALABLES.has(f.state) || f.holding !== null) continue;
      m.immune = [...m.immune, i];
      interruptAttack(f);
      f.state = 'knockdown';
      f.stateTicks = 0;
      f.vx = 0;
      f.vy = 0;
      f.comboCount = 0;
      f.getupChoice = null;
      f.slipped = true;
      avisar(s, { tipo: 'resbala', de: i, a: i });
      return;
    }
  });
}

/* ---------- Muebles ---------- */

/** Los golpes también le pegan a lo que haya adelante, una vez por ataque. */
export function pegarleAlMueble(s: Pelea, yo: number, machucones: Machucon[]): void {
  const { f, def } = s.peleadores[yo]!;
  const ataque = currentAttack(f, def);
  const fase = ataque && attackPhase(ataque.frames, f.attackTick);
  if (!ataque || fase === 'startup') {
    if (f.struck.length > 0) f.struck = [];
    return;
  }
  // Si le pegó a alguien, el golpe se quedó ahí.
  if (fase !== 'active' || f.attackSlot === 'grab' || f.hitLanded) return;
  const cajas = activeHitboxesWorld(f, def, 0);
  if (cajas.length === 0) return;
  const alcance = Math.max(...cajas.map((b) => (f.facing === 1 ? b.maxX : -b.minX)));
  if (alcance <= BODY_RADIUS) return;
  const ancho = Math.min(SIDE_REACH[f.attackSlot ?? 'kick_light'], BODY_RADIUS) + OBJECT_REACH;
  const fuerza =
    f.attackSlot === 'special'
      ? Infinity
      : f.attackSlot === 'punch_heavy' || f.attackSlot === 'kick_heavy'
        ? WEAR_HEAVY
        : WEAR_LIGHT;
  for (const o of s.arena.obstacles) {
    if (o.toughness === undefined || f.y >= o.height || f.struck.includes(o.id)) continue;
    if (!sweeps(o, f, BODY_RADIUS, alcance, ancho)) continue;
    f.struck = [...f.struck, o.id];
    machucones.push({ id: o.id, fuerza, de: yo });
  }
}

/** Gasta los muebles golpeados. El que no da más sale del piso. */
export function gastarMuebles(s: Pelea, machucones: readonly Machucon[]): void {
  for (const { id, fuerza, de, cuerpo } of machucones) {
    const o = s.arena.obstacles.find((q) => q.id === id);
    if (o?.toughness === undefined) continue;
    const wear = Math.min(o.toughness, (o.wear ?? 0) + fuerza);
    const roto = wear >= o.toughness;
    avisar(s, { tipo: roto ? 'rompe' : 'abolla', de, que: id, calidad: o.name ?? '' });
    s.arena = {
      ...s.arena,
      obstacles: roto
        ? s.arena.obstacles.filter((q) => q !== o)
        : s.arena.obstacles.map((q) => (q === o ? { ...o, wear } : q)),
    };
    if (!roto || !cuerpo) continue;
    const { f, vuelo } = s.peleadores[cuerpo.quien]!;
    f.vx = cuerpo.vx * BREAK_THROUGH;
    if (vuelo) vuelo.vx *= BREAK_THROUGH;
  }
}
