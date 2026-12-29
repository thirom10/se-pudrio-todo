/** Las reglas de los que se juegan moviendo el celular o con la cámara. */
import { describe, expect, it } from 'vitest';
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import { CUENTA } from '../motor/tipos';
import type { Mini, Partida } from '../motor/tipos';
import { ENTREGAS, PASILLO, cafe } from './cafe/motor';
import { RONDAS, TIRA, color, pasando, pedido } from './color/motor';
import { FRANJA, PISTA, lanzamiento } from './lanzamiento/motor';
import { MINIMO, lata } from './lata/motor';

function pasar<P extends Partida & { gente: unknown[] }>(
  m: Mini<P>,
  p: P,
  ticks: number,
  que: (i: number) => Partial<Entrada> = () => ({}),
) {
  for (let t = 0; t < ticks && p.fase !== 'fin'; t++)
    m.avanzar(
      p,
      p.gente.map((_, i) => ({ ...QUIETO, ...que(i) })),
    );
}
const empezar = <P extends Partida & { gente: unknown[] }>(
  m: Mini<P>,
  n: number,
  semilla = 5,
): P => {
  const p = m.crear(n, semilla);
  pasar(m, p, CUENTA + 1);
  return p;
};

describe('llevá el café', () => {
  it('inclinado del todo se vuelca y vuelve a la máquina; plano y despacio, llega con algo', () => {
    const p = empezar(cafe, 2);
    pasar(cafe, p, 60 * 5, (i) => ({ a: true, x: i === 0 ? 1 : 0, y: i === 0 ? 1 : 0 }));
    expect(p.gente[0]!.x).toBeLessThan(p.gente[1]!.x - 3);
    expect(p.gente[1]!.cafe).toBeGreaterThan(0.2);
  });

  it('gana el que entrega los dos', () => {
    const p = empezar(cafe, 2);
    pasar(cafe, p, 60 * 70, (i) => (i === 1 ? cafe.pilotear(p, 1) : {}));
    expect(p.puestos).toEqual([2, 1]);
    expect(p.gente[1]!.entrego).toBe(ENTREGAS);
  });

  it('el que llegó le mueve la taza al que va más adelante', () => {
    const p = empezar(cafe, 3);
    Object.assign(p.gente[0]!, { x: PASILLO.meta - 0.01, entrego: ENTREGAS - 1 });
    p.gente[2]!.x = 0;
    pasar(cafe, p, 60, (i) => ({ a: i === 0 }));
    expect(p.gente[0]!.llego).not.toBeNull();
    const antes = p.gente[2]!.velX ** 2 + p.gente[2]!.velZ ** 2;
    pasar(cafe, p, 1, (i) => ({ tocoA: i === 0 }));
    expect(p.gente[2]!.velX ** 2 + p.gente[2]!.velZ ** 2).toBeGreaterThan(antes + 5);
  });
});

describe('sacudí la lata', () => {
  const agitar = (p: ReturnType<typeof lata.crear>, veces: number) => {
    const l = p.latas[0]!;
    for (let k = 0; k < veces; k++) {
      pasar(lata, p, 1, (i) => ({ tocoA: i === l.de }));
      pasar(lata, p, 7);
    }
  };

  it('no se puede pasar sin agitarla, y el que la agita de más obliga al que sigue', () => {
    const p = empezar(lata, 4);
    const l = p.latas[0]!;
    l.limite = 999;
    const primero = l.de;
    pasar(lata, p, 1, () => ({ tocoB: true }));
    expect(l.de).toBe(primero);
    agitar(p, 10);
    pasar(lata, p, 1, (i) => ({ tocoB: i === primero }));
    expect(l.de).toBe((primero + 1) % 4);
    expect(l.minimo).toBeGreaterThan(MINIMO.menos);
    expect(l.minimo).toBeLessThanOrEqual(MINIMO.mas);
  });

  it('al que le explota queda afuera, y desde afuera golpea la mesa una vez por lata', () => {
    const p = empezar(lata, 4);
    p.latas[0]!.limite = 0.5;
    const quien = p.latas[0]!.de;
    agitar(p, 1);
    expect(p.gente[quien]!.afuera).not.toBeNull();
    pasar(lata, p, 200);
    expect(p.latas).toHaveLength(1);
    p.latas[0]!.limite = 999;
    const antes = p.latas[0]!.presion;
    pasar(lata, p, 3, (i) => ({ tocoA: i === quien }));
    expect(p.latas[0]!.presion).toBe(antes + 3);
  });

  it('de a seis o más van dos latas, y nunca las dos en la misma mano', () => {
    const p = lata.crear(8, 31);
    while (p.fase !== 'fin') {
      pasar(lata, p, 1, (i) => lata.pilotear(p, i));
      expect(new Set(p.latas.map((l) => l.de)).size).toBe(p.latas.length);
    }
  });
});

