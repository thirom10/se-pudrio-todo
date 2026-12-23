import { describe, expect, it } from 'vitest';
import { obtenerPersonaje } from '../../characters/registro';
import type { ActorGuion } from '../../characters/ficha';
import { evaluarGuion } from './evaluar';
import type { EstadoGuion, InicioGuion } from './evaluar';

/** Lo mismo que arma `EscenaVictoria` cuando hay ganador. */
const INICIO: InicioGuion = { yo: { pose: 'win' }, rival: { x: 1.15, z: -0.4, pose: 'ko' } };
/** Hasta dónde llegan las hojas de la puerta al abrirse, y la pared. */
const HOJAS = 4.3;
const PARED = 5.35;

const final = (id: string) => {
  const g = obtenerPersonaje(id)!.final.guion!;
  const ticks = Array.from({ length: g.duracion + 1 }, (_, t) => evaluarGuion(g, t, INICIO));
  const primero = (cuando: (e: EstadoGuion) => boolean) => ticks.find(cuando)!;
  return { g, ticks, primero };
};
const actor = (e: EstadoGuion, id: ActorGuion) => e.actores[id]!;
const cosa = (e: EstadoGuion, id: string) => e.utileria.find((u) => u.id === id);

describe.each([
  ['juan', ['yo', 'esmeralda']],
  ['thiago', ['yo']],
] as [string, ActorGuion[]][])('final de %s', (id, seVan) => {
  const { ticks } = final(id);

  it('nadie atraviesa la puerta cerrada y al final queda cerrada con ellos afuera', () => {
    for (const e of ticks)
      for (const a of seVan) {
        const { z, visible } = actor(e, a);
        if (visible && z > HOJAS + 0.3 && z < PARED + 0.2) expect(e.puerta).toBeGreaterThan(0.9);
      }
    const fin = ticks.at(-1)!;
    expect(fin.puerta).toBe(0);
    for (const a of seVan) expect(actor(fin, a).z).toBeGreaterThan(PARED + 0.4);
  });

  it('la cámara nunca sale de la oficina ni se mete adentro de alguien', () => {
    for (const e of ticks) {
      const [x, y, z] = e.camara.pos;
      expect(y).toBeGreaterThan(0.2);
      expect(y).toBeLessThan(3.7);
      expect(z).toBeGreaterThan(-2.5);
      expect(z).toBeLessThan(HOJAS);
      for (const a of ['yo', 'esmeralda'] as const) {
        const p = e.actores[a];
        if (p?.visible && y < 2) expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(0.5);
      }
    }
  });

  it('el que perdió se queda tirado en el piso', () => {
    for (const e of ticks)
      expect(actor(e, 'rival')).toMatchObject({ pose: 'ko', x: 1.15, z: -0.4 });
  });
});

describe('final de Thiago: la botella', () => {
  const { ticks, primero } = final('thiago');

  it('la toma con la botella en la mano y la cámara mirando desde arriba', () => {
    const e = primero(
      (s) => actor(s, 'yo').pose === 'botella_beber' && actor(s, 'yo').poseTicks > 10,
    );
    expect(cosa(e, 'botella')).toMatchObject({ tipo: 'botella', mano: 'yo' });
    expect(e.camara.pos[1]).toBeGreaterThan(2.8);
    expect(e.camara.mira[1]).toBeLessThan(e.camara.pos[1] - 1);
  });

  it('la tira contra el piso, la cámara baja con ella y se rompe', () => {
    const vuela = ticks.filter((e) => cosa(e, 'botella')?.visible && !cosa(e, 'botella')!.mano);
    const cae = vuela.filter((e) => !cosa(e, 'botella')!.roto);
    expect(cae.length).toBeGreaterThan(8);
    expect(cae[0]!.camara.pos[1] - cae.at(-1)!.camara.pos[1]).toBeGreaterThan(1);
    const rota = cosa(ticks.at(-1)!, 'botella')!;
    expect(rota.roto).toBe(true);
    expect(rota.y).toBeLessThan(0.1);
  });

  it('se va visto desde la espalda', () => {
    for (const e of ticks.filter((s) => actor(s, 'yo').pose === 'paseo')) {
      expect(e.camara.pos[2]).toBeLessThan(actor(e, 'yo').z - 1);
      expect(e.camara.mira[2]).toBeGreaterThan(actor(e, 'yo').z - 5);
    }
  });
});

describe('final de Juan: Esmeralda', () => {
  const { ticks, primero } = final('juan');

  it('le da el beso al lado, y el corazón sale arriba de la cabeza de él', () => {
    const e = primero((s) => cosa(s, 'corazon')?.visible === true);
    const [yo, esmeralda] = [actor(e, 'yo'), actor(e, 'esmeralda')];
    expect(esmeralda.pose).toBe('beso');
    expect(yo.pose).toBe('besado');
    const cerca = Math.hypot(esmeralda.x - yo.x, esmeralda.z - yo.z);
    expect(cerca).toBeGreaterThan(0.4);
    expect(cerca).toBeLessThan(0.55);
    const c = cosa(e, 'corazon')!;
    expect(c.x).toBeCloseTo(yo.x);
    expect(c.y).toBeGreaterThan(2);
  });

  it('se van de la mano: siempre a la misma distancia', () => {
    const juntos = ticks.filter((s) => actor(s, 'yo').pose === 'paseo_der');
    expect(juntos.length).toBeGreaterThan(200);
    for (const e of juntos) {
      const [yo, esmeralda] = [actor(e, 'yo'), actor(e, 'esmeralda')];
      expect(esmeralda.pose).toBe('paseo_izq');
      expect(yo.x - esmeralda.x).toBeCloseTo(0.64);
      expect(yo.z).toBeCloseTo(esmeralda.z);
    }
  });
});
