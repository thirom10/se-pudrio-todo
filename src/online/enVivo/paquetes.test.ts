import { describe, expect, it } from 'vitest';
import { NADA, entran, escribirPaquete, leerPaquete } from './paquetes';

const base = { numero: 3, tick: 900, ventaja: -4, recibidos: 880, desde: 870 };
const igual = (b: number) => b;
const fila = (ancho: number, v: number) => Array.from({ length: ancho }, () => v);

describe('los paquetes de una partida en vivo', () => {
  it('van y vuelven, con lo confirmado y lo que se sabe de más', () => {
    const p = {
      ...base,
      cuadros: [
        [1, 2],
        [3, 4],
      ],
      adelantados: [
        [5, NADA],
        [NADA, 6],
      ],
    };
    expect(leerPaquete(escribirPaquete(p), 2, igual)).toEqual(p);
  });

  it('sin nada confirmado todavía también sirve lo adelantado', () => {
    const p = { ...base, cuadros: [], adelantados: [[7, NADA]] };
    expect(leerPaquete(escribirPaquete(p), 2, igual)).toEqual(p);
  });

  it.each([1, 6, 8])(
    'con %i por tick entra en un paquete de internet, por atrasado que esté',
    (n) => {
      const p = {
        ...base,
        cuadros: Array.from({ length: 200 }, (_, i) => fila(n, i)),
        adelantados: [fila(n, 1)],
      };
      const datos = escribirPaquete(p);
      expect(datos.byteLength).toBeLessThan(1200);
      const leido = leerPaquete(datos, n, igual)!;
      expect(leido.cuadros).toEqual(p.cuadros.slice(0, entran(n)));
      // Si faltan confirmados en el medio, lo adelantado no va.
      expect(leido.adelantados ?? []).toEqual([]);
    },
  );

  it('lo que no tiene la forma justa se descarta, y los botones se limpian', () => {
    const datos = escribirPaquete({ ...base, cuadros: [[1, 2]] });
    expect(leerPaquete(datos, 3, igual)).toBeNull();
    expect(leerPaquete(datos.slice(0, 18), 2, igual)).toBeNull();
    expect(leerPaquete(new Uint8Array(3), 2, igual)).toBeNull();
    const roto = datos.slice();
    roto[16] = 9;
    expect(leerPaquete(roto, 2, igual)).toBeNull();
    expect(leerPaquete(datos, 2, () => 0)!.cuadros).toEqual([[0, 0]]);
  });
});
