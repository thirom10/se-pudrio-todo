/** Golpes en salto: conservan el envión, pegan de arriba y permiten seguir el combo al caer. */
import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import { personajesJugables } from '../characters/registro';
import { AIR_LANDING_TICKS, ataqueAereo } from './aire';
import { HOP_TICKS } from './constants';
import { createMatch, step } from './match';
import { FIXTURE, mkInput } from './testing/fixtures';
import { NEUTRAL_INPUT } from './types';
import type { EngineEvent, FighterDefinition, InputFrame, MatchState } from './types';

type Boton = 'punchLight' | 'punchHeavy' | 'kickLight' | 'kickHeavy';

interface Salto {
  readonly p1?: FighterDefinition;
  readonly p2?: FighterDefinition;
  readonly distancia: number;
  readonly boton?: Boton;
  /** Tick en que aprieta el botón (salta en el 0). */
  readonly en?: number;
  readonly adelante?: boolean;
  /** Ticks que mantiene arriba (por defecto, los de un salto entero). */
  readonly arriba?: number;
  readonly rival?: InputFrame;
  /** Entrada de p1 después del golpe en salto. */
  readonly despues?: (m: MatchState, t: number) => InputFrame;
  readonly ticks?: number;
}

function saltar(o: Salto) {
  let m = createMatch({ p1: o.p1 ?? FIXTURE, p2: o.p2 ?? FIXTURE }, { startDistance: o.distancia });
  const estados: MatchState[] = [m];
  const eventos: EngineEvent[] = [];
  for (let t = 0; t < (o.ticks ?? 70); t++) {
    // Arriba se mantiene unos ticks: un toque más corto sería un salto corto.
    const arriba = t < (o.arriba ?? HOP_TICKS + 1);
    const base = (t > (o.en ?? 0) && o.despues?.(m, t)) || NEUTRAL_INPUT;
    const p1 = {
      ...base,
      up: arriba,
      right: t === 0 ? (o.adelante ?? true) : base.right,
      ...(t === o.en && o.boton ? { [o.boton]: true } : {}),
    };
    m = step(m, p1, o.rival ?? NEUTRAL_INPUT);
    estados.push(m);
    eventos.push(...m.events);
  }
  const caida = estados.findIndex((s, i) => i > 1 && !s.p1.airborne);
  const golpes = eventos.filter((e) => e.type === 'hit' && e.player === 1 && (e.damage ?? 0) > 0);
  return { estados, eventos, golpes, caida, fin: m };
}

describe('golpes en salto', () => {
  it('pegar en el aire no frena el salto: llega igual de lejos y cae al mismo tiempo', () => {
    const solo = saltar({ distancia: 9 });
    for (const boton of ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy'] as const) {
      const pegando = saltar({ distancia: 9, boton, en: 5 });
      expect(pegando.caida).toBe(solo.caida);
      expect(pegando.estados[pegando.caida]!.p1.x).toBeCloseTo(solo.estados[solo.caida]!.p1.x, 6);
    }
  });

  it('hay un golpe por salto, y al caer queda una recuperación corta', () => {
    let arranques = 0;
    const r = saltar({
      distancia: 9,
      boton: 'kickLight',
      en: 4,
      despues: (m, t) => {
        if (m.p1.airborne && m.p1.attackTick === 1) arranques++;
        return mkInput({ punchHeavy: t > 4 && m.p1.airborne && t % 2 === 0 });
      },
      ticks: 60,
    });
    expect(arranques).toBe(1);
    const libre = r.estados.findIndex((s, i) => i > r.caida && !s.p1.airAttack);
    expect(libre - r.caida).toBe(AIR_LANDING_TICKS);
  });

  it('le entra al que se cubre agachado y se bloquea de pie', () => {
    const base = { distancia: 1, adelante: false, boton: 'kickHeavy', en: 12 } as const;
    const agachado = saltar({ ...base, rival: mkInput({ down: true, block: true }) });
    expect(agachado.golpes).toHaveLength(1);
    const dePie = saltar({ ...base, rival: mkInput({ block: true }) });
    expect(dePie.golpes).toHaveLength(0);
    expect(dePie.eventos.filter((e) => e.type === 'block')).toHaveLength(1);
  });

  it('subiendo o en un salto corto no es un golpe de arriba: agachado se tapa', () => {
    const cubierto = mkInput({ down: true, block: true });
    for (const def of [FIXTURE, ...personajesJugables.map(fichaAFighter)])
      for (const boton of ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy'] as const)
        for (const [arriba, hasta] of [
          [HOP_TICKS + 1, 5],
          [1, 12],
        ] as const)
          for (let en = 1; en <= hasta; en++) {
            const r = saltar({
              p1: def,
              p2: def,
              distancia: 0.95,
              adelante: false,
              boton,
              en,
              arriba,
              rival: cubierto,
            });
            const antesDeBajar = r.golpes.filter((g) => arriba === 1 || g.tick < 12);
            expect(antesDeBajar).toHaveLength(0);
          }
  });

  it('el que pega cae delante del rival, no detrás', () => {
    const r = saltar({ distancia: 2, boton: 'kickHeavy', en: 8 });
    expect(r.golpes).toHaveLength(1);
    expect(r.estados[r.caida]!.p1.x).toBeLessThan(r.estados[r.caida]!.p2.x);
  });

  it('se arma una sola vez por ataque y no toca los que no son de salto', () => {
    const { punch_light, kick_heavy, special } = FIXTURE.attacks;
    expect(ataqueAereo(punch_light, 'punch_light')).toBe(ataqueAereo(punch_light, 'punch_light'));
    expect(ataqueAereo(kick_heavy, 'kick_heavy').damage).toBe(kick_heavy.damage);
    expect(ataqueAereo(special, 'special')).toBe(special);
  });
});

describe.each(personajesJugables.map((f) => [f.id, fichaAFighter(f)] as const))(
  'con %s',
  (_, def) => {
    it('entra saltando y sigue el combo en el piso', () => {
      const mejor = Math.max(
        ...[9, 10, 11, 12, 13, 14].map((en) => {
          let siguio = false;
          const r = saltar({
            p1: def,
            p2: def,
            distancia: 2.4,
            boton: 'kickHeavy',
            en,
            despues: (m) => {
              if (siguio || m.p1.airborne || m.p1.airAttack) return NEUTRAL_INPUT;
              siguio = true;
              return mkInput({ punchLight: true });
            },
          });
          return Math.max(...r.estados.map((s) => s.p2.comboCount));
        }),
      );
      expect(mejor).toBeGreaterThanOrEqual(2);
    });

    it('la patada liviana, el gancho y la barrida le pegan al agachado que no se cubre', () => {
      const golpes: readonly Partial<InputFrame>[] = [
        { kickLight: true },
        { down: true, punchLight: true },
        { down: true, kickLight: true },
      ];
      for (const g of golpes) {
        let m = createMatch({ p1: def, p2: def }, { startDistance: 1 });
        let entro = false;
        for (let t = 0; t < 40; t++) {
          m = step(m, t === 3 ? mkInput(g) : NEUTRAL_INPUT, mkInput({ down: true }));
          if (m.events.some((e) => e.type === 'hit' && (e.damage ?? 0) > 0)) entro = true;
        }
        expect(entro).toBe(true);
      }
    });
  },
);
