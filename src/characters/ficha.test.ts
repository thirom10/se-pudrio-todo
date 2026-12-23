import { describe, expect, it } from 'vitest';
import type { AttackData, AttackSlot } from '../engine/types';
import {
  ataque,
  definirFicha,
  fichaAFighter,
  validarFicha,
  validarGuion,
  RANURAS,
  ataqueDelEspecial,
} from './ficha';
import type { Ficha, Guion } from './ficha';
import { obtenerPersonaje } from './registro';
import { evaluarGuion } from '../scenes/guion/evaluar';
import { blockAdvantage, isPunishableOnBlock } from '../engine/combat';

function hayError(errores: readonly string[], ...partes: string[]): boolean {
  return errores.some((e) => partes.every((p) => e.includes(p)));
}

/** Ficha de relleno válida (personaje inventado) para poder romperla de a un campo. */
function base(): Ficha {
  return {
    id: 'darian',
    nombre: 'Darian',
    rol: 'Impresión 3D',
    stats: { velocidad: 6, fuerza: 7, aguante: 5 },
    ataques: {
      punch_light: ataque({
        startup: 5,
        active: 4,
        recovery: 9,
        damage: 5,
        pushback: 0.4,
        hitstun: 12,
        blockstun: 8,
        level: 'mid',
        hitbox: { x: 0.35, y: 1.25, w: 0.7, h: 0.3 },
      }),
      punch_heavy: ataque({
        startup: 10,
        active: 5,
        recovery: 17,
        damage: 12,
        pushback: 1.8,
        hitstun: 20,
        blockstun: 14,
        level: 'mid',
        heavy: true,
        hitbox: { x: 0.35, y: 1.25, w: 0.9, h: 0.35 },
      }),
      kick_light: ataque({
        startup: 7,
        active: 4,
        recovery: 11,
        damage: 7,
        pushback: 0.8,
        hitstun: 14,
        blockstun: 9,
        hitbox: { x: 0.4, y: 0.9, w: 0.85, h: 0.35 },
      }),
      kick_heavy: ataque({
        startup: 13,
        active: 5,
        recovery: 21,
        damage: 15,
        pushback: 2.4,
        hitstun: 22,
        blockstun: 16,
        hitbox: { x: 0.4, y: 1.4, w: 1, h: 0.4 },
      }),
      crouch_punch: ataque({
        startup: 8,
        active: 4,
        recovery: 14,
        damage: 9,
        pushback: 0.3,
        hitstun: 22,
        blockstun: 10,
        hitbox: { x: 0.3, y: 0.9, w: 0.7, h: 0.5 },
      }),
      crouch_kick: ataque({
        startup: 9,
        active: 5,
        recovery: 16,
        damage: 8,
        pushback: 0.5,
        hitstun: 20,
        blockstun: 10,
        level: 'low',
        knockdown: true,
        hitbox: { x: 0.35, y: 0.05, w: 0.95, h: 0.35 },
      }),
      grab: ataque({
        startup: 4,
        active: 3,
        recovery: 18,
        damage: 10,
        pushback: 0.1,
        hitstun: 0,
        blockstun: 0,
        knockdown: true,
        hitbox: { x: 0.2, y: 1.1, w: 0.55, h: 0.7 },
      }),
      special: ataque({
        startup: 14,
        active: 6,
        recovery: 24,
        damage: 17,
        pushback: 2.6,
        hitstun: 26,
        blockstun: 18,
        heavy: true,
        hitbox: { x: 0.3, y: 1, w: 1.1, h: 0.6 },
      }),
    },
    especial: {
      nombre: 'Impresorazo',
      descripcion: 'Golpe con la placa de impresión caliente.',
      ranura: 'special',
    },
    xray: {
      nombre: 'Filamento',
      descripcion: 'Enrolla al rival con la impresora.',
      animaciones: ['xray_grab', 'xray_finish'],
      daño: 40,
    },
    frases: {
      intro: ['Esta cama no está a temperatura.'],
      victoria: ['Quedó perfecto el print.'],
      derrota: ['Se me desacuartó la pieza.'],
      golpe: ['Tómá, plástico.'],
    },
    final: { texto: 'Darian se va a su taller con la pieza terminada.' },
    colores: { primario: '#1d2436', secundario: '#2c2f36', piel: '#c99a74' },
    jugable: true,
  };
}

describe('ataque()', () => {
  it('arma la hitbox dentro de la fase activa por defecto', () => {
    const a = ataque({
      startup: 6,
      active: 4,
      recovery: 10,
      damage: 5,
      pushback: 0.5,
      hitstun: 12,
      blockstun: 8,
      hitbox: { x: 0.35, y: 1.2, w: 0.75, h: 0.3 },
    });
    expect(a.frames).toEqual({ startup: 6, active: 4, recovery: 10 });
    expect(a.level).toBe('mid');
    expect(a.heavy).toBe(false);
    expect(a.hitboxes).toEqual([{ from: 6, to: 9, box: { x: 0.35, y: 1.2, w: 0.75, h: 0.3 } }]);
  });

  it('deja escribir varias hitboxes a mano', () => {
    const a = ataque({
      startup: 5,
      active: 6,
      recovery: 12,
      damage: 8,
      pushback: 1,
      hitstun: 16,
      blockstun: 10,
      hitboxes: [
        { from: 5, to: 7, box: { x: 0.3, y: 0.4, w: 0.8, h: 0.3 } },
        { from: 8, to: 10, box: { x: 0.3, y: 1.4, w: 0.8, h: 0.3 } },
      ],
    });
    expect(a.hitboxes).toHaveLength(2);
    expect(a.hitboxes[1]?.box.y).toBe(1.4);
  });
});

