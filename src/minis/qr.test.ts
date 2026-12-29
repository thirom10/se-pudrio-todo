import { describe, expect, it } from 'vitest';
import { linkDeMando, mandoDeUrl } from './conexion/mensajes';
import { codigoQr, correccion, trazoDe } from './qr';

/**
 * Lo que hace la cámara, al revés que `qr.ts` y escrito aparte: de los cuadraditos al texto. Comprueba el
 * formato y que cada bloque cierre con su corrección.
 */
function leer(qr: boolean[][]): string {
  const n = qr.length;
  const version = (n - 17) / 4;
  // Los quince bits del formato que la norma da para la corrección M, por máscara.
  const FORMATOS = [
    '101010000010010',
    '101000100100101',
    '101111001111100',
    '101101101001011',
    '100010111111001',
    '100000011001110',
    '100111110010111',
    '100101010100000',
  ];
  const bit = (f: number, c: number) => (qr[f]![c] ? '1' : '0');
  const uno = [0, 1, 2, 3, 4, 5, 7, 8].map((c) => bit(8, c)).join('');
  const dos = [7, 5, 4, 3, 2, 1, 0].map((f) => bit(f, 8)).join('');
  const mascara = FORMATOS.indexOf(uno + dos);
  expect(mascara).toBeGreaterThanOrEqual(0);
  // La copia de abajo y la derecha dice lo mismo.
  const abajo = [1, 2, 3, 4, 5, 6, 7].map((k) => bit(n - k, 8)).join('');
  const derecha = [8, 7, 6, 5, 4, 3, 2, 1].map((k) => bit(8, n - k)).join('');
  expect(abajo + derecha).toBe(FORMATOS[mascara]);

  const centros = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38]][version - 1]!;
  const ocupado = (f: number, c: number) => {
    if (f === 6 || c === 6) return true;
    if ((f < 9 && c < 9) || (f < 9 && c >= n - 8) || (f >= n - 8 && c < 9)) return true;
    if (version >= 7 && ((f < 6 && c >= n - 11) || (c < 6 && f >= n - 11))) return true;
    return centros.some((a) =>
      centros.some((b) => {
        const esquina = (a === 6 && (b === 6 || b === n - 7)) || (a === n - 7 && b === 6);
        return !esquina && Math.abs(f - a) <= 2 && Math.abs(c - b) <= 2;
      }),
    );
  };
  const tapa = [
    (f: number, c: number) => (f + c) % 2,
    (f: number) => f % 2,
    (_: number, c: number) => c % 3,
    (f: number, c: number) => (f + c) % 3,
    (f: number, c: number) => ((f >> 1) + Math.floor(c / 3)) % 2,
    (f: number, c: number) => ((f * c) % 2) + ((f * c) % 3),
    (f: number, c: number) => (((f * c) % 2) + ((f * c) % 3)) % 2,
    (f: number, c: number) => (((f + c) % 2) + ((f * c) % 3)) % 2,
  ][mascara]!;
  let bits = '';
  const columnas = Array.from({ length: n }, (_, k) => n - 1 - k).filter((c) => c !== 6);
  for (let k = 0; k < columnas.length; k += 2)
    for (let j = 0; j < n; j++) {
      const f = (k / 2) % 2 ? j : n - 1 - j;
      for (const c of [columnas[k]!, columnas[k + 1]!])
        if (!ocupado(f, c)) bits += (qr[f]![c] ? 1 : 0) ^ (tapa(f, c) === 0 ? 1 : 0);
    }
  const bytes = (bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2));
  // Corrección M: bytes de corrección por bloque, y cuántos bloques (hasta la 7 son todos iguales).
  const [ec, bloques] = [
    [10, 1],
    [16, 1],
    [26, 1],
    [18, 2],
    [24, 2],
    [16, 4],
    [18, 4],
  ][version - 1] as [number, number];
  const largo = bytes.length / bloques - ec;
  const datos: number[] = [];
  for (let b = 0; b < bloques; b++) {
    const suyos = Array.from({ length: largo }, (_, i) => bytes[i * bloques + b]!);
    const cierre = Array.from({ length: ec }, (_, i) => bytes[(largo + i) * bloques + b]!);
    expect(correccion(suyos, ec)).toEqual(cierre);
    datos.push(...suyos);
  }
  const todo = datos.map((d) => d.toString(2).padStart(8, '0')).join('');
  expect(todo.slice(0, 4)).toBe('0100');
  const cuantos = parseInt(todo.slice(4, 12), 2);
  const letras = Array.from({ length: cuantos }, (_, i) =>
    parseInt(todo.slice(12 + i * 8, 20 + i * 8), 2),
  );
  return new TextDecoder().decode(Uint8Array.from(letras));
}

describe('el código QR', () => {
  it('la corrección da lo mismo que el ejemplo de la norma', () => {
    // «HELLO WORLD» en una versión 1-M, el ejemplo de siempre.
    const datos = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(correccion(datos, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it('se lee lo que se escribió, de un link corto a uno largo', () => {
    for (const texto of [
      'hola',
      'https://thirom10.github.io/se-pudrio-todo/?mando=BCDFG',
      'http://192.168.100.123:5173/se-pudrio-todo/?mando=XYZ34',
      'ñandú con acentos',
      `https://ejemplo.test/${'a'.repeat(60)}`,
      `https://ejemplo.test/${'b'.repeat(95)}`,
    ])
      expect(leer(codigoQr(texto))).toBe(texto);
    expect(() => codigoQr('x'.repeat(300))).toThrow('muy largo');
  });

  it('el dibujo tiene un cuadradito por cada uno negro', () => {
    const qr = codigoQr('hola');
    const negros = qr.flat().filter(Boolean).length;
    const anchos = [...trazoDe(qr).matchAll(/h(\d+)v1/g)].reduce((s, m) => s + Number(m[1]), 0);
    expect(anchos).toBe(negros);
  });

  it('el link lleva a la página como joystick, con el código', () => {
    const link = linkDeMando('https://a.test/se-pudrio-todo/?juego=minis#x', 'BCDFG');
    expect(link).toBe('https://a.test/se-pudrio-todo/?mando=BCDFG');
    expect(mandoDeUrl(new URL(link).search)).toBe('BCDFG');
    expect(mandoDeUrl('?juego=minis')).toBeNull();
    expect(mandoDeUrl('?mando=')).toBe('');
  });
});
