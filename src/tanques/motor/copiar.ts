/**
 * Copiar una partida, resumirla en un número y pasarla a texto. Lo usa el online: guarda la que ya no cambia y
 * rehace desde ahí la que se ve. Si a `Partida` se le suma algo que cambia por adentro, va acá.
 */
import { laberintoDe } from './laberinto';
import type { Caja, Mina, Partida, Tanque, Tiro } from './tipos';

/** Deja `a` igual que `de`. El laberinto y `previo` se comparten: el motor los reemplaza enteros. */
export function copiarPartida(de: Partida, a: Partida): void {
  Object.assign(a, de, {
    tanques: de.tanques.map((t) => ({ ...t, piloto: { ...t.piloto } })),
    tiros: de.tiros.map((t) => ({ ...t })),
    minas: de.minas.map((m) => ({ ...m })),
    cajas: de.cajas.map((c) => ({ ...c })),
  });
}

/** El estado como texto. Del laberinto alcanza con su semilla. */
export const aTexto = (s: Partida): string =>
  JSON.stringify({ ...s, lab: s.lab.semilla, sucesos: undefined });

/** Número que resume todo el estado: si a dos compus les da distinto, están viendo otra partida. */
export function huellaDe(s: Partida): number {
  const texto = aTexto(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/* ---------- Leer la que manda otra compu ---------- */

const UN_TIRO: Tiro = {
  ...{ id: 0, tipo: 'bala', duenio: 0, x: 0, z: 0, vx: 0, vz: 0, edad: 0 },
  blanco: null,
};
const UNA_MINA: Mina = { id: 0, duenio: 0, x: 0, z: 0, falta: 0 };
const UNA_CAJA: Caja = { id: 0, tipo: 'laser', x: 0, z: 0 };
const TIPOS_DE_TIRO = ['bala', 'misil', 'rafaga', 'granada', 'esquirla'];
const PODERES = ['laser', 'misil', 'rafaga', 'granada', 'minas'];
const FASES = ['cuenta', 'ronda', 'definida', 'fin'];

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

/** Pone en `s` lo que mandó otra compu; `false`, sin tocar nada, si no tiene la forma de esta partida. */
export function deTexto(s: Partida, texto: string): boolean {
  let d: Record<string, unknown>;
  try {
    d = JSON.parse(texto) as Record<string, unknown>;
  } catch {
    return false;
  }
  if (!d || typeof d !== 'object') return false;
  const { tiros, minas, cajas, ...fijo } = d;
  const modelo = JSON.parse(aTexto(s)) as typeof d;
  for (const cual of ['tiros', 'minas', 'cajas']) delete modelo[cual];
  const n = s.tanques.length;
  const existe = (i: unknown) => i === null || (Number.isInteger(i) && !!s.tanques[i as number]);
  const adentro = (o: { x: number; z: number }) =>
    o.x > -1 && o.z > -1 && o.x < s.lab.ancho + 1 && o.z < s.lab.largo + 1;
  const lista = <T extends { x: number; z: number }>(x: unknown, uno: T): x is T[] =>
    Array.isArray(x) && x.length < 400 && x.every((o) => mismaForma(uno, o) && adentro(o as T));
  if (!mismaForma(modelo, fijo)) return false;
  if (!lista(tiros, UN_TIRO) || !lista(minas, UNA_MINA) || !lista(cajas, UNA_CAJA)) return false;
  const nueva = fijo as unknown as Omit<Partida, 'lab'> & { lab: number };
  const bien =
    nueva.meta === s.meta &&
    nueva.semilla === s.semilla &&
    nueva.dificultad === s.dificultad &&
    FASES.includes(nueva.fase) &&
    existe(nueva.ganoRonda) &&
    existe(nueva.ganador) &&
    nueva.tanques.every(
      (t: Tanque, i) =>
        t.n === i &&
        t.id === s.tanques[i]!.id &&
        adentro(t) &&
        existe(t.verdugo) &&
        (t.poder === null || PODERES.includes(t.poder)),
    ) &&
    tiros.every((t) => TIPOS_DE_TIRO.includes(t.tipo) && existe(t.duenio) && existe(t.blanco)) &&
    minas.every((m) => existe(m.duenio)) &&
    cajas.every((c) => PODERES.includes(c.tipo));
  if (!bien) return false;
  Object.assign(s, nueva, { lab: laberintoDe(nueva.lab, n), tiros, minas, cajas, sucesos: [] });
  return true;
}
