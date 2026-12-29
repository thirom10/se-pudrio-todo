/** Las reglas de los que se juegan moviendo el celular o con la cámara. */
import { describe, expect, it } from 'vitest';
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import { CUENTA } from '../motor/tipos';
import type { Mini, Partida } from '../motor/tipos';
import { VUELTAS, carrera } from './carrera/motor';
import { LARGO, MITAD, PISTA as CIRCUITO, costado, cercano } from './carrera/pista';
import { ENTREGAS, PASILLO, cafe } from './cafe/motor';
import { RONDAS, TIRA, color, pasando, pedido } from './color/motor';
import { impostor } from './impostor/motor';
import type { Impostor } from './impostor/motor';
import { CATEGORIAS } from './impostor/palabras';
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

describe('la carrera de sillas', () => {
  it('acelera, frena y, si sigue frenando, va marcha atrás; parado no dobla', () => {
    const p = empezar(carrera, 2);
    const [c] = p.gente;
    const { x, rumbo } = c!;
    pasar(carrera, p, 30, (i) => ({ x: i === 0 ? 1 : 0 }));
    expect(c!.rumbo).toBe(rumbo);
    // Sale para la izquierda.
    pasar(carrera, p, 60, (i) => ({ a: i === 0 }));
    expect(c!.x).toBeLessThan(x - 1);
    const rapido = c!.rapidez;
    pasar(carrera, p, 20, (i) => ({ b: i === 0 }));
    expect(c!.rapidez).toBeLessThan(rapido);
    pasar(carrera, p, 60, (i) => ({ b: i === 0 }));
    expect(c!.rapidez).toBeLessThan(-1);
  });

  it('a la derecha es la derecha del que maneja', () => {
    const p = empezar(carrera, 2);
    const c = p.gente[0]!;
    // Mirando para arriba en la pantalla, la derecha es la derecha.
    Object.assign(c, { x: 10.2, z: 0.5, rumbo: Math.PI, rapidez: 3, vz: -3, vx: 0 });
    c.punto = cercano(c.x, c.z, 0, CIRCUITO.length >> 1);
    pasar(carrera, p, 12, (i) => (i === 0 ? { x: 1, a: true } : {}));
    expect(Math.sin(c.rumbo)).toBeGreaterThan(0.2);
  });

  it('nadie se sale de la pista ni gana sin dar las dos vueltas', () => {
    const p = empezar(carrera, 4, 9);
    while (p.fase !== 'fin') {
      // Uno maneja a ciegas, a fondo y contra todo.
      pasar(carrera, p, 1, (i) =>
        i === 0 ? { a: true, x: Math.sin(p.tick / 23) } : carrera.pilotear(p, i),
      );
      for (const c of p.gente)
        expect(Math.abs(costado(CIRCUITO[c.punto]!, c.x, c.z))).toBeLessThan(MITAD + 0.35);
    }
    const llegaron = p.gente.filter((c) => c.llego !== null);
    expect(llegaron.length).toBeGreaterThan(0);
    for (const c of llegaron) expect(c.hizo).toBeGreaterThanOrEqual(VUELTAS * LARGO);
    expect(
      p.puestos![p.gente.findIndex((c) => c.llego === Math.min(...llegaron.map((o) => o.llego!)))],
    ).toBe(1);
  });

  it('ir para atrás por la largada no cuenta como una vuelta', () => {
    const p = empezar(carrera, 2);
    pasar(carrera, p, 60 * 20, (i) => ({ b: i === 0 }));
    expect(p.gente[0]!.hizo).toBeLessThan(0);
  });
});

