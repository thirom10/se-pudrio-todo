import { describe, expect, it } from 'vitest';
import { ENTRADA_X } from '../../characters/ficha';
import type { Guion } from '../../characters/ficha';
import { obtenerPersonaje, personajesJugables } from '../../characters/registro';
import { escenarios } from '../../stages/registro';
import { entradaDe, inicioDe } from '../../ui/intro';
import { evaluarGuion } from './evaluar';
import type { EstadoGuion } from './evaluar';

/** Más arriba de esto es el set del cielo. */
const CIELO = 40;
const todos = (g: Guion, turno: 1 | 2 = 1) =>
  Array.from({ length: g.duracion + 1 }, (_, t) =>
    evaluarGuion(g, t, inicioDe(turno), turno === 2 ? -1 : 1),
  );
const cosa = (e: EstadoGuion, id: string) => e.utileria.find((u) => u.id === id && u.visible);

it('todos los escenarios arrancan la pelea donde terminan las entradas', () => {
  for (const { spawnP1, spawnP2 } of escenarios) {
    expect(spawnP1.x).toBe(ENTRADA_X);
    expect(spawnP2.x).toBe(-ENTRADA_X);
  }
});

describe.each(personajesJugables.map((f) => [f.id, f] as const))('entrada de %s', (_, ficha) => {
  const guion = entradaDe(ficha);
  const ticks = todos(guion);

  it('es propia, dice algo y dura menos de diez segundos', () => {
    expect(ficha.entrada).toBe(guion);
    expect(guion.pasos.some((p) => p.linea)).toBe(true);
    expect(guion.duracion).toBeLessThan(600);
  });

  it('termina parado en su lugar, mirando al rival y con los pies en el piso', () => {
    const { yo } = ticks.at(-1)!.actores;
    expect(yo).toMatchObject({ x: ENTRADA_X, y: 0, z: 0, mira: 1, pose: 'stand', visible: true });
    expect(yo!.giro).toBeCloseTo(0);
    expect(yo!.vuelco).toBeCloseTo(0);
  });

  it('la cámara no sale de la oficina ni se mete adentro del otro', () => {
    for (const e of ticks) {
      const [x, y, z] = e.camara.pos;
      if (y > CIELO) continue;
      expect(y).toBeGreaterThan(0.2);
      expect(y).toBeLessThan(3.7);
      expect(z).toBeGreaterThan(-2.5);
      expect(z).toBeLessThan(5.2);
      expect(Math.hypot(x + ENTRADA_X, z)).toBeGreaterThan(0.6);
    }
  });
});

describe('entrada de Mateo: el tiburón', () => {
  const ticks = todos(obtenerPersonaje('mateo')!.entrada!);

  it('cae montado, salta antes de que se clave y no atraviesa el cielo raso', () => {
    const abajo = ticks.filter((e) => e.camara.pos[1] < CIELO);
    const montado = ticks.filter((e) => cosa(e, 'tiburon')?.mano === 'yo');
    expect(montado[0]!.actores.yo!.y).toBeGreaterThan(CIELO);
    const suelto = abajo.filter((e) => cosa(e, 'tiburon') && !cosa(e, 'tiburon')!.mano);
    expect(suelto.length).toBeGreaterThan(5);
    // Desde que salta, entra parado abajo del techo (3,8 m).
    for (const e of suelto) expect(e.actores.yo!.y).toBeLessThan(2);
    expect(suelto.at(-1)!.utileria.find((u) => u.id === 'tiburon')!.y).toBeLessThan(-1.5);
  });

  it('da una vuelta entera para atrás en el aire', () => {
    const giros = ticks.map((e) => e.actores.yo!.vuelco);
    expect(Math.min(...giros)).toBeCloseTo(-Math.PI * 2, 1);
    for (const e of ticks)
      if (e.actores.yo!.vuelco < -0.3 && e.actores.yo!.vuelco > -5.9)
        expect(e.actores.yo!.y).toBeGreaterThan(0.1);
  });
});

describe('entrada de Workill: la moto', () => {
  const guion = obtenerPersonaje('workill')!.entrada!;
  const ticks = todos(guion);

  it('cruza la puerta recién cuando está abierta, en el pasillo libre del medio', () => {
    for (const { actores, puerta } of ticks) {
      const { x, z, visible } = actores.yo!;
      if (!visible || z < 4.3) continue;
      expect(puerta).toBeGreaterThan(0.5);
      expect(Math.abs(x)).toBeLessThan(0.4);
    }
  });

  it('se baja donde frenó y la moto queda en el mismo lugar', () => {
    const i = ticks.findIndex((e) => cosa(e, 'moto') && !cosa(e, 'moto')!.mano);
    const { x, z, giro } = ticks[i - 1]!.actores.yo!;
    const moto = cosa(ticks[i]!, 'moto')!;
    expect(moto.x).toBeCloseTo(x);
    expect(moto.z).toBeCloseTo(z);
    expect(moto.rumbo).toBeCloseTo(giro);
  });

  it('toma, eructa y avisa, en ese orden', () => {
    const cuando = (pose: string) => guion.pasos.find((p) => p.pose === pose)!.desde;
    expect(cuando('lata_beber')).toBeLessThan(cuando('eructo'));
    expect(cuando('eructo')).toBeLessThan(cuando('ya_tamo'));
    expect(guion.pasos.find((p) => p.linea)?.linea?.texto).toBe('Ya tamo ready.');
  });
});

