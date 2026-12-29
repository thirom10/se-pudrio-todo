import { describe, expect, it } from 'vitest';
import { LectorDePad, PadEnMano } from './pad';

/** Un celular y la pantalla, con los paquetes a mano. */
function armar() {
  const viajan: ArrayBuffer[] = [];
  let numero = 0;
  const mano = new PadEnMano(() => viajan.push(mano.empaquetar(++numero).buffer));
  const lector = new LectorDePad();
  lector.recibir(mano.empaquetar(++numero).buffer, 0);
  return { mano, lector, viajan };
}
const apretados = (l: LectorDePad, t: number) =>
  l.leer(t).buttons.flatMap((b, i) => (b.pressed ? [i] : []));

describe('el celular como un joystick entero', () => {
  it('lleva las dos palancas y los dieciséis botones, varios a la vez', () => {
    const { mano, lector, viajan } = armar();
    mano.palanca(0, -1, 0.5);
    mano.palanca(1, 0.25, 1);
    for (const i of [0, 5, 15]) mano.boton(i, true);
    lector.recibir(viajan.at(-1)!, 10);
    const { axes } = lector.leer(10);
    [-1, 0.5, 0.25, 1].forEach((v, k) => expect(axes[k]).toBeCloseTo(v, 1));
    expect(apretados(lector, 10)).toEqual([0, 5, 15]);
  });

  it('un toque que empezó y terminó entre dos cuadros se ve igual, y una sola vez', () => {
    const { mano, lector, viajan } = armar();
    mano.boton(2, true);
    mano.boton(2, false);
    viajan.forEach((p) => lector.recibir(p, 100));
    expect(apretados(lector, 100)).toEqual([2]);
    // Lo miran varios en el mismo cuadro, y a 144 por segundo un juego de 60 se saltea cuadros.
    expect(apretados(lector, 100)).toEqual([2]);
    expect(apretados(lector, 120)).toEqual([2]);
    expect(apretados(lector, 160)).toEqual([]);
    expect(apretados(lector, 400)).toEqual([]);
  });

  it('dos toques seguidos se ven como dos, aunque se pierda un paquete', () => {
    const { mano, lector, viajan } = armar();
    for (let k = 0; k < 2; k++) {
      mano.boton(0, true);
      mano.boton(0, false);
    }
    // Llega solo el último.
    lector.recibir(viajan.at(-1)!, 100);
    let veces = 0;
    let antes = false;
    for (let t = 100; t < 600; t += 16) {
      const ahora = apretados(lector, t).includes(0);
      if (ahora && !antes) veces++;
      antes = ahora;
    }
    expect(veces).toBe(2);
  });

  it('uno viejo no pisa al nuevo, y al cortarse se suelta todo', () => {
    const { mano, lector, viajan } = armar();
    mano.boton(1, true);
    mano.palanca(0, 1, 0);
    expect(lector.recibir(viajan[1]!, 10)).toBe(true);
    expect(lector.recibir(viajan[0]!, 11)).toBe(false);
    expect(lector.leer(11).axes[0]).toBe(1);
    lector.leer(12);
    lector.soltar();
    expect(lector.leer(200)).toMatchObject({ axes: [0, 0, 0, 0] });
    expect(apretados(lector, 200)).toEqual([]);
  });
});