describe('validarFicha', () => {
  it('acepta una ficha bien completa', () => {
    expect(validarFicha(base())).toEqual([]);
  });

  it('acepta una ficha de 5 en todas las esquinas de la escala de stats', () => {
    expect(validarFicha({ ...base(), stats: { velocidad: 1, fuerza: 10, aguante: 1 } })).toEqual(
      [],
    );
  });

  it('rechaza stats fuera de la escala 1-10', () => {
    const f = { ...base(), stats: { velocidad: 0, fuerza: 11, aguante: 5 } };
    const errores = validarFicha(f);
    expect(errores.length).toBeGreaterThanOrEqual(2);
    expect(hayError(errores, 'velocidad')).toBe(true);
    expect(hayError(errores, 'fuerza')).toBe(true);
  });

  it('rechaza stats no enteras', () => {
    expect(
      hayError(
        validarFicha({ ...base(), stats: { velocidad: 7.5, fuerza: 5, aguante: 5 } }),
        'velocidad',
      ),
    ).toBe(true);
  });

  it('rechaza una ranura de ataque que falta', () => {
    const f = base();
    delete (f.ataques as Partial<Record<AttackSlot, AttackData>>).grab;
    expect(hayError(validarFicha(f), 'grab')).toBe(true);
  });

  it('cubre las ocho ranuras del motor', () => {
    expect(RANURAS).toEqual([
      'punch_light',
      'punch_heavy',
      'kick_light',
      'kick_heavy',
      'crouch_punch',
      'crouch_kick',
      'grab',
      'special',
    ]);
  });

  it('rechaza hitboxes afuera de la fase activa', () => {
    const f = base();
    f.ataques.punch_light = ataque({
      startup: 5,
      active: 4,
      recovery: 9,
      damage: 5,
      pushback: 0.4,
      hitstun: 12,
      blockstun: 8,
      // arranca en el startup: afuera de la fase activa
      hitbox: { x: 0.35, y: 1.25, w: 0.7, h: 0.3 },
      hitboxes: [{ from: 2, to: 4, box: { x: 0.35, y: 1.25, w: 0.7, h: 0.3 } }],
    });
    expect(hayError(validarFicha(f), 'punch_light')).toBe(true);

    const g = base();
    // se estira más allá del último tick activo (5..8)
    g.ataques.kick_light = ataque({
      startup: 7,
      active: 4,
      recovery: 11,
      damage: 7,
      pushback: 0.8,
      hitstun: 14,
      blockstun: 9,
      hitboxes: [{ from: 7, to: 12, box: { x: 0.4, y: 0.9, w: 0.85, h: 0.35 } }],
    });
    expect(hayError(validarFicha(g), 'kick_light')).toBe(true);
  });

  it('rechaza un ataque sin fase activa', () => {
    const f = base();
    f.ataques.punch_light = {
      ...f.ataques.punch_light,
      frames: { startup: 4, active: 0, recovery: 8 },
    };
    expect(hayError(validarFicha(f), 'punch_light')).toBe(true);
  });

  it('rechaza daño cero o negativo', () => {
    const f = base();
    f.ataques.kick_heavy = { ...f.ataques.kick_heavy, damage: 0 };
    expect(hayError(validarFicha(f), 'kick_heavy', 'daño')).toBe(true);
  });

  it('respeta la regla de diseño: el golpe fuerte es más lento, pega más y castiga más', () => {
    const f = base();
    f.ataques.punch_heavy = {
      ...f.ataques.punch_heavy,
      frames: { startup: 2, active: 5, recovery: 17 },
      damage: 3,
      pushback: 0.1,
      blockstun: 1,
    };
    const errores = validarFicha(f);
    expect(hayError(errores, 'punch_heavy', 'punch_light')).toBe(true);
  });

  it('no exige nada del especial aunque sea fuerte', () => {
    expect(validarFicha(base())).toEqual([]);
  });

  it('rechaza colores que no son hex', () => {
    const f = { ...base(), colores: { ...base().colores, primario: 'orange', piel: '#12G45K' } };
    const errores = validarFicha(f);
    expect(hayError(errores, 'primario')).toBe(true);
    expect(hayError(errores, 'piel')).toBe(true);
  });

  it('rechaza un id que no es nombre de carpeta', () => {
    expect(hayError(validarFicha({ ...base(), id: 'Darian' }), 'id')).toBe(true);
    expect(hayError(validarFicha({ ...base(), id: 'ezequiel_2' }), 'id')).toBe(true);
    expect(hayError(validarFicha({ ...base(), id: 'drÍan' }), 'id')).toBe(true);
  });

  it('avisa cuando el id no coincide con la carpeta', () => {
    const errores = validarFicha(base(), { carpeta: 'ezequiel' });
    expect(hayError(errores, 'ezequiel', 'darian')).toBe(true);
  });

  it('no repite el error de id cuando coincide con la carpeta', () => {
    expect(validarFicha(base(), { carpeta: 'darian' })).toEqual([]);
  });

  it('exige nombre, rol y texto de final', () => {
    const f = { ...base(), nombre: '  ', rol: '', final: { texto: '' } };
    expect(validarFicha(f).length).toBeGreaterThanOrEqual(3);
  });

  it('exige que las animaciones del X-ray sean xray_*', () => {
    const f = { ...base(), xray: { ...base().xray, animaciones: ['xray_grab', 'grab'] } };
    expect(hayError(validarFicha(f), 'grab')).toBe(true);
  });

  it('exige frases; el daño del X-ray es opcional y se ignora (el motor hace 30%)', () => {
    const f = {
      ...base(),
      xray: { ...base().xray, daño: 0 },
      frases: { ...base().frases, victoria: [] },
    };
    const errores = validarFicha(f);
    expect(hayError(errores, 'xray')).toBe(false);
    expect(hayError(errores, 'victoria')).toBe(true);
    const sinDaño = { ...base().xray };
    delete sinDaño.daño;
    expect(validarFicha({ ...base(), xray: sinDaño })).toEqual([]);
  });

  it('el fuerte tiene que tener más recovery que el liviano', () => {
    const f = base();
    f.ataques.kick_heavy = {
      ...f.ataques.kick_heavy,
      frames: { ...f.ataques.kick_heavy.frames, recovery: f.ataques.kick_light.frames.recovery },
    };
    const errores = validarFicha(f);
    expect(hayError(errores, 'kick_heavy', 'recovery')).toBe(true);
  });

  it('valida las ranuras de las cadenas', () => {
    const f = { ...base(), cadenas: { punch_light: ['kick_light', 'patada_voladora'] } };
    expect(hayError(validarFicha(f as Ficha), 'cadenas', 'patada_voladora')).toBe(true);
    expect(validarFicha({ ...base(), cadenas: { punch_heavy: ['punch_light'] } })).toEqual([]);
  });

  it('valida los datos del especial cuando la ficha los trae', () => {
    const f = base();
    f.especial = { ...f.especial, datos: { ...f.ataques.special, damage: 0 } };
    expect(hayError(validarFicha(f), 'especial')).toBe(true);
  });
});

