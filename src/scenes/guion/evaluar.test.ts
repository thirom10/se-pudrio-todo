import { describe, expect, it } from 'vitest';
import type { Guion } from '../../characters/ficha';
import { evaluarGuion, pasosEntre, ritmoDeGuion } from './evaluar';

const guion: Guion = {
  duracion: 300,
  invitados: ['esmeralda'],
  pasos: [
    { desde: 0, actor: 'yo', pose: 'point', linea: { texto: 'Uno' }, duracion: 50 },
    { desde: 0, camara: { encuadre: 'plano', de: 'yo' } },
    { desde: 40, linea: { texto: 'Dos', quien: 'rival', voz: 'dos' }, duracion: 30 },
    {
      desde: 100,
      actor: 'esmeralda',
      visible: true,
      mover: { a: { x: -1 }, caminando: true },
      duracion: 60,
    },
    { desde: 100, actor: 'esmeralda', mover: { a: { x: -4 } } },
    { desde: 120, utileria: { id: 'lata', tipo: 'cerveza', accion: 'aparecer', de: 'yo' } },
    { desde: 150, utileria: { id: 'lata', accion: 'mover', en: { x: 1, y: 0.5 } }, duracion: 10 },
    { desde: 170, utileria: { id: 'lata', accion: 'romper' } },
    { desde: 200, utileria: { id: 'lata', accion: 'desaparecer' } },
    { desde: 210, actor: 'yo', mirar: 'atras', mover: { a: { x: 2, desde: 'esmeralda' } } },
    { desde: 220, efectos: ['camara_lenta', 'temblor'], golpe: { peso: 8, hueso: 'craneo' } },
  ],
};

