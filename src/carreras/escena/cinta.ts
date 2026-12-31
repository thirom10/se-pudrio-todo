/**
 * La pista dibujada: asfalto, líneas, pianitos, banquina, paredes, rampas y el terraplén que la une
 * con el piso. Es una sola malla de colores lisos, calcada de las muestras que usa la física.
 */
import { BufferAttribute, BufferGeometry, Color } from 'three';
import { azar } from '../../scenes/guion/pedazos';
import { FLECHA_ANCHO, FLECHA_LARGO } from '../motor/constantes';
import { alturaDeRampa, enVuelta, muestraEn, puntoEn } from '../motor/pista';
import type { Muestra, Pista } from '../motor/tipos';

export interface ColoresPista {
  asfalto: string;
  linea: string;
  /** Dos colores que se alternan en el borde de las curvas y en las paredes. */
  piano: readonly [string, string];
  pared: readonly [string, string];
  banquina: string;
  /** El terreno que rodea la pista. */
  terreno: string;
  rampa: string;
  /** Pedazos con otro piso: desde qué metro hasta cuál, y los colores que cambian. */
  tramos?: readonly (Partial<Pick<ColoresPista, 'asfalto' | 'linea' | 'pared' | 'banquina'>> & {
    desde: number;
    hasta: number;
  })[];
}

type P = readonly [x: number, y: number, z: number];

const ALTO_PARED = 0.85;
const GROSOR_PARED = 0.35;
/** Hasta dónde baja el terraplén, a partir de la pared. */
const FALDA = 9;
export const PISO = -0.12;