describe('definirFicha', () => {
  it('devuelve la misma ficha si es válida', () => {
    const f = base();
    expect(definirFicha(f)).toBe(f);
  });

  it('tira un error legible con todas las problemas de la ficha', () => {
    const f = { ...base(), stats: { velocidad: 20, fuerza: 5, aguante: 5 } };
    expect(() => definirFicha(f, { carpeta: 'darian' })).toThrowError(/velocidad/);
  });
});

describe('ataqueDelEspecial', () => {
  it('usa los datos propios si la ficha los definió', () => {
    const f = base();
    const datos = ataque({
      startup: 3,
      active: 3,
      recovery: 7,
      damage: 3,
      pushback: 0.2,
      hitstun: 10,
      blockstun: 6,
      hitbox: { x: 0.3, y: 1.2, w: 0.6, h: 0.3 },
    });
    f.especial = { ...f.especial, datos };
    expect(ataqueDelEspecial(f)).toBe(datos);
  });

  it('si no, toma el ataque de la ranura que dice el especial', () => {
    const f = base();
    f.especial = { ...f.especial, ranura: 'grab' };
    expect(ataqueDelEspecial(f)).toBe(f.ataques.grab);
  });
});

/**
 * S7 (issue #5) sobre los personajes reales: el fuerte tiene más startup, daño, empuje y
 * recovery que su liviano, y queda castigable en bloqueo mientras el liviano no.
 */
describe('S7: fuerte vs liviano en las fichas reales', () => {
  const pares = [
    ['punch_heavy', 'punch_light'],
    ['kick_heavy', 'kick_light'],
  ] as const;
  for (const id of ['thiago', 'juan']) {
    const ficha = obtenerPersonaje(id)!;
    const luchador = fichaAFighter(ficha);
    for (const [fuerte, liviano] of pares) {
      it(`${id}: ${fuerte} supera a ${liviano} en startup, daño, empuje y recovery`, () => {
        const h = luchador.attacks[fuerte];
        const l = luchador.attacks[liviano];
        expect(h.frames.startup).toBeGreaterThan(l.frames.startup);
        expect(h.damage).toBeGreaterThan(l.damage);
        expect(h.pushback).toBeGreaterThan(l.pushback);
        expect(h.frames.recovery).toBeGreaterThan(l.frames.recovery);
        expect(blockAdvantage(h)).toBeLessThan(blockAdvantage(l));
        expect(isPunishableOnBlock(l)).toBe(false);
      });
    }
  }

  it('los fuertes reales son castigables en bloqueo', () => {
    const noCastigables: string[] = [];
    for (const id of ['thiago', 'juan']) {
      const luchador = fichaAFighter(obtenerPersonaje(id)!);
      for (const [fuerte] of pares) {
        if (!isPunishableOnBlock(luchador.attacks[fuerte])) noCastigables.push(`${id}.${fuerte}`);
      }
    }
    expect(noCastigables).toEqual([]);
  });
});

