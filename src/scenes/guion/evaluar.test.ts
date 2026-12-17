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
