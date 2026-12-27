/** Decorado que se repite en todas las pistas: el arco de la largada y la tribuna. */
import type { V3 } from '../../scenes/encuadres';
import { puntoEn } from '../motor/pista';
import type { Pista } from '../motor/tipos';
import type { Obra } from './obra';
import type { Terreno } from './terreno';

/** Metros después de la línea donde está el arco, y a qué altura van el cartel y el semáforo. */
export const ARCO = { s: 6, alto: 6.4 };

export function arcoDeLargada(o: Obra, pista: Pista, a: string, b: string): void {
  const p = puntoEn(pista, ARCO.s, 0);
  const m = pista.muestras[p.i]!;
  const ancho = m.mitad + Math.max(m.izq, m.der) + 0.9;
  o.en([p.x, p.y, p.z], p.rumbo, () => {
    for (const s of [1, -1]) {
      for (let i = 0; i < 6; i++)
        o.bloque([s * ancho, i * 1.15 - 0.4, 0], [0.8, 1.15, 0.8], i % 2 ? a : b);
      o.bloque([s * ancho, -0.4, 0], [1.5, 0.5, 1.5], '#3a3d43');
    }
    o.caja([0, ARCO.alto + 0.75, 0], [ancho * 2 + 1.4, 1.7, 0.5], a);
    o.caja([0, ARCO.alto - 0.6, -0.1], [2.9, 1, 0.5], '#17181b');
  });
}

const ROPA = [
  '#d8372f',
  '#4cc9f0',
  '#f2efe6',
  '#a3e635',
  '#ffd166',
  '#7a5cff',
  '#ff7b39',
  '#3d7a55',
];
const PIEL = ['#d9a47c', '#c98f66', '#eabf9b', '#9c6b48'];
const PELO = ['#1a120e', '#4a2f1d', '#b98a45', '#6b6b6b'];

/** Tribuna de `largo` metros mirando a la pista, a la altura de `s`. */
export function tribuna(
  o: Obra,
  t: Terreno,
  s: number,
  lado: 1 | -1,
  largo: number,
  r: () => number,
): void {
  const FILAS = 4;
  const { x, z, giro } = t.costado(s, lado, 1);
  // Ocupa un rectángulo: se marca con varios círculos en fila.
  for (let k = -largo / 2 + 3; k <= largo / 2 - 3; k += 3)
    t.ocupar(
      x + Math.cos(giro) * k - Math.sin(giro) * 2.5,
      z - Math.sin(giro) * k - Math.cos(giro) * 2.5,
      3.6,
    );
  o.en([x, -0.12, z], giro, () => {
    for (let f = 0; f < FILAS; f++) {
      const y = 0.7 + f * 0.65;
      o.bloque([0, 0, -f * 1.1 - 0.5], [largo, y, 1.1], f % 2 ? '#9aa1ab' : '#aeb4bd');
      for (let k = -largo / 2 + 0.5; k < largo / 2; k += 0.75)
        if (r() < 0.8) hincha(o, [k + r() * 0.2, y, -f * 1.1 - 0.6], r);
    }
    const fondo = -FILAS * 1.1 - 0.1;
    for (const k of [-largo / 2, 0, largo / 2]) o.bloque([k, 0, fondo], [0.2, 6, 0.2], '#5d636d');
    o.caja([0, 6, fondo + 2.2], [largo + 1, 0.14, 5.4], '#e8e4da', [0.1, 0, 0]);
  });
}

function hincha(o: Obra, [x, y, z]: V3, r: () => number): void {
  const de = (lista: readonly string[]) => lista[Math.floor(r() * lista.length)]!;
  const ropa = de(ROPA);
  const piel = de(PIEL);
  o.bloque([x, y, z], [0.4, 0.75, 0.3], ropa);
  o.bloque([x, y + 0.78, z], [0.25, 0.28, 0.25], piel);
  o.bloque([x, y + 1, z - 0.01], [0.27, 0.1, 0.27], de(PELO));
  if (r() < 0.35)
    for (const s of [1, -1])
      o.caja([x + s * 0.26, y + 0.95, z], [0.11, 0.6, 0.12], ropa, [0, 0, -s * 0.25]);
}
