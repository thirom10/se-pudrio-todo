/**
 * La geometría de una pista: de unos pocos puntos de control sale una curva cerrada, muestreada cada
 * un metro y pico. Todo lo demás (física, CPU, dibujo, mapita) lee estas muestras.
 *
 * Dentro de la pista un lugar son dos números: `s`, los metros desde la largada, y `d`, los metros
 * desde el medio (positivo a la izquierda).
 */
import { acotar } from './azar';
import { angulo, arcoseno, cuadrado, hipotenusa, seno } from './cuentas';
import type { Juntable, Muestra, Pista, Rampa, TipoRampa } from './tipos';

export interface PuntoDePista {
  x: number;
  z: number;
  y?: number;
  /** Medio ancho del asfalto; si falta, el de la pista. */
  mitad?: number;
  /** Banquina de cada lado hasta la pared; si falta, la de la pista. */
  izq?: number;
  der?: number;
}

export interface DatosPista {
  id: string;
  mitad: number;
  banquina: number;
  /** La largada es el primero, y se corre en el orden de la lista. */
  puntos: readonly PuntoDePista[];
  rampas?: readonly { tipo: TipoRampa; en: number; de?: readonly [number, number] }[];
  /** Flechas de turbo: en qué metro y a qué distancia del medio. */
  flechas?: readonly { en: number; d: number }[];
  /** Metros donde hay una fila de cajas. */
  cajas: readonly number[];
  /** Tiras de empanadas: desde dónde, cuántas y a qué distancia del medio. */
  empanadas: readonly { en: number; cuantas: number; d: number; hasta?: number }[];
}

const PASO = 1.5;
const MEDIDAS: Readonly<Record<TipoRampa, { largo: number; alto: number }>> = {
  rampa: { largo: 9, alto: 1.7 },
  lomo: { largo: 4.5, alto: 0.42 },
};
const CAJAS_POR_FILA = 4;

/** Catmull-Rom cerrada: pasa por todos los puntos. */
function curva(p: readonly number[], t: number): number {
  const n = p.length;
  const i = Math.floor(t);
  const f = t - i;
  const en = (k: number) => p[(((i + k) % n) + n) % n]!;
  const [a, b, c, d] = [en(-1), en(0), en(1), en(2)];
  return (
    0.5 *
    (2 * b +
      (c - a) * f +
      (2 * a - 5 * b + 4 * c - d) * f * f +
      (3 * b - a - 3 * c + d) * f * f * f)
  );
}

/** Mezcla recta para los anchos, que con la curva se pasarían de largo. */
function recta(p: readonly number[], t: number): number {
  const i = Math.floor(t) % p.length;
  const f = t - Math.floor(t);
  const suave = f * f * (3 - 2 * f);
  return p[i]! + (p[(i + 1) % p.length]! - p[i]!) * suave;
}