describe('evaluarGuion', () => {
  it('estado inicial: yo en el origen mirando adelante, rival en el piso, invitados ocultos', () => {
    const e = evaluarGuion(guion, 0, { rival: { x: 1.8 } });
    expect(e.actores.yo).toMatchObject({ x: 0, z: 0, mira: 1, pose: 'point', visible: true });
    expect(e.actores.rival).toMatchObject({ x: 1.8, mira: -1, pose: 'ko', visible: true });
    expect(e.actores.esmeralda!.visible).toBe(false);
    expect(e.terminado).toBe(false);
  });

  it('la pose cuenta ticks desde que empezó', () => {
    expect(evaluarGuion(guion, 30).actores.yo!.poseTicks).toBe(30);
  });

  it('subtítulos: la última frase empezada gana y dura lo suyo', () => {
    expect(evaluarGuion(guion, 39).subtitulo).toMatchObject({ texto: 'Uno', quien: 'yo' });
    expect(evaluarGuion(guion, 45).subtitulo).toMatchObject({
      texto: 'Dos',
      quien: 'rival',
      voz: 'dos',
    });
    expect(evaluarGuion(guion, 69).subtitulo?.texto).toBe('Dos');
    expect(evaluarGuion(guion, 70).subtitulo).toBeNull();
  });

  it('caminar interpola la posición y mira hacia donde va; al llegar deja de caminar', () => {
    // El segundo paso del tick 100 la teletransporta a -4 antes; el de caminar arranca de ahí.
    const g: Guion = {
      duracion: 200,
      invitados: ['esmeralda'],
      pasos: [
        { desde: 0, actor: 'esmeralda', mover: { a: { x: -4 } } },
        {
          desde: 100,
          actor: 'esmeralda',
          visible: true,
          mover: { a: { x: -1 }, caminando: true },
          duracion: 60,
        },
      ],
    };
    const mitad = evaluarGuion(g, 130).actores.esmeralda!;
    expect(mitad.x).toBeCloseTo(-2.5);
    expect(mitad).toMatchObject({ caminando: true, pose: 'caminar', mira: 1, visible: true });
    const fin = evaluarGuion(g, 160).actores.esmeralda!;
    expect(fin.x).toBeCloseTo(-1);
    expect(fin.caminando).toBe(false);
    expect(fin.pose).toBe('stand');
  });

  it('borde de paso: un paso empieza exactamente en su tick y no antes', () => {
    expect(evaluarGuion(guion, 99).actores.esmeralda!.visible).toBe(false);
    expect(evaluarGuion(guion, 100).actores.esmeralda!.visible).toBe(true);
  });

  it('posición relativa a otro actor y mirar atrás', () => {
    const e = evaluarGuion(guion, 215);
    // En el tick 100 un paso posterior en la lista la deja instantáneamente en -4.
    expect(e.actores.esmeralda!.x).toBeCloseTo(-4);
    expect(e.actores.yo!.x).toBeCloseTo(-2);
    expect(e.actores.yo!.mira).toBe(-1);
  });

  it('utilería: aparece en la mano, se mueve, se rompe y desaparece', () => {
    expect(evaluarGuion(guion, 119).utileria).toEqual([]);
    const mano = evaluarGuion(guion, 130).utileria[0]!;
    expect(mano).toMatchObject({ id: 'lata', tipo: 'cerveza', visible: true, mano: 'yo' });
    const mov = evaluarGuion(guion, 155).utileria[0]!;
    expect(mov.mano).toBeNull();
    expect(mov.x).toBeCloseTo(0.5);
    expect(evaluarGuion(guion, 165).utileria[0]!).toMatchObject({ x: 1, y: 0.5 });
    expect(evaluarGuion(guion, 180).utileria[0]!).toMatchObject({ roto: true, rotoTicks: 10 });
    expect(evaluarGuion(guion, 200).utileria[0]!.visible).toBe(false);
  });

  it('cámara con encuadre nombrado sobre el actor', () => {
    const c = evaluarGuion(guion, 10).camara;
    expect(c.pos[0]).toBeCloseTo(1.5);
    expect(c.mira[0]).toBeCloseTo(0.4);
  });

  it('efectos y golpe activos con su progreso; la cámara lenta baja el ritmo', () => {
    const e = evaluarGuion(guion, 222);
    expect(e.efectos.map((x) => x.tipo).sort()).toEqual(['camara_lenta', 'temblor']);
    expect(e.golpe).toMatchObject({ peso: 8, hueso: 'craneo', actor: 'yo', a: 'rival', hace: 2 });
    expect(ritmoDeGuion(guion, 222)).toBeLessThan(1);
    expect(ritmoDeGuion(guion, 10)).toBe(1);
  });

  it('termina en la duración y no se pasa', () => {
    expect(evaluarGuion(guion, 300).terminado).toBe(true);
    expect(evaluarGuion(guion, 999).tick).toBe(300);
  });

  it('pasosEntre devuelve los pasos que arrancan en (a, b]', () => {
    expect(pasosEntre(guion, 0, 40).map((p) => p.desde)).toEqual([40]);
    expect(pasosEntre(guion, -1, 0)).toHaveLength(2);
  });
});

describe('evaluarGuion antes de arrancar', () => {
  it('un tick negativo muestra el estado inicial sin aplicar pasos', () => {
    const e = evaluarGuion(guion, -1, { yo: { pose: 'win' } });
    expect(e.actores.yo!.pose).toBe('win');
    expect(e.subtitulo).toBeNull();
  });
});

