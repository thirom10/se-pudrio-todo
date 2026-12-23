import { describe, expect, it } from 'vitest';
import { obtenerPersonaje } from '../../characters/registro';
import type { ActorGuion } from '../../characters/ficha';
import { TICKS_JAZZ } from '../../audio/jazz';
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

describe('final de Mateo: la siesta', () => {
  const { g, ticks, primero } = final('mateo');

  it('dice su frase y la cama le cae del cielo al lado', () => {
    const frase = obtenerPersonaje('mateo')!.frases.victoria[0];
    expect(primero((e) => !!e.subtitulo).subtitulo?.texto).toBe(frase);
    const cama = ticks.flatMap((e) => cosa(e, 'cama') ?? []);
    expect(cama[0]!.y).toBeGreaterThan(3);
    expect(cama.at(-1)!.y).toBe(0);
    // Cae al lado de él, no encima, ni del que perdió.
    for (const e of ticks.filter((s) => cosa(s, 'cama') && actor(s, 'yo').pose === 'chasquido'))
      expect(actor(e, 'yo').x - cosa(e, 'cama')!.x).toBeGreaterThan(1.3);
  });

  it('Jesús baja del cielo sin atravesar la cama y recién toca cuando pisa', () => {
    const baja = ticks.filter((e) => actor(e, 'jesus').visible);
    expect(baja[0]).toBeDefined();
    expect(actor(baja[0]!, 'jesus').y).toBeGreaterThan(1.5);
    for (const [i, e] of baja.entries()) {
      const j = actor(e, 'jesus');
      if (i) expect(j.y).toBeLessThanOrEqual(actor(baja[i - 1]!, 'jesus').y);
      expect(Math.abs(j.z - cosa(e, 'cama')!.z)).toBeGreaterThan(1);
      if (cosa(e, 'trompeta')) expect(j.y).toBe(0);
    }
  });

  it('termina dormido arriba del colchón, con la manta y Jesús tocando la trompeta', () => {
    const fin = ticks.at(-1)!;
    expect(actor(fin, 'yo')).toMatchObject({ pose: 'dormir', y: 0.54 });
    expect(Math.abs(actor(fin, 'yo').x - cosa(fin, 'cama')!.x)).toBeLessThan(1.06);
    expect(cosa(fin, 'manta')!.y).toBe(0);
    expect(actor(fin, 'jesus')).toMatchObject({ pose: 'tocar_trompeta', visible: true });
    expect(cosa(fin, 'trompeta')).toMatchObject({ mano: 'jesus', agarre: 'ambas' });
    expect(actor(fin, 'rival')).toMatchObject({ pose: 'ko', x: 1.15 });
  });

  it('la radio se calla antes de que empiece el jazz, y las dos mitades van pegadas', () => {
    const jazz = g.pasos.filter((p) => p.sonido?.startsWith('jazz'));
    expect(jazz.map((p) => p.sonido)).toEqual(['jazz_1', 'jazz_2']);
    expect(jazz[1]!.desde - jazz[0]!.desde).toBe(TICKS_JAZZ);
    expect(g.callaMusicaDesde).toBeLessThan(jazz[0]!.desde);
  });

  it('la cámara se queda adentro de la oficina', () => {
    for (const { camara } of ticks) {
      expect(camara.pos[1]).toBeGreaterThan(0.2);
      expect(camara.pos[1]).toBeLessThan(3.7);
      expect(camara.pos[2]).toBeLessThan(HOJAS);
    }
  });
});

describe('X-ray de Mateo: la Biblia', () => {
  const g = obtenerPersonaje('mateo')!.xray.guion!;
  const ticks = Array.from({ length: g.duracion + 1 }, (_, t) => evaluarGuion(g, t));

  it('piernas, patada y biblia: tres golpes que suman 30', () => {
    const golpes = g.pasos.flatMap((p) => p.golpe ?? []);
    expect(golpes.map((x) => x.hueso)).toEqual(['costillas', 'pelvis', 'craneo']);
    expect(golpes.reduce((a, x) => a + x.peso, 0)).toBe(30);
  });

  it('salta con la Biblia en las manos y pega recién cuando toca el piso', () => {
    const alto = Math.max(...ticks.map((e) => actor(e, 'yo').y));
    expect(alto).toBeGreaterThan(1);
    // El techo está a 3,8: con los brazos estirados mide unos 2,4.
    expect(alto + 2.4).toBeLessThan(3.8);
    const golpe = g.pasos.find((p) => p.golpe?.hueso === 'craneo')!.desde;
    expect(cosa(ticks[golpe - 1]!, 'biblia')).toMatchObject({ mano: 'yo', roto: false });
    expect(actor(ticks[golpe]!, 'yo').y).toBe(0);
    expect(cosa(ticks[golpe]!, 'biblia')!.roto).toBe(true);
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
