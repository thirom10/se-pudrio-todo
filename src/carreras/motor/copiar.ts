/**
 * Copiar una carrera, resumirla en un número y pasarla a texto. Lo usa el online: guarda la que ya no
 * cambia y rehace desde ahí la que se ve.
 */
import type { Carrera, Charco, Kart, Tiro } from './tipos';

/**
 * Deja `a` igual que `de`, sin crear basura. Las dos son de la misma pista y los mismos corredores.
 * `antes` y `previo` se comparten: el motor los reemplaza enteros, nunca los cambia por adentro.
 */
export function copiarCarrera(de: Carrera, a: Carrera): void {
  const { pista: _, karts, orden, cajas, empanadas, tiros, charcos, sucesos, ...sueltos } = de;
  Object.assign(a, sueltos);
  karts.forEach((k, i) => {
    const otro = a.karts[i]!;
    const { cpu } = otro;
    Object.assign(otro, k);
    otro.cpu = Object.assign(cpu, k.cpu);
  });
  a.orden = [...orden];
  cajas.forEach((o, i) => (a.cajas[i]!.vuelve = o.vuelve));
  empanadas.forEach((o, i) => (a.empanadas[i]!.vuelve = o.vuelve));
  a.tiros = tiros.map((t) => ({ ...t }));
  a.charcos = charcos.map((o) => ({ ...o }));
  a.sucesos = sucesos;
}

/** El estado como texto, sin lo que sale solo de la pista. */
export function aTexto(c: Carrera): string {
  const { pista: _, sucesos: __, cajas, empanadas, ...resto } = c;
  return JSON.stringify({
    ...resto,
    cajas: cajas.map((o) => o.vuelve),
    empanadas: empanadas.map((o) => o.vuelve),
  });
}

/** Número que resume todo el estado: si a dos compus les da distinto, están viendo otra carrera. */
export function huellaDe(c: Carrera): number {
  const texto = aTexto(c);
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

const UN_TIRO: Tiro = {
  id: 0,
  tipo: 'bug',
  duenio: 0,
  blanco: null,
  x: 0,
  y: 0,
  z: 0,
  rumbo: 0,
  vel: 0,
  s: 0,
  d: 0,
  i: 0,
  hecho: 0,
  vida: 0,
};
const UN_CHARCO: Charco = {
  id: 0,
  duenio: 0,
  x: 0,
  y: 0,
  z: 0,
  s: 0,
  d: 0,
  vida: 0,
  seguro: 0,
};

/** Los mismos campos y del mismo tipo que `modelo`. Un campo que puede ser `null` acepta las dos cosas. */
function mismaForma(modelo: unknown, dato: unknown): boolean {
  if (modelo === null || dato === null)
    return dato === null || Number.isFinite(dato) || typeof dato === 'string';
  if (typeof modelo !== typeof dato) return false;
  if (typeof modelo === 'number') return Number.isFinite(dato);
  if (typeof modelo !== 'object') return true;
  if (Array.isArray(modelo) !== Array.isArray(dato)) return false;
  const [m, d] = [modelo as Record<string, unknown>, dato as Record<string, unknown>];
  const claves = Object.keys(m);
  return (
    claves.length === Object.keys(d).length && claves.every((k) => k in d && mismaForma(m[k], d[k]))
  );
}

/** Pone en `c` lo que mandó otra compu; `false`, sin tocar nada, si no tiene la forma de esta carrera. */
export function deTexto(c: Carrera, texto: string): boolean {
  let d: Record<string, unknown>;
  try {
    d = JSON.parse(texto) as Record<string, unknown>;
  } catch {
    return false;
  }
  if (!d || typeof d !== 'object') return false;
  const { tiros, charcos, ...fijo } = d;
  const modelo = JSON.parse(aTexto(c)) as Record<string, unknown>;
  delete modelo.tiros;
  delete modelo.charcos;
  const enPista = (o: { i?: number; duenio?: number }) =>
    (o.i === undefined || !!c.pista.muestras[o.i]) &&
    (o.duenio === undefined || !!c.karts[o.duenio]);
  const lista = <T extends object>(x: unknown, uno: T): x is T[] =>
    Array.isArray(x) && x.length < 100 && x.every((o) => mismaForma(uno, o) && enPista(o as T));
  if (!mismaForma(modelo, fijo) || !lista(tiros, UN_TIRO) || !lista(charcos, UN_CHARCO))
    return false;
  const { karts, orden, cajas, empanadas, ...sueltos } = fijo as unknown as Carrera & {
    cajas: number[];
    empanadas: number[];
  };
  if (!karts.every((k: Kart, i) => k.n === i && k.id === c.karts[i]!.id && enPista(k)))
    return false;
  if (!c.karts.every((k) => orden.includes(k.n))) return false;
  Object.assign(c, sueltos, { orden, tiros, charcos, sucesos: [] });
  karts.forEach((k, i) => Object.assign(c.karts[i]!, k));
  c.cajas.forEach((o, i) => (o.vuelve = cajas[i]!));
  c.empanadas.forEach((o, i) => (o.vuelve = empanadas[i]!));
  return true;
}