export function crearPista(datos: DatosPista): Pista {
  const { puntos } = datos;
  const n = puntos.length;
  const xs = puntos.map((p) => p.x);
  const zs = puntos.map((p) => p.z);
  const ys = puntos.map((p) => p.y ?? 0);
  const mitades = puntos.map((p) => p.mitad ?? datos.mitad);
  const izqs = puntos.map((p) => p.izq ?? datos.banquina);
  const ders = puntos.map((p) => p.der ?? datos.banquina);

  // Cuánto mide hasta cada parámetro, para después repartir las muestras parejas.
  const FINO = 60;
  const largos = [0];
  for (let k = 1; k <= n * FINO; k++) {
    const [a, b] = [(k - 1) / FINO, k / FINO];
    largos.push(
      largos[k - 1]! + hipotenusa(curva(xs, b) - curva(xs, a), curva(zs, b) - curva(zs, a)),
    );
  }
  const largo = largos.at(-1)!;
  const total = Math.round(largo / PASO);
  const paso = largo / total;

  const donde: { x: number; y: number; z: number; t: number }[] = [];
  for (let i = 0, k = 1; i < total; i++) {
    const s = i * paso;
    while (largos[k]! < s) k++;
    const f = (s - largos[k - 1]!) / (largos[k]! - largos[k - 1]!);
    const t = (k - 1 + f) / FINO;
    donde.push({ x: curva(xs, t), y: curva(ys, t), z: curva(zs, t), t });
  }
  const vecino = <T>(lista: readonly T[], i: number) => lista[((i % total) + total) % total]!;

  const tangentes = donde.map((_, i) => {
    const [a, b] = [vecino(donde, i - 1), vecino(donde, i + 1)];
    const h = hipotenusa(b.x - a.x, b.z - a.z);
    return { x: (b.x - a.x) / h, z: (b.z - a.z) / h };
  });
  const curvas = tangentes.map((_, i) => {
    const [a, b] = [vecino(tangentes, i - 1), vecino(tangentes, i + 1)];
    // Seno del ángulo entre las dos: positivo si dobla a la izquierda (+x yendo hacia +z).
    return arcoseno(acotar(a.z * b.x - a.x * b.z, -1, 1)) / (2 * paso);
  });

  const muestras = donde.map((p, i): Muestra => {
    const mitad = recta(mitades, p.t);
    // La línea ideal se cierra en las curvas, mirando un tramo para cada lado.
    const VENTANA = Math.round(14 / paso);
    let suma = 0;
    for (let k = -VENTANA; k <= VENTANA; k++) suma += vecino(curvas, i + k);
    return {
      x: p.x,
      y: p.y,
      z: p.z,
      tx: tangentes[i]!.x,
      tz: tangentes[i]!.z,
      mitad,
      izq: recta(izqs, p.t),
      der: recta(ders, p.t),
      curva: curvas[i]!,
      linea: acotar((suma / (2 * VENTANA + 1)) * 75, -0.62, 0.62) * mitad,
    };
  });

  const base = { id: datos.id, largo, paso, muestras };
  const rampas = (datos.rampas ?? []).map((r): Rampa => {
    const m = muestraEn(base, r.en);
    return {
      tipo: r.tipo,
      s: r.en,
      ...MEDIDAS[r.tipo],
      desde: r.de?.[0] ?? -m.mitad,
      hasta: r.de?.[1] ?? m.mitad,
    };
  });
  const pista = { ...base, rampas };
  const poner = (s: number, d: number): Omit<Juntable, 'vuelve'> => {
    const p = puntoEn(pista, s, d);
    return { s: p.s, d, x: p.x, y: p.y, z: p.z };
  };
  return {
    ...pista,
    flechas: (datos.flechas ?? []).map(({ en, d }) => ({ s: en, d })),
    cajas: datos.cajas.flatMap((s) =>
      Array.from({ length: CAJAS_POR_FILA }, (_, k) => {
        const ancho = muestraEn(base, s).mitad - 1.4;
        return poner(s, -ancho + (2 * ancho * k) / (CAJAS_POR_FILA - 1));
      }),
    ),
    empanadas: datos.empanadas.flatMap(({ en, cuantas, d, hasta = d }) =>
      Array.from({ length: cuantas }, (_, k) =>
        poner(en + k * 3.2, d + ((hasta - d) * k) / Math.max(1, cuantas - 1)),
      ),
    ),
  };
}

type Base = Pick<Pista, 'largo' | 'paso' | 'muestras'>;

/** `s` dentro de una vuelta. */
export const enVuelta = (p: Pick<Pista, 'largo'>, s: number): number => {
  const r = s % p.largo;
  return r < 0 ? r + p.largo : r;
};

/** Metros de `desde` a `hasta` por el camino más corto (negativo, hacia atrás). */
export function distancia(p: Pick<Pista, 'largo'>, desde: number, hasta: number): number {
  const r = enVuelta(p, hasta - desde);
  return r > p.largo / 2 ? r - p.largo : r;
}