describe('fichaAFighter', () => {
  it('pasa los stats a las claves del motor', () => {
    const luchador = fichaAFighter(base());
    expect(luchador.id).toBe('darian');
    expect(luchador.stats).toEqual({ speed: 6, strength: 7, stamina: 5 });
  });

  it('pasa las cadenas propias al motor solo si la ficha las trae', () => {
    expect(fichaAFighter(base()).chains).toBeUndefined();
    const cadenas = { punch_heavy: ['punch_light'] } as const;
    expect(fichaAFighter({ ...base(), cadenas }).chains).toEqual(cadenas);
  });

  it('pasa los ataques tal cual, en las ocho ranuras', () => {
    const f = base();
    const luchador = fichaAFighter(f);
    for (const ranura of RANURAS) {
      expect(luchador.attacks[ranura]).toBe(f.ataques[ranura]);
    }
  });
});

describe('especial.entrada (issue #7)', () => {
  it('fichaAFighter pasa la secuencia al motor como specialInput', () => {
    const f = base();
    f.especial = { ...f.especial, entrada: { motion: ['down', 'forward'], button: 'punch' } };
    expect(fichaAFighter(f).specialInput).toEqual({ motion: ['down', 'forward'], button: 'punch' });
    expect(fichaAFighter(base()).specialInput).toBeUndefined();
  });

  it('especial.pose: acepta embestida/barrida/patada y rechaza otras', () => {
    const f = base();
    f.especial = { ...f.especial, pose: 'embestida' };
    expect(hayError(validarFicha(f), 'pose')).toBe(false);
    f.especial = { ...f.especial, pose: 'voladora' as never };
    expect(hayError(validarFicha(f), 'especial.pose', 'voladora')).toBe(true);
    expect(obtenerPersonaje('thiago')!.especial.pose).toBe('embestida');
    expect(obtenerPersonaje('juan')!.especial.pose).toBe('barrida');
  });

  it('valida direcciones y botón de la entrada', () => {
    const f = base();
    f.especial = { ...f.especial, entrada: { motion: [], button: 'punch' } };
    expect(hayError(validarFicha(f), 'entrada')).toBe(true);
    const g = base();
    g.especial = {
      ...g.especial,
      entrada: { motion: ['down', 'diagonal' as never], button: 'pata' as never },
    };
    const errores = validarFicha(g);
    expect(hayError(errores, 'entrada', 'diagonal')).toBe(true);
    expect(hayError(errores, 'entrada', 'pata')).toBe(true);
  });

  it('ataque() pasa el avance (advance) al frame data', () => {
    const a = ataque({
      startup: 5,
      active: 3,
      recovery: 9,
      damage: 5,
      pushback: 0.5,
      hitstun: 10,
      blockstun: 8,
      advance: 0.08,
      hitbox: { x: 0, y: 0, w: 1, h: 1 },
    });
    expect(a.advance).toBe(0.08);
  });

  it('Thiago: embestida ↓ → + puño que avanza, tira y es castigable; Juan: barrida baja ↓ → + patada', () => {
    const thiago = obtenerPersonaje('thiago')!;
    const juan = obtenerPersonaje('juan')!;
    expect(thiago.especial.entrada).toEqual({ motion: ['down', 'forward'], button: 'punch' });
    expect(juan.especial.entrada).toEqual({ motion: ['down', 'forward'], button: 'kick' });
    const embestida = ataqueDelEspecial(thiago);
    expect(embestida.advance).toBeGreaterThan(0);
    expect(embestida.knockdown).toBe(true);
    expect(isPunishableOnBlock(embestida)).toBe(true);
    const barrida = ataqueDelEspecial(juan);
    expect(barrida.level).toBe('low');
    expect(barrida.knockdown).toBe(true);
    expect(barrida.advance).toBeGreaterThan(0);
    expect(barrida.frames.startup).toBeLessThan(embestida.frames.startup);
  });
});