class Cuadros {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  private c = new Color();
  /** Cuadrilátero con las puntas en orden (horario visto de frente). */
  poner(a: P, b: P, c: P, d: P, color: string, tono = 1): void {
    const u = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const;
    const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
    this.c.set(color).multiplyScalar(tono);
    for (const p of [a, c, b, a, d, c]) {
      this.pos.push(...p);
      this.nor.push(n[0]! / l, n[1]! / l, n[2]! / l);
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
  }
  geometria(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    return g;
  }
}

/** El punto a `d` metros del medio (positivo a la izquierda) y a `alto` del asfalto. */
const al = (m: Muestra, d: number, alto = 0): P => [m.x + m.tz * d, m.y + alto, m.z - m.tx * d];

export function dibujarPista(pista: Pista, base: ColoresPista): BufferGeometry {
  const q = new Cuadros();
  const r = azar(77);
  const { muestras } = pista;
  const total = muestras.length;
  /** Franja del piso entre dos distancias del medio (`de` a la izquierda de `a`). */
  const franja = (
    m: Muestra,
    o: Muestra,
    de: readonly [number, number],
    a: readonly [number, number],
    alto: number,
    color: string,
    tono = 1,
  ) =>
    q.poner(
      al(m, a[0], alto),
      al(m, de[0], alto),
      al(o, de[1], alto),
      al(o, a[1], alto),
      color,
      tono,
    );

  muestras.forEach((m, i) => {
    const o = muestras[(i + 1) % total]!;
    const s0 = i * pista.paso;
    const tramo = base.tramos?.find((t) => s0 >= t.desde && s0 < t.hasta);
    const colores = tramo ? { ...base, ...tramo } : base;
    const bordes = (k: Muestra) => ({ izq: k.mitad + k.izq, der: -k.mitad - k.der });
    const [bm, bo] = [bordes(m), bordes(o)];
    franja(m, o, [m.mitad, o.mitad], [-m.mitad, -o.mitad], 0, colores.asfalto, 0.95 + r() * 0.1);
    franja(m, o, [bm.izq, bo.izq], [m.mitad, o.mitad], -0.01, colores.banquina, 0.92 + r() * 0.16);
    franja(
      m,
      o,
      [-m.mitad, -o.mitad],
      [bm.der, bo.der],
      -0.01,
      colores.banquina,
      0.92 + r() * 0.16,
    );
    // Línea del medio cortada y las del borde.
    if (i % 6 < 3) franja(m, o, [0.1, 0.1], [-0.1, -0.1], 0.012, colores.linea);
    const enCurva = Math.abs(m.curva) > 0.018;
    for (const s of [1, -1]) {
      const [a, b] = [s * m.mitad, s * o.mitad];
      if (enCurva) {
        // Pianito, del lado de afuera y del de adentro.
        const color = colores.piano[Math.floor(i / 2) % 2]!;
        const [d0, d1] = [a + s * 0.15, b + s * 0.15];
        const [e0, e1] = [a - s * 0.75, b - s * 0.75];
        if (s > 0) franja(m, o, [d0, d1], [e0, e1], 0.02, color);
        else franja(m, o, [e0, e1], [d0, d1], 0.02, color);
      } else {
        const [d0, d1] = [a - s * 0.3, b - s * 0.3];
        const [e0, e1] = [a - s * 0.48, b - s * 0.48];
        if (s > 0) franja(m, o, [d0, d1], [e0, e1], 0.012, colores.linea);
        else franja(m, o, [e0, e1], [d0, d1], 0.012, colores.linea);
      }
      // Pared baja: la cara de adentro, la de arriba y la de afuera, y el terraplén.
      const [w0, w1] = s > 0 ? [bm.izq, bo.izq] : [bm.der, bo.der];
      const [z0, z1] = [w0 + s * GROSOR_PARED, w1 + s * GROSOR_PARED];
      const color = colores.pared[Math.floor(i / 3) % 2]!;
      const cara = (
        x0: number,
        x1: number,
        y0: number,
        y1: number,
        alReves: boolean,
        tono: number,
      ) => {
        const [p0, p1, p2, p3] = [al(m, x0, y0), al(o, x1, y0), al(o, x1, y1), al(m, x0, y1)];
        if (alReves) q.poner(p0, p1, p2, p3, color, tono);
        else q.poner(p1, p0, p3, p2, color, tono);
      };
      cara(w0, w1, -0.05, ALTO_PARED, s < 0, 0.92);
      cara(z0, z1, -0.05, ALTO_PARED, s > 0, 0.85);
      const arriba: [P, P, P, P] = [
        al(m, w0, ALTO_PARED),
        al(m, z0, ALTO_PARED),
        al(o, z1, ALTO_PARED),
        al(o, w1, ALTO_PARED),
      ];
      if (s > 0) q.poner(...arriba, color, 1.04);
      else q.poner(arriba[1], arriba[0], arriba[3], arriba[2], color, 1.04);
      const pie = (k: Muestra, d: number): P => {
        const [x, , z] = al(k, d + s * (0.5 + Math.max(0, k.y) * 1.6));
        return [x, PISO, z];
      };
      const falda: [P, P, P, P] = [al(m, z0, -0.04), pie(m, z0), pie(o, z1), al(o, z1, -0.04)];
      if (s > 0) q.poner(...falda, colores.terreno, 0.94);
      else q.poner(falda[1], falda[0], falda[3], falda[2], colores.terreno, 0.94);
    }
  });
  largada(q, pista);
  rampas(q, pista, base);
  flechas(q, pista);
  return q.geometria();
}

/** Damero de la largada. */
function largada(q: Cuadros, pista: Pista): void {
  const m = muestraEn(pista, 0);
  const LADO = 0.75;
  const columnas = Math.round((m.mitad * 2) / LADO);
  for (let f = 0; f < 3; f++)
    for (let c = 0; c < columnas; c++) {
      const d = m.mitad - c * LADO;
      const punto = (lado: number, z: number): P => {
        const [x, , zz] = al(m, lado);
        return [x + m.tx * z, m.y + 0.016, zz + m.tz * z];
      };
      const [z0, z1] = [f * LADO, (f + 1) * LADO];
      q.poner(
        punto(d - LADO, z0),
        punto(d, z0),
        punto(d, z1),
        punto(d - LADO, z1),
        (f + c) % 2 ? '#f2f0ea' : '#17181b',
      );
    }
}

/** Rampas con flechas y lomos de burro a rayas. */
function rampas(q: Cuadros, pista: Pista, colores: ColoresPista): void {
  const TRAMOS = 9;
  for (const r of pista.rampas) {
    const en = (hecho: number, d: number, alto?: number): P => {
      const s = r.s + hecho;
      const m = muestraEn(pista, s);
      const [x, y, z] = al(m, d);
      const f = enVuelta(pista, s) / pista.paso;
      const resto = f - Math.floor(f);
      const sube = (pista.muestras[(Math.floor(f) + 1) % pista.muestras.length]!.y - m.y) * resto;
      const avance = resto * pista.paso;
      return [
        x + m.tx * avance,
        y + sube + (alto ?? alturaDeRampa(r, hecho, d) + 0.02),
        z + m.tz * avance,
      ];
    };
    for (let k = 0; k < TRAMOS; k++) {
      const [h0, h1] = [(k / TRAMOS) * r.largo, ((k + 1) / TRAMOS) * r.largo - 1e-4];
      const color =
        r.tipo === 'lomo'
          ? k % 2
            ? '#f3c623'
            : '#1c1d20'
          : k % 3 === 2
            ? '#f3f0e6'
            : colores.rampa;
      q.poner(en(h0, r.desde), en(h0, r.hasta), en(h1, r.hasta), en(h1, r.desde), color);
      for (const [d, alReves] of [
        [r.hasta, false],
        [r.desde, true],
      ] as const) {
        const lado: [P, P, P, P] = [en(h0, d, 0), en(h1, d, 0), en(h1, d), en(h0, d)];
        if (alReves) q.poner(...lado, colores.rampa, 0.8);
        else q.poner(lado[1], lado[0], lado[3], lado[2], colores.rampa, 0.8);
      }
    }
    const fin = r.largo - 1e-4;
    q.poner(
      en(fin, r.hasta, 0),
      en(fin, r.desde, 0),
      en(fin, r.desde),
      en(fin, r.hasta),
      colores.rampa,
      0.6,
    );
  }
}

/** Las flechas de turbo: una alfombra oscura con tres puntas de flecha que miran para adelante. */
function flechas(q: Cuadros, pista: Pista): void {
  for (const f of pista.flechas) {
    const en = (hecho: number, lado: number, alto: number): P => {
      const p = puntoEn(pista, f.s + hecho, f.d + lado);
      return [p.x, p.y + alto, p.z];
    };
    const [ancho, largo] = [FLECHA_ANCHO, FLECHA_LARGO];
    q.poner(
      en(0, -ancho, 0.025),
      en(0, ancho, 0.025),
      en(largo, ancho, 0.025),
      en(largo, -ancho, 0.025),
      '#123a4a',
    );
    const [paso, grueso, punta] = [largo / 3, 0.9, 1.1];
    for (let k = 0; k < 3; k++) {
      const h = 0.1 + k * paso;
      const a = ancho * 0.86;
      const color = k === 1 ? '#fff2a8' : '#37d9ff';
      // Dos mitades que se juntan en la punta.
      q.poner(
        en(h + punta, 0, 0.035),
        en(h, a, 0.035),
        en(h + grueso, a, 0.035),
        en(h + punta + grueso, 0, 0.035),
        color,
      );
      q.poner(
        en(h, -a, 0.035),
        en(h + punta, 0, 0.035),
        en(h + punta + grueso, 0, 0.035),
        en(h + grueso, -a, 0.035),
        color,
      );
    }
  }
}

/** Ancho de terreno que ocupa la pista desde el medio, con el terraplén. */
export const anchoOcupado = (m: Muestra): number =>
  m.mitad + Math.max(m.izq, m.der) + GROSOR_PARED + Math.min(FALDA, 1 + m.y * 1.6);