describe('X-ray de Workill: la birra y el cigarro', () => {
  const guion = obtenerPersonaje('workill')!.xray.guion!;
  const ticks = Array.from({ length: guion.duracion + 1 }, (_, t) =>
    evaluarGuion(guion, t, { yo: {}, rival: { x: 1, pose: 'stand' } }),
  );

  it('suma 30, y no le pega hasta que se prende', () => {
    const golpes = guion.pasos.filter((p) => p.golpe);
    expect(golpes.reduce((a, p) => a + p.golpe!.peso, 0)).toBe(30);
    const prende = ticks.findIndex((e) => cosa(e, 'fuego'));
    expect(golpes[0]!.desde).toBe(prende);
  });

  it('primero la birra, después el cigarro volando y recién ahí el fuego', () => {
    const chorro = ticks.findIndex((e) => cosa(e, 'chorro'));
    const vuela = ticks.findIndex((e) => cosa(e, 'pucho') && !cosa(e, 'pucho')!.mano);
    const fuego = ticks.findIndex((e) => cosa(e, 'fuego'));
    expect(chorro).toBeGreaterThan(0);
    expect(vuela).toBeGreaterThan(chorro);
    expect(fuego).toBeGreaterThan(vuela);
  });

  it('queda chamuscado de a poco y termina en el piso', () => {
    const tizne = ticks.map((e) => e.actores.rival!.tizne);
    for (let i = 1; i < tizne.length; i++) expect(tizne[i]!).toBeGreaterThanOrEqual(tizne[i - 1]!);
    expect(tizne[0]).toBe(0);
    expect(ticks.at(-1)!.actores.rival).toMatchObject({ tizne: 1, pose: 'ko_seco' });
  });
});

describe('entrada de Mariano: la kata', () => {
  const guion = obtenerPersonaje('mariano')!.entrada!;
  const ticks = todos(guion);

  it('calor, saludo, piñas, patada, grulla, salto y mate, en ese orden', () => {
    const orden = [
      'calor',
      'kata_saludo',
      'kata_puno_der',
      'kata_patada',
      'grulla',
      'grulla_salto',
      'ofrecer_mate',
    ].map((pose) => guion.pasos.find((p) => p.pose === pose)!.desde);
    expect(orden).toEqual([...orden].sort((a, b) => a - b));
    const frases = guion.pasos.flatMap((p) => p.linea?.texto ?? []);
    expect(frases).toEqual(['¡Qué calooor, uraa!', '¡WATATATATA!', '¿Querés un mate?']);
  });

  it('está en el aire sólo durante el salto, y no llega al techo', () => {
    for (const { actores } of ticks) {
      const { y, pose } = actores.yo!;
      if (y > 0.01) expect(pose).toBe('grulla_salto');
      expect(y).toBeLessThan(1);
    }
  });
});

describe('X-ray de Mariano: la patada y la moto', () => {
  const guion = obtenerPersonaje('mariano')!.xray.guion!;
  const RADIO = 0.33;
  /** Dónde apoya cada goma, medido desde los pies y sin inclinar (`Moto.tsx`, y él mide 1,055). */
  const GOMAS = [0.78, -0.72].map((x) => x * 1.055);
  const CINTURA = 0.97;

  describe.each([0.8, 1.6, 2.5])('arrancando a %s m', (x) => {
    const ticks = Array.from({ length: guion.duracion + 1 }, (_, t) =>
      evaluarGuion(guion, t, { yo: {}, rival: { x, pose: 'stand', mira: -1 } }),
    );
    const montado = ticks.filter((e) => cosa(e, 'moto') && e.actores.yo!.visible);

    it('suma 30, y los golpes caen con la patada, el piso y las dos gomas', () => {
      const golpes = guion.pasos.filter((p) => p.golpe);
      expect(golpes.map((p) => p.golpe!.peso).reduce((a, b) => a + b)).toBe(30);
      const [patada, , adelante, atras] = golpes.map((p) => ticks[p.desde]!);
      expect(patada!.actores.yo!.pose).toBe('voladora');
      // Cada goma está justo arriba de la cabeza cuando pega.
      const cabeza = adelante!.actores.rival!.x;
      for (const [e, goma] of [
        [adelante!, GOMAS[0]!],
        [atras!, GOMAS[1]!],
      ] as const)
        expect(Math.abs(e.actores.yo!.x + goma - cabeza)).toBeLessThan(0.12);
    });

    it('ninguna goma se hunde en el piso ni en la cabeza', () => {
      for (const e of montado) {
        const { x: mx, y, vuelco } = e.actores.yo!;
        for (const goma of GOMAS) {
          // El eje gira alrededor de la cintura (vuelco + es para adelante).
          const alto = RADIO - CINTURA;
          const eje = {
            x: mx + goma * Math.cos(vuelco) + alto * Math.sin(vuelco),
            y: y + CINTURA + alto * Math.cos(vuelco) - goma * Math.sin(vuelco),
          };
          expect(eje.y - RADIO).toBeGreaterThan(-0.05);
          const rival = e.actores.rival!;
          if (e.actores.yo!.giro === 0 && Math.abs(eje.x - rival.x) < 0.06)
            expect(eje.y - RADIO).toBeGreaterThan(0.1);
        }
      }
    });

    it('el otro termina en el piso con la goma marcada en la cara', () => {
      const fin = ticks.at(-1)!;
      expect(fin.actores.rival!.pose).toBe('ko');
      expect(cosa(fin, 'huella')).toMatchObject({ mano: 'rival', agarre: 'cabeza' });
    });
  });
});