/** La muestra que corresponde a `s`. */
export function muestraEn(p: Base, s: number): Muestra {
  const i = Math.floor(enVuelta(p, s) / p.paso) % p.muestras.length;
  return p.muestras[i]!;
}

/** El punto de la pista en (`s`, `d`), con su altura y su dirección. */
export function puntoEn(
  p: Omit<Pista, 'cajas' | 'empanadas' | 'flechas'>,
  donde: number,
  d: number,
) {
  const s = enVuelta(p, donde);
  const total = p.muestras.length;
  const i = Math.floor(s / p.paso) % total;
  const f = s / p.paso - Math.floor(s / p.paso);
  const [a, b] = [p.muestras[i]!, p.muestras[(i + 1) % total]!];
  const mezcla = (u: number, v: number) => u + (v - u) * f;
  const [tx, tz] = [mezcla(a.tx, b.tx), mezcla(a.tz, b.tz)];
  return {
    s,
    i,
    x: mezcla(a.x, b.x) + tz * d,
    y: alturaEn(p, s, d),
    z: mezcla(a.z, b.z) - tx * d,
    rumbo: angulo(tx, tz),
  };
}

/** Altura del piso, con rampas y lomos de burro. */
export function alturaEn(
  p: Omit<Pista, 'cajas' | 'empanadas' | 'flechas'>,
  donde: number,
  d: number,
): number {
  const s = enVuelta(p, donde);
  const total = p.muestras.length;
  const i = Math.floor(s / p.paso) % total;
  const f = s / p.paso - Math.floor(s / p.paso);
  const [a, b] = [p.muestras[i]!.y, p.muestras[(i + 1) % total]!.y];
  let y = a + (b - a) * f;
  for (const r of p.rampas) y += alturaDeRampa(r, distancia(p, r.s, s), d);
  return y;
}

/** Lo que suma una rampa a `hecho` metros de donde empieza. */
export function alturaDeRampa(r: Rampa, hecho: number, d: number): number {
  if (hecho < 0 || hecho > r.largo || d < r.desde || d > r.hasta) return 0;
  const k = hecho / r.largo;
  return r.tipo === 'lomo' ? r.alto * seno(k * Math.PI) : r.alto * k * (0.45 + 0.55 * k);
}

/** Muestras que se miran para cada lado al seguir algo que se mueve. */
const CERCA = 7;

/**
 * Dónde está (`x`, `z`) en la pista, buscando cerca de la muestra `desde`. Solo mira alrededor: así
 * dos tramos que pasan cerca no se confunden y nadie saltea media vuelta.
 */
export function ubicar(p: Base, x: number, z: number, desde: number) {
  const total = p.muestras.length;
  let mejor = desde;
  let menos = Infinity;
  for (let k = -CERCA; k <= CERCA; k++) {
    const i = (((desde + k) % total) + total) % total;
    const m = p.muestras[i]!;
    const lejos = cuadrado(x - m.x) + cuadrado(z - m.z);
    if (lejos < menos) {
      menos = lejos;
      mejor = i;
    }
  }
  const m = p.muestras[mejor]!;
  const hecho = (x - m.x) * m.tx + (z - m.z) * m.tz;
  // Entre dos muestras la dirección cambia de a poco: con la mezcla, `d` no pega saltitos.
  const otra = p.muestras[(mejor + (hecho >= 0 ? 1 : total - 1)) % total]!;
  const f = Math.min(1, Math.abs(hecho) / p.paso);
  const tx = m.tx + (otra.tx - m.tx) * f;
  const tz = m.tz + (otra.tz - m.tz) * f;
  const cx = m.x + (otra.x - m.x) * f;
  const cz = m.z + (otra.z - m.z) * f;
  return {
    i: mejor,
    s: enVuelta(p, mejor * p.paso + acotar(hecho, -p.paso, p.paso)),
    d: (x - cx) * tz - (z - cz) * tx,
    rumbo: angulo(tx, tz),
    muestra: m,
  };
}