describe('cinemáticas: giros, viajes y cámaras que se mueven', () => {
  const con = (...pasos: Guion['pasos']): Guion => ({ duracion: 100, pasos });

  it('`lat` es a la derecha de yo, para los dos lados del escenario', () => {
    const g = con({ desde: 0, actor: 'rival', mover: { a: { x: 1, lat: 0.5 } } });
    expect(evaluarGuion(g, 1, {}, 1).actores.rival!.z).toBeCloseTo(0.5);
    expect(evaluarGuion(g, 1, {}, -1).actores.rival!.z).toBeCloseTo(-0.5);
  });

  it('`ritmo` y `girar`: frena llega antes a la mitad y el giro se interpola', () => {
    const g = con(
      { desde: 0, duracion: 40, mover: { a: { x: 4 } }, ritmo: 'frena' },
      { desde: 0, duracion: 40, actor: 'rival', girar: 90 },
    );
    const e = evaluarGuion(g, 20);
    expect(e.actores.yo!.x).toBeGreaterThan(3);
    expect(e.actores.rival!.giro).toBeCloseTo(Math.PI / 4);
    expect(evaluarGuion(g, 60).actores.yo!.x).toBeCloseTo(4);
  });

  it('la órbita rodea el punto medio y termina exacta', () => {
    const g = con({
      desde: 10,
      duracion: 40,
      camara: { de: 'yo', con: 'rival', orbita: { desde: 0, hasta: 180, radio: 2, altura: 1.5 } },
    });
    const inicio = { rival: { x: 2 } };
    expect(evaluarGuion(g, 10, inicio).camara.pos[2]).toBeCloseTo(2);
    expect(evaluarGuion(g, 30, inicio).camara.pos[0]).toBeCloseTo(1 + 2);
    const fin = evaluarGuion(g, 80, inicio).camara;
    expect(fin.pos[2]).toBeCloseTo(-2);
    expect(fin.mira[0]).toBeCloseTo(1);
  });

  it('`hasta` lleva la cámara de un encuadre a otro y cambia el zoom', () => {
    const g = con({
      desde: 0,
      duracion: 20,
      camara: { pos: [0, 1, 4], mira: [0, 1, 0], fov: 60, hasta: { pos: [2, 1, 4], fov: 40 } },
    });
    const c = evaluarGuion(g, 10).camara;
    expect(c.pos[0]).toBeCloseTo(1);
    expect(c.fov).toBeCloseTo(50);
    expect(evaluarGuion(g, 90).camara.fov).toBeCloseTo(40);
  });

  it('un objeto tirado sale de `salida`, hace un arco girando y la cámara lo sigue', () => {
    const g = con(
      { desde: 0, utileria: { id: 'b', accion: 'aparecer', de: 'yo', agarre: 'ambas' } },
      {
        desde: 10,
        duracion: 20,
        utileria: {
          id: 'b',
          accion: 'mover',
          salida: { x: 0, y: 2 },
          en: { x: 4, y: 0 },
          arco: 1,
          giro: 360,
        },
      },
      { desde: 10, camara: { objeto: 'b', pos: [-1, 0.5, 0], mira: [0, 0, 0] } },
      { desde: 30, utileria: { id: 'b', accion: 'romper' } },
    );
    expect(evaluarGuion(g, 5).utileria[0]).toMatchObject({ mano: 'yo', agarre: 'ambas' });
    const e = evaluarGuion(g, 20);
    const u = e.utileria[0]!;
    expect([u.x, u.y]).toEqual([2, 2]);
    expect(u.giro).toBeCloseTo(Math.PI);
    expect(u.mano).toBeNull();
    expect(e.camara.pos[0]).toBeCloseTo(1);
    expect(evaluarGuion(g, 40).utileria[0]).toMatchObject({ roto: true, x: 4, y: 0 });
  });

  it('la puerta arranca cerrada, se abre de a poco y queda como la dejó el último paso', () => {
    const g = con({ desde: 10, duracion: 20, puerta: 1 }, { desde: 60, duracion: 10, puerta: 0 });
    expect(evaluarGuion(g, 0).puerta).toBe(0);
    expect(evaluarGuion(g, 20).puerta).toBeCloseTo(0.5);
    expect(evaluarGuion(g, 45).puerta).toBe(1);
    expect(evaluarGuion(g, 80).puerta).toBe(0);
  });

  it('los impactos se ven un rato y desaparecen; el flash no pasa de 12 ticks', () => {
    const g = con({
      desde: 10,
      duracion: 40,
      efectos: ['flash'],
      impacto: { en: { x: 1, y: 1.6 }, fuerza: 0.5 },
    });
    expect(evaluarGuion(g, 9).impactos).toHaveLength(0);
    expect(evaluarGuion(g, 20).impactos[0]).toMatchObject({ desde: 10, tipo: 'chispas' });
    expect(evaluarGuion(g, 95).impactos).toHaveLength(0);
    expect(evaluarGuion(g, 21).efectos).toHaveLength(1);
    expect(evaluarGuion(g, 23).efectos).toHaveLength(0);
  });
});