describe('el impostor', () => {
  const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede', 'Gabi', 'Hugo'];
  const ver = (p: Impostor, i: number) => impostor.celular!(p, i, NOMBRES);
  /** Hasta que se vota, tocando todos. */
  const hastaVotar = (p: Impostor) => {
    while (p.momento !== 'voto') pasar(impostor, p, 1, () => ({ tocoA: true }));
  };
  const votan = (p: Impostor, a: (i: number) => number) => {
    p.gente.forEach((_, i) => impostor.alCelular!(p, i, { t: 'accion', id: `voto:${a(i)}` }));
    while (p.momento === 'voto' || p.momento === 'votado') pasar(impostor, p, 1);
  };
  const malo = (p: Impostor) => p.gente.findIndex((c) => c.impostor);

  it('la palabra la ve cada uno en su celular, y al impostor no le llega de ninguna forma', () => {
    for (let semilla = 1; semilla < 30; semilla++) {
      const p = empezar(impostor, 5, semilla * 91);
      const m = malo(p);
      const revisar = () =>
        p.gente.forEach((_, i) => {
          const dice = JSON.stringify(ver(p, i));
          if (i === m) expect(dice).not.toContain(`"${p.palabra}"`);
        });
      revisar();
      expect(ver(p, m).extra).toMatchObject({ tipo: 'secreto', palabra: null });
      expect(ver(p, (m + 1) % 5).extra).toMatchObject({ palabra: p.palabra });
      pasar(impostor, p, 1, () => ({ tocoA: true }));
      expect(p.momento).toBe('pista');
      revisar();
      hastaVotar(p);
      revisar();
    }
  });

  it('hay uno hasta seis y dos desde siete', () => {
    for (const n of [3, 6, 7, 8])
      expect(impostor.crear(n, n * 5).gente.filter((c) => c.impostor)).toHaveLength(n < 7 ? 1 : 2);
  });

  it('habla solo el que le toca, y cada uno dos veces', () => {
    const p = empezar(impostor, 4);
    pasar(impostor, p, 1, () => ({ tocoA: true }));
    expect([...p.hablan].sort()).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    const habla = p.hablan[0]!;
    pasar(impostor, p, 5, (i) => ({ tocoA: i !== habla }));
    expect(p.va).toBe(0);
    expect(ver(p, habla).titulo).toBe('¡Te toca!');
    expect(ver(p, (habla + 1) % 4).titulo).toBe(`Habla ${NOMBRES[habla]}`);
    pasar(impostor, p, 1, (i) => ({ tocoA: i === habla }));
    expect(p.va).toBe(1);
  });

  it('si lo votan le queda una chance: si adivina gana, y si no ganan los demás', () => {
    for (const adivina of [true, false]) {
      const p = empezar(impostor, 4);
      hastaVotar(p);
      const m = malo(p);
      votan(p, (i) => (i === m ? (m + 1) % 4 : m));
      expect(p.momento).toBe('chance');
      expect(p.opciones).toContain(p.palabra);
      expect(new Set(p.opciones).size).toBe(6);
      const k = p.opciones.findIndex((o) => (o === p.palabra) === adivina);
      // Los demás no pueden contestar por él.
      impostor.alCelular!(p, (m + 1) % 4, { t: 'accion', id: 'palabra:0' });
      expect(p.eligio).toBeNull();
      impostor.alCelular!(p, m, { t: 'accion', id: `palabra:${k}` });
      while (p.fase !== 'fin') pasar(impostor, p, 1);
      expect(p.puestos![m]).toBe(adivina ? 1 : 4);
    }
  });

  it('si echan a un inocente sigue otra vuelta, sin él; y cuando quedan mano a mano gana el impostor', () => {
    const p = empezar(impostor, 4);
    const m = malo(p);
    const [a, b] = [0, 1, 2, 3].filter((i) => i !== m) as [number, number];
    hastaVotar(p);
    // Ni a uno mismo ni a cualquiera.
    impostor.alCelular!(p, a, { t: 'accion', id: `voto:${a}` });
    impostor.alCelular!(p, a, { t: 'accion', id: 'voto:9' });
    expect(p.gente[a]!.voto).toBeNull();
    votan(p, (i) => (i === a ? b : a));
    expect(p.gente[a]!.afuera).not.toBeNull();
    expect(p.hablan).not.toContain(a);
    hastaVotar(p);
    votan(p, (i) => (i === b ? m : b));
    expect(p.ganan).toBe('impostor');
    while (p.fase !== 'fin') pasar(impostor, p, 1);
    expect(p.puestos![m]).toBe(1);
  });

  it('empatando siempre, o sin que nadie toque nada, igual termina', () => {
    const p = empezar(impostor, 3);
    let ticks = 0;
    while (p.fase !== 'fin' && ticks++ < 60 * 900) pasar(impostor, p, 1);
    expect(p.fase).toBe('fin');
    for (const { palabras } of CATEGORIAS) expect(new Set(palabras).size).toBe(12);
  });
});
