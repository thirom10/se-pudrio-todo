import { describe, expect, it } from 'vitest';
import { armarGuion, largoDe, presentar, tomaEn } from './guion';
import { MINIS } from './juegos/registro';
import { elegirVoz, paraDecir } from './relator';

const gente = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ nombre: `J${i}`, cpu: i >= 3 }));

describe('la cinemática', () => {
  it('muestra el mapa, la cara de cada uno y las reglas, sin huecos ni eternizarse', () => {
    for (const mini of MINIS)
      for (const n of [2, 8]) {
        const guion = armarGuion(mini, gente(n), false);
        expect(guion[0]!.plano).toBe('mapa');
        expect(guion.filter((x) => x.plano === 'cara').map((x) => x.quien)).toEqual(
          Array.from({ length: n }, (_, i) => i),
        );
        expect(guion.filter((x) => x.plano === 'juego').map((x) => x.texto)).toEqual(mini.como);
        guion.slice(1).forEach((x, k) => expect(x.desde).toBeCloseTo(guion[k]!.hasta));
        expect(largoDe(guion)).toBeLessThan(35);
        guion.forEach((x, k) => expect(tomaEn(guion, (x.desde + x.hasta) / 2)).toBe(k));
      }
  });
  it('si ya se explicó, solo lo presenta, y avisa la última ronda', () => {
    const guion = armarGuion(MINIS[0]!, gente(4), true, '¡Última ronda, vale doble!');
    expect(guion).toHaveLength(1);
    expect(guion[0]!.texto).toContain('vale doble');
  });
  it('nombra a las personas y cuenta a los de la compu', () => {
    expect(presentar(gente(2))).toBe('Juegan J0 y J1.');
    expect(presentar(gente(4))).toBe('Juegan J0, J1, J2 y uno de la compu.');
    expect(presentar(gente(8))).toBe('Juegan J0, J1, J2 y 5 de la compu.');
  });
});

describe('el relator', () => {
  it('no deletrea los botones y prefiere el acento de acá', () => {
    expect(paraDecir('PATEAR: la pelota sale')).toBe('Patear: la pelota sale');
    const voces = [{ lang: 'en-US' }, { lang: 'es-ES' }, { lang: 'es_MX' }];
    expect(elegirVoz(voces)?.lang).toBe('es_MX');
    expect(elegirVoz([...voces, { lang: 'es-AR' }])?.lang).toBe('es-AR');
    expect(elegirVoz([{ lang: 'en-US' }])).toBeUndefined();
  });
});