describe('guiones de cinemática (issues #30 y #31)', () => {
  const conGuion = (guion: Guion): Ficha => ({ ...base(), final: { ...base().final, guion } });
  const valido = (): Guion => ({
    duracion: 120,
    invitados: ['esmeralda'],
    pasos: [
      { desde: 0, actor: 'yo', pose: 'point', linea: { texto: '¡Tomá!' }, duracion: 60 },
      { desde: 60, actor: 'esmeralda', visible: true, mover: { a: { x: -1 }, caminando: true } },
      { desde: 90, utileria: { id: 'lata', tipo: 'cerveza', accion: 'aparecer', de: 'yo' } },
      { desde: 100, golpe: { peso: 8, hueso: 'craneo' }, efectos: ['flash'], duracion: 20 },
    ],
  });

  it('un guion bien armado no da errores, en el final y en el xray', () => {
    expect(validarFicha(conGuion(valido()))).toEqual([]);
    const f = base();
    expect(validarFicha({ ...f, xray: { ...f.xray, guion: valido() } })).toEqual([]);
  });

  it('rechaza duración inválida y pasos fuera de la duración', () => {
    const e1 = validarFicha(conGuion({ ...valido(), duracion: 0 }));
    expect(hayError(e1, 'final.guion', 'duración')).toBe(true);
    const e2 = validarFicha(
      conGuion({ ...valido(), pasos: [{ desde: 100, duracion: 30, pose: 'win' }] }),
    );
    expect(hayError(e2, 'final.guion', 'paso 1', 'se pasa')).toBe(true);
    const e3 = validarFicha(conGuion({ ...valido(), pasos: [{ desde: -1, pose: 'win' }] }));
    expect(hayError(e3, 'paso 1', 'desde')).toBe(true);
  });

  it('rechaza actores desconocidos (no yo, rival ni invitado)', () => {
    const e = validarFicha(
      conGuion({
        ...valido(),
        pasos: [{ desde: 0, actor: 'pollo', linea: { texto: 'hola', quien: 'darian2' } }],
      }),
    );
    expect(hayError(e, 'actor desconocido', 'pollo')).toBe(true);
    expect(hayError(e, 'actor desconocido', 'darian2')).toBe(true);
  });

  it('rechaza textos vacíos, utilería sin id o tipo y golpes sin peso', () => {
    const e = validarFicha(
      conGuion({
        ...valido(),
        pasos: [
          { desde: 0, linea: { texto: '  ' } },
          { desde: 1, utileria: { id: '', accion: 'aparecer' } },
          { desde: 2, golpe: { peso: 0, hueso: 'craneo' } },
          { desde: 3, golpe: { peso: 3, hueso: 'rodilla' as 'craneo' } },
        ],
      }),
    );
    expect(hayError(e, 'paso 1', 'texto vacío')).toBe(true);
    expect(hayError(e, 'paso 2', 'utilería', 'id')).toBe(true);
    expect(hayError(e, 'paso 2', 'utilería', 'tipo')).toBe(true);
    expect(hayError(e, 'paso 3', 'peso')).toBe(true);
    expect(hayError(e, 'paso 4', 'hueso')).toBe(true);
  });

  it('S16: el final de Thiago es un guion válido con las frases exactas y la cerveza', () => {
    const t = obtenerPersonaje('thiago')!;
    const g = t.final.guion!;
    expect(g).toBeDefined();
    expect(validarFicha(t)).toEqual([]);
    const textos = g.pasos.flatMap((p) => (p.linea ? [p.linea.texto] : []));
    expect(textos).toEqual([
      '¡Tomá, para que dejes de joder, asmático!',
      '¡Ahhh! Ahora voy por unas trans.',
    ]);
    expect(g.pasos.some((p) => p.pose === 'point')).toBe(true);
    expect(g.pasos.some((p) => p.utileria?.tipo === 'cerveza')).toBe(true);
    expect(g.pasos.some((p) => p.pose === 'drink')).toBe(true);
    expect(g.pasos.some((p) => (p.actor ?? 'yo') === 'yo' && p.mover?.caminando)).toBe(true);
  });

  it('S17: el final de Juan trae a Esmeralda, con la frase exacta, abrazo y salida juntos', () => {
    const j = obtenerPersonaje('juan')!;
    const g = j.final.guion!;
    expect(validarFicha(j)).toEqual([]);
    expect(g.invitados).toContain('esmeralda');
    const textos = g.pasos.flatMap((p) => (p.linea ? [p.linea.texto] : []));
    expect(textos).toEqual([
      '¡Tomá, gato de leche! Nadie se mete con mi Linux ni con mi boliviana.',
    ]);
    const esme = g.pasos.filter((p) => p.actor === 'esmeralda');
    expect(esme.some((p) => p.pose === 'wave')).toBe(true);
    expect(esme.some((p) => p.pose === 'hug')).toBe(true);
    expect(esme.filter((p) => p.mover?.caminando).length).toBeGreaterThanOrEqual(2);
  });
});

describe('X-ray: guion de la ficha → guion del motor (issue #30)', () => {
  it('fichaAFighter deriva length y hits { tick, weight } de los pasos con golpe', () => {
    const f = base();
    const guion: Guion = {
      duracion: 200,
      pasos: [
        { desde: 0, pose: 'stand' },
        { desde: 150, golpe: { peso: 14, hueso: 'craneo' } },
        { desde: 40, golpe: { peso: 8, hueso: 'costillas' } },
      ],
    };
    expect(fichaAFighter({ ...f, xray: { ...f.xray, guion } }).xray).toEqual({
      length: 200,
      hits: [
        { tick: 40, weight: 8 },
        { tick: 150, weight: 14 },
      ],
    });
  });

  it('sin guion de X-ray no manda xray al motor (usa el genérico)', () => {
    expect(fichaAFighter(base()).xray).toBeUndefined();
  });
});

