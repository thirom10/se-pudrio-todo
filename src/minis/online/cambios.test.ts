import { describe, expect, it } from 'vitest';
import { QUIETO } from '../mando';
import { TODOS, miniDe } from '../juegos/registro';
import { aplicar, diferencia, fijar, volcar } from './cambios';
import type { Dato } from './cambios';

const viajar = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('lo que viaja de un estado', () => {
  it('da lo mismo con objetos y listas que cambian, crecen, se achican, aparecen y se van', () => {
    const casos: [Dato, Dato][] = [
      [{ a: 1 }, { a: 1 }],
      [{ a: 1, b: 2 }, { a: 1 }],
      [{ a: null }, { a: { x: [1, 2] } }],
      [{ a: { x: 1 } }, { a: null }],
      [{ a: [1, 2, 3] }, { a: [1, 5] }],
      [{ a: [] }, { a: [{ x: 1 }, { x: 2 }] }],
      [{ a: [{ x: 1 }] }, { a: { x: 1 } }],
      [{ a: { x: 1 } }, { a: [[1], [2]] }],
      [{ a: [[1, 2], [3]] }, { a: [[1, 2], [3, 4], []] }],
      [
        { a: 'hola', b: true },
        { a: '', b: false },
      ],
    ];
    for (const [a, b] of casos) {
      const antes = viajar(a);
      const d = diferencia(a, b);
      expect(aplicar(a, d === undefined ? undefined : viajar(d))).toEqual(b);
      expect(a).toEqual(antes);
    }
    expect(diferencia({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBeUndefined();
  });

  it('el estado de todos los mini juegos llega igual, saltando cuadros', () => {
    for (const id of TODOS) {
      const m = miniDe(id);
      const p = m.crear(6, 1234);
      let base = fijar(p);
      for (let t = 0; t < 900; t++) {
        m.avanzar(
          p,
          p.fase === 'fin'
            ? Array(6).fill(QUIETO)
            : Array.from({ length: 6 }, (_, i) => m.pilotear(p, i)),
        );
        if (t % 7) continue;
        const ahora = fijar(p);
        const d = diferencia(base, ahora);
        const llega = aplicar(base, d && viajar(d));
        expect(llega, `${id} en ${t}`).toEqual(ahora);
        base = llega;
      }
    }
  });

  it('para dibujar no se cambian los objetos: la escena que tenía uno ve lo nuevo', () => {
    const a = { gente: [{ x: 1 }, { x: 2 }], pelota: { x: 0 }, sobra: 1 };
    const [uno, pelota] = [a.gente[0], a.pelota];
    expect(volcar({ gente: [{ x: 5 }], pelota: { x: 9 } }, a)).toBe(a);
    expect(a).toEqual({ gente: [{ x: 5 }], pelota: { x: 9 } });
    expect(a.gente[0]).toBe(uno);
    expect(a.pelota).toBe(pelota);
  });
});
