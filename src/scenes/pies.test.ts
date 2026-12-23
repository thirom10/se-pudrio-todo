import { describe, expect, it } from 'vitest';
import { createMatch } from '../engine/match';
import type { AttackSlot, FighterSnapshot, FighterState } from '../engine/types';
import { fichaAFighter } from '../characters/ficha';
import type { Ficha } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { cuerpoDe } from './cuerpo';
import { apoyo, esqueletoDe, puntoMasBajo } from './pies';
import { poseDe, poseEscena } from './poses';
import type { Pose, PoseEscena } from './poses';

const fichas = ['thiago', 'juan', 'esmeralda'].map((id) => obtenerPersonaje(id)!);
const base = (): FighterSnapshot =>
  createMatch({ p1: fichaAFighter(fichas[0]!), p2: fichaAFighter(fichas[1]!) }).p1;

const ESCENA: PoseEscena[] = [
  'stand',
  'sit',
  'point',
  'shout',
  'win',
  'hug',
  'wave',
  'stroll',
  'ko',
  'drink',
  'cheers',
  'agarrar',
  'agarrar_carga',
  'agarrar_pina',
  'tirar',
  'sostener',
  'tomar_barril',
  'sostener_camina',
  'aplastar',
  'pina_der',
  'pina_izq',
  'aturdido',
  'sacudido',
  'sacar',
];
const SLOTS: AttackSlot[] = [
  'punch_light',
  'punch_heavy',
  'kick_light',
  'kick_heavy',
  'crouch_punch',
  'crouch_kick',
  'grab',
  'special',
];

function posesDe(f: Ficha): [string, Pose][] {
  const s = base();
  const out: [string, Pose][] = [];
  const estados: FighterState[] = ['idle', 'walk', 'crouch', 'jump', 'hit', 'knockdown', 'ko'];
  for (const st of estados)
    for (const t of [0, 0.3, 1.1])
      out.push([`${st}@${t}`, poseDe({ ...s, state: st, x: t }, f, t)]);
  out.push(['block', poseDe({ ...s, state: 'block' }, f, 0)]);
  out.push([
    'block agachado',
    poseDe({ ...s, state: 'block', guard: { ...s.guard, crouching: true } }, f, 0),
  ]);
  for (const dash of ['run', 'back'] as const)
    for (const dashTicks of [0, 5, 9, 13, 19])
      out.push([
        `${dash}@${dashTicks}`,
        poseDe({ ...s, state: 'walk', dash, dashTicks, x: dashTicks * 0.14 }, f, 0),
      ]);
  for (const k of ['normal', 'roll', 'attack'] as const)
    for (const tick of [0, 4, 9])
      out.push([
        `getup ${k}`,
        poseDe({ ...s, state: 'getup', getupKind: k, stateTicks: tick }, f, 0),
      ]);
  for (const slot of SLOTS)
    for (const tick of [1, 12, 20, 40])
      out.push([
        `${slot}@${tick}`,
        poseDe({ ...s, state: 'attack', attackSlot: slot, attackTick: tick }, f, 0),
      ]);
  for (const slot of ['punch_light', 'punch_heavy', 'kick_light', 'kick_heavy'] as const)
    for (const airborne of [true, false])
      for (const tick of [1, 8, 95])
        out.push([
          `${slot} en salto@${tick} ${airborne ? 'volando' : 'cayendo'}`,
          poseDe(
            {
              ...s,
              state: 'attack',
              attackSlot: slot,
              attackTick: tick,
              airAttack: true,
              airborne,
            },
            f,
            0,
          ),
        ]);
  for (const tick of [1, 12, 20, 40])
    out.push([
      `botella@${tick}`,
      poseDe(
        { ...s, state: 'attack', attackSlot: 'special', attackTick: tick, specialId: 'botella' },
        f,
        0,
      ),
    ]);
  for (const p of ESCENA) for (const t of [0, 0.4]) out.push([`escena ${p}`, poseEscena(p, t)]);
  return out;
}

describe('pies en el piso (S1)', () => {
  it('hoy, sin apoyo, parado y agachado se hunden bajo el piso', () => {
    const c = cuerpoDe(fichas[0]!);
    const idle = poseDe(base(), fichas[0], 0);
    const agachado = poseDe({ ...base(), state: 'crouch' }, fichas[0], 0);
    expect(puntoMasBajo(esqueletoDe(idle), c)).toBeLessThan(-0.01);
    expect(puntoMasBajo(esqueletoDe(agachado), c)).toBeLessThan(-0.01);
  });

  for (const f of fichas)
    it(`${f.id}: con apoyo, el punto más bajo queda sobre el piso en todas las poses`, () => {
      const c = cuerpoDe(f);
      for (const [nombre, p] of posesDe(f)) {
        const e = esqueletoDe(p);
        const y = puntoMasBajo(e, c) + apoyo(e, c, p.suelto);
        expect(y, nombre).toBeGreaterThanOrEqual(-1e-9);
        expect(y, nombre).toBeLessThanOrEqual(0.01);
      }
    });

  it('acostado: el cuerpo queda sobre el piso, no debajo ni flotando', () => {
    const f = fichas[0]!;
    const c = cuerpoDe(f);
    const p = poseDe({ ...base(), state: 'knockdown' }, f, 0);
    const e = esqueletoDe(p);
    expect(e.inclinacion).toBeLessThan(-1);
    expect(puntoMasBajo(e, c) + apoyo(e, c)).toBeCloseTo(0, 5);
  });

  it('colgado (lo sostiene otro) no se apoya', () => {
    const p = poseEscena('colgado', 0);
    expect(p.suelto).toBe(true);
    expect(apoyo(esqueletoDe(p), cuerpoDe(fichas[1]!), p.suelto)).toBe(0);
  });
});