describe('guion: los campos de cámara y movimiento también se validan', () => {
  it('avisa por un ritmo, un impacto o un objeto de cámara que no existen', () => {
    const errores: string[] = [];
    validarGuion(
      'prueba',
      {
        duracion: 60,
        pasos: [
          { desde: 0, ritmo: 'volando' as never },
          { desde: 0, impacto: { en: { x: 0 }, tipo: 'rayo' as never } },
          { desde: 0, camara: { objeto: 'barril', pos: [0, 0, 1] } },
          {
            desde: 0,
            utileria: { id: 'x', accion: 'mover', en: { x: 0 }, salida: { desde: 'nadie' } },
          },
        ],
      },
      errores,
    );
    expect(errores.join('\n')).toMatch(/volando/);
    expect(errores.join('\n')).toMatch(/rayo/);
    expect(errores.join('\n')).toMatch(/barril/);
    expect(errores.join('\n')).toMatch(/nadie/);
  });
});

describe('S8/S9: guiones de X-ray de Thiago y Juan', () => {
  const golpes = (g: Guion) =>
    [...g.pasos].sort((a, b) => a.desde - b.desde).filter((p) => p.golpe);
  const suma = (g: Guion) => golpes(g).reduce((s, p) => s + p.golpe!.peso, 0);

  it('S8 Thiago: gancho de derecha y de izquierda (8 + 8), al piso, barril tomado y barrilazo (14)', () => {
    const t = obtenerPersonaje('thiago')!;
    const g = t.xray.guion!;
    expect(validarFicha(t)).toEqual([]);
    expect(g.duracion).toBeGreaterThanOrEqual(420);
    expect(g.duracion).toBeLessThanOrEqual(600);
    expect(golpes(g).map((p) => [p.golpe!.peso, p.golpe!.hueso])).toEqual([
      [8, 'craneo'],
      [8, 'craneo'],
      [14, 'craneo'],
    ]);
    expect(suma(g)).toBe(30);
    const [g1, g2, g3] = golpes(g);
    const desde = (f: (p: Guion['pasos'][number]) => boolean) => g.pasos.find(f)?.desde ?? Infinity;
    const rival = (pose: string) => desde((p) => p.actor === 'rival' && p.pose === pose);
    // Con la derecha casi se cae, se repone, y con la izquierda va al piso.
    expect(g1!.desde - desde((p) => p.pose === 'gancho_der')).toBeLessThanOrEqual(6);
    expect(rival('casi_cae')).toBeGreaterThan(g1!.desde);
    expect(rival('reponerse')).toBeGreaterThan(rival('casi_cae'));
    expect(g2!.desde).toBeGreaterThan(rival('reponerse'));
    expect(g2!.desde - desde((p) => p.pose === 'gancho_izq')).toBeLessThanOrEqual(6);
    const piso = rival('ko_seco');
    const barril = desde((p) => p.utileria?.tipo === 'barril' && p.utileria.accion === 'aparecer');
    const trago = desde((p) => p.pose === 'tomar_barril');
    const gotas = desde((p) => p.utileria?.tipo === 'gotas_cerveza');
    const baja = desde((p) => p.pose === 'martillo');
    const rompe = desde((p) => p.utileria?.id === 'barril' && p.utileria.accion === 'romper');
    expect(g2!.desde).toBeLessThan(piso);
    expect(piso).toBeLessThan(barril);
    expect(barril).toBeLessThan(trago);
    expect(gotas).toBeGreaterThanOrEqual(trago);
    expect(baja).toBeGreaterThan(gotas);
    expect(rompe).toBe(g3!.desde);
    expect(rompe - baja).toBeLessThanOrEqual(16);
    // No lo tira: lo tiene en las manos hasta que pega, de arriba hacia abajo y sin dar vueltas.
    const barriles = g.pasos.filter((p) => p.utileria?.id === 'barril' && p.desde >= trago + 60);
    expect(barriles.some((p) => p.utileria!.accion === 'mover')).toBe(false);
    barriles.forEach((p) => expect(Math.abs(p.utileria!.giro ?? 0)).toBeLessThanOrEqual(30));
    const antes = evaluarGuion(g, rompe - 1, { rival: { x: 1.2 } });
    expect(antes.utileria.find((u) => u.id === 'barril')).toMatchObject({ mano: 'yo' });
    // Y está parado al lado del que quedó en el piso.
    const { yo, rival: caido } = antes.actores;
    expect(Math.hypot(yo!.x - caido!.x, yo!.z - caido!.z)).toBeLessThan(1);
    // Los tres golpes sacuden la oficina, y el barrilazo más que ninguno.
    const ondas = g.pasos.filter((p) => p.impacto?.onda).map((p) => [p.desde, p.impacto!.onda!]);
    expect(ondas.map(([d]) => d)).toEqual([g1!.desde, g2!.desde, g3!.desde]);
    expect(ondas[0]![1]).toBeLessThan(ondas[1]![1]!);
    expect(ondas[1]![1]).toBeLessThan(ondas[2]![1]!);
    expect(t.xray.descripcion).not.toMatch(/cabezazo/);
  });

  it('S8 Thiago: el gancho de derecha lo tira para su izquierda y el de izquierda para su derecha', () => {
    const g = obtenerPersonaje('thiago')!.xray.guion!;
    const [g1, g2] = golpes(g);
    for (const lado of [1, -1] as const) {
      // Positivo = a la derecha de Thiago, mire para donde mire.
      const lat = (tick: number) => {
        const e = evaluarGuion(g, tick, { rival: { x: 1.2 } }, lado);
        return (e.actores.rival!.z - e.actores.yo!.z) * lado;
      };
      expect(lat(g1!.desde + 60) - lat(g1!.desde)).toBeLessThan(-0.8);
      expect(lat(g2!.desde + 50) - lat(g2!.desde)).toBeGreaterThan(0.6);
    }
  });

  it('S9 Juan: setenta y pico de piñas rapidísimas que no sacan casi nada, y la bolsa de papas', () => {
    const j = obtenerPersonaje('juan')!;
    const g = j.xray.guion!;
    expect(validarFicha(j)).toEqual([]);
    expect(g.duracion).toBeGreaterThanOrEqual(420);
    expect(g.duracion).toBeLessThanOrEqual(600);
    const pinas = g.pasos.filter((p) => p.pose?.startsWith('pina_'));
    expect(pinas.length).toBeGreaterThanOrEqual(70);
    const mano = (p: Guion['pasos'][number]) => p.pose!.split('_')[1];
    const primera = pinas[0]!.desde;
    const ultima = pinas[pinas.length - 1]!.desde;
    // Más de quince por segundo.
    expect(pinas.length / ((ultima - primera) / 60)).toBeGreaterThan(15);
    pinas.slice(1, -1).forEach((p, i) => expect(mano(p)).not.toBe(mano(pinas[i]!)));
    // Cada piña tiene su chispazo.
    expect(g.pasos.filter((p) => p.impacto && p.desde <= ultima + 2)).toHaveLength(pinas.length);
    // El chiste: todas juntas sacan 1 de 30 y no rompen ningún hueso; la bolsa saca el resto.
    const [todas, craneo] = golpes(g);
    expect(golpes(g)).toHaveLength(2);
    expect(todas!.golpe).toMatchObject({ peso: 1, hueso: 'ninguno' });
    expect(craneo!.golpe).toMatchObject({ peso: 29, hueso: 'craneo' });
    expect(suma(g)).toBe(30);
    const bolsa = g.pasos.find((p) => p.utileria?.tipo === 'bolsa_papas');
    expect(bolsa!.desde).toBeGreaterThan(ultima);
    expect(
      g.pasos.some(
        (p) =>
          p.utileria?.id === bolsa!.utileria!.id &&
          p.utileria.accion === 'romper' &&
          p.desde === craneo!.desde,
      ),
    ).toBe(true);
  });

  it('S9 Juan: durante las piñas la cámara da la vuelta entera alrededor de los dos', () => {
    const g = obtenerPersonaje('juan')!.xray.guion!;
    const ultima = g.pasos.filter((p) => p.pose?.startsWith('pina_')).at(-1)!.desde;
    const cuadrantes = new Set<string>();
    let giro = 0;
    let antes: number | null = null;
    for (let t = 0; t <= ultima + 18; t++) {
      const e = evaluarGuion(g, t, { rival: { x: 1.2 } });
      const medio = (e.actores.yo!.x + e.actores.rival!.x) / 2;
      const [x, , z] = e.camara.pos;
      const a = Math.atan2(x - medio, z);
      if (antes !== null) giro += Math.atan2(Math.sin(a - antes), Math.cos(a - antes));
      antes = a;
      cuadrantes.add(`${x > medio}${z > 0}`);
    }
    expect(cuadrantes.size).toBe(4);
    expect(giro).toBeGreaterThan(Math.PI * 1.95);
  });

  it('los dos X-ray sacan el mismo porcentaje de vida, le peguen a quien le peguen', async () => {
    const { createMatch, step } = await import('../engine/match');
    const { NEUTRAL_INPUT } = await import('../engine/types');
    const ki = { ...NEUTRAL_INPUT, punchHeavy: true, kickHeavy: true };
    const porcentaje = (id: string, otro: string) => {
      const def = {
        p1: fichaAFighter(obtenerPersonaje(id)!),
        p2: fichaAFighter(obtenerPersonaje(otro)!),
      };
      let s = createMatch(def, { startDistance: 1, initialMeter: 1 });
      const vida = s.p2.health;
      s = step(s, ki, NEUTRAL_INPUT);
      while (s.cinematic) s = step(s, NEUTRAL_INPUT, NEUTRAL_INPUT);
      return (vida - s.p2.health) / s.p2.maxHealth;
    };
    for (const otro of ['juan', 'thiago']) {
      expect(porcentaje('juan', otro)).toBe(porcentaje('thiago', otro));
      expect(porcentaje('juan', otro)).toBeCloseTo(0.3, 2);
    }
  });

  it('las cinemáticas entran con la cámara puesta, sin barrer desde la pelea', () => {
    for (const id of ['juan', 'thiago']) {
      const g = obtenerPersonaje(id)!.xray.guion!;
      expect(evaluarGuion(g, 0).camara.rapidez).toBeGreaterThanOrEqual(100);
    }
  });

  for (const [id, otro] of [
    ['thiago', 'juan'],
    ['juan', 'thiago'],
  ] as const) {
    it(`${id}: una pelea real con X-ray emite xray_strike en los ticks del guion y suma 30%`, async () => {
      const { createMatch, step } = await import('../engine/match');
      const { NEUTRAL_INPUT } = await import('../engine/types');
      const yo = obtenerPersonaje(id)!;
      const def = { p1: fichaAFighter(yo), p2: fichaAFighter(obtenerPersonaje(otro)!) };
      let s = createMatch(def, { startDistance: 1, initialMeter: 1 });
      const vida0 = s.p2.health;
      const ki = { ...NEUTRAL_INPUT, punchHeavy: true, kickHeavy: true };
      s = step(s, ki, NEUTRAL_INPUT);
      expect(s.events.map((e) => e.type)).toContain('xray_start');
      const ticks: number[] = [];
      let total = 0;
      let fin = false;
      for (let i = 0; i < 1000 && !fin; i++) {
        const c = s.cinematic?.tick;
        s = step(s, NEUTRAL_INPUT, NEUTRAL_INPUT);
        for (const e of s.events) {
          if (e.type === 'xray_strike') {
            ticks.push(c!);
            total += e.damage ?? 0;
          }
          if (e.type === 'xray_end') fin = true;
        }
      }
      expect(fin).toBe(true);
      expect(ticks).toEqual(def.p1.xray!.hits.map((h) => h.tick));
      expect(total).toBe(Math.round(s.p2.maxHealth * 0.3));
      expect(vida0 - s.p2.health).toBe(total);
    });
  }
});