describe('lanzamiento de teclado', () => {
  /** Tira con el gesto cuando la flecha está cerca de ese ángulo, y espera a que quede quieto. */
  const tirar = (fuerza: number, cuando: number) => {
    const p = empezar(lanzamiento, 2);
    p.franja = 99;
    p.gente[0]!.desfase = 0;
    pasar(lanzamiento, p, cuando);
    pasar(lanzamiento, p, 1, (i) => (i === 0 ? { x: fuerza, tocoB: true } : {}));
    while (p.gente[0]!.marca === null) pasar(lanzamiento, p, 1);
    return p.gente[0]!.marca;
  };

  it('con más fuerza va más lejos, y al medio más que para arriba; nunca se va de la pista', () => {
    expect(tirar(1, 40)).toBeGreaterThan(tirar(0.4, 40) + 3);
    expect(tirar(1, 40)).toBeGreaterThan(tirar(1, 82) + 3);
    expect(tirar(1, 40)).toBeLessThanOrEqual(PISTA.fin - PISTA.salida);
  });

  it('con el botón: se carga al mantenerlo y sale al soltarlo', () => {
    const p = empezar(lanzamiento, 2);
    pasar(lanzamiento, p, 40, (i) => ({ a: i === 0 }));
    expect(p.gente[0]!.teclado).toBeNull();
    pasar(lanzamiento, p, 1);
    expect(p.gente[0]!.teclado!.vx).toBeGreaterThan(0);
    expect(p.gente[1]!.teclado).toBeNull();
  });

  it('si pica en la franja dorada, suma', () => {
    const p = empezar(lanzamiento, 2);
    pasar(lanzamiento, p, 1, (i) => (i === 0 ? { x: 1, tocoB: true } : {}));
    const k = p.gente[0]!.teclado!;
    while (k.piques === 0) {
      p.franja = k.x;
      pasar(lanzamiento, p, 1);
    }
    while (p.gente[0]!.marca === null) pasar(lanzamiento, p, 1);
    expect(p.gente[0]!.marca).toBeCloseTo(k.x - PISTA.salida + FRANJA.suma, 0);
  });
});

describe('buscá el color', () => {
  const FOTO = 'data:image/jpeg;base64,AAAA';
  const buscando = (n: number) => {
    const p = empezar(color, n);
    while (p.momento !== 'busca') pasar(color, p, 1);
    return p;
  };

  it('el primero que lo muestra suma más; uno de otra ronda o sin cámara no vale', () => {
    const p = buscando(3);
    color.alCelular!(p, 1, { t: 'hallazgo', ronda: 0, foto: FOTO });
    expect(p.encontraron).toEqual([]);
    for (const i of [0, 1]) color.alCelular!(p, i, { t: 'accion', id: 'con-camara' });
    color.alCelular!(p, 1, { t: 'hallazgo', ronda: 1, foto: FOTO });
    expect(p.encontraron).toEqual([]);
    color.alCelular!(p, 1, { t: 'hallazgo', ronda: 0, foto: FOTO });
    color.alCelular!(p, 1, { t: 'hallazgo', ronda: 0, foto: FOTO });
    color.alCelular!(p, 0, { t: 'hallazgo', ronda: 0, foto: FOTO });
    expect(p.puntos).toEqual([2, 3, 0]);
  });

  it('el celular no sabe qué color es hasta que se empieza, y al final no queda ninguna foto', () => {
    const p = empezar(color, 2);
    expect(color.celular!(p, 0).extra).toMatchObject({ tipo: 'color', color: null });
    for (const i of [0, 1]) color.alCelular!(p, i, { t: 'accion', id: 'con-camara' });
    for (let r = 0; r < RONDAS; r++) {
      while (p.momento !== 'busca') pasar(color, p, 1);
      expect(color.celular!(p, 0).extra).toMatchObject({ color: pedido(p) });
      for (const i of [0, 1]) color.alCelular!(p, i, { t: 'hallazgo', ronda: r, foto: FOTO });
      pasar(color, p, 2);
      expect(p.gente[0]!.foto).toBe(FOTO);
    }
    while (p.fase !== 'fin') pasar(color, p, 1);
    expect(JSON.stringify(p)).not.toContain('data:image');
  });

  it('sin cámara se cazan los que pasan: el que no es, resta', () => {
    const p = buscando(2);
    const bien = () => pasando(p, 0) === pedido(p);
    const medio = () => p.lleva % TIRA.cada === 30;
    while (p.gente[0]!.van < 2)
      pasar(color, p, 1, (i) => ({ tocoA: i === 0 && bien() && medio() }));
    const van = p.gente[0]!.van;
    while (bien() || pasando(p, 0, Math.floor(p.lleva / TIRA.cada) - 1) === pedido(p) || !medio())
      pasar(color, p, 1);
    pasar(color, p, 1, (i) => ({ tocoA: i === 0 }));
    expect(p.gente[0]!.van).toBe(van - 1);
    while (p.gente[0]!.tardo === null)
      pasar(color, p, 1, (i) => ({ tocoA: i === 0 && bien() && medio() }));
    expect(p.puntos).toEqual([2, 0]);
  });
});