describe('especiales extra (botella de Thiago, S4/D1)', () => {
  const botella = () => ({
    id: 'botella',
    nombre: 'Botellazo',
    descripcion: 'La revolea.',
    entrada: { motion: ['down', 'back'] as const, button: 'punch' as const },
    datos: ataque({
      startup: 14,
      active: 2,
      recovery: 20,
      damage: 8,
      pushback: 0,
      hitstun: 0,
      blockstun: 0,
    }),
    pose: 'lanzar' as const,
    proyectil: { tipo: 'botella', mancha: 'cerveza' as const },
  });

  it('fichaAFighter los pasa al motor como extraSpecials (con el proyectil)', () => {
    const f = base();
    f.especiales = [botella()];
    expect(validarFicha(f)).toEqual([]);
    const d = fichaAFighter(f);
    expect(d.extraSpecials).toHaveLength(1);
    expect(d.extraSpecials![0]).toMatchObject({
      id: 'botella',
      input: { motion: ['down', 'back'], button: 'punch' },
      projectile: { kind: 'botella', hazard: 'cerveza' },
    });
    expect(d.extraSpecials![0]!.attack.frames.startup).toBe(14);
    expect(fichaAFighter(base()).extraSpecials).toBeUndefined();
  });

  it('valida id, entrada, datos, pose y que no choque con otro especial', () => {
    const f = base();
    f.especial = { ...f.especial, entrada: { motion: ['down', 'back'], button: 'punch' } };
    f.especiales = [
      botella(),
      { ...botella(), id: 'botella' },
      { ...botella(), id: 'special', entrada: { motion: ['up'], button: 'kick' } },
      {
        ...botella(),
        id: 'raro',
        entrada: { motion: [], button: 'punch' },
        pose: 'vuela' as never,
      },
      {
        ...botella(),
        id: 'sincaja',
        entrada: { motion: ['back'], button: 'kick' },
        proyectil: undefined,
      },
    ];
    const e = validarFicha(f);
    expect(hayError(e, 'especiales.botella', 'choca')).toBe(true);
    expect(hayError(e, 'especiales.botella', 'repetido')).toBe(true);
    expect(hayError(e, 'especiales.special', 'id')).toBe(true);
    expect(hayError(e, 'especiales.raro.entrada')).toBe(true);
    expect(hayError(e, 'especiales.raro.pose', 'vuela')).toBe(true);
    // Sin proyectil necesita hitbox (pega con el cuerpo).
    expect(hayError(e, 'especiales.sincaja', 'hitbox')).toBe(true);
  });

  it('Thiago trae la botella con ↓ ← + puño, startup 14, recovery 20', () => {
    const thiago = obtenerPersonaje('thiago')!;
    const b = thiago.especiales!.find((e) => e.id === 'botella')!;
    expect(b.entrada).toEqual({ motion: ['down', 'back'], button: 'punch' });
    expect(b.datos.frames).toMatchObject({ startup: 14, recovery: 20 });
    expect(b.proyectil).toEqual({ tipo: 'botella', mancha: 'cerveza' });
    expect(b.pose).toBe('lanzar');
  });
});
