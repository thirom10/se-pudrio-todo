/**
 * Cómo viaja el estado de un mini juego: la primera vez entero y después solo lo que cambió. Puro, y no sabe de
 * ningún juego: anda con cualquier estado hecho de números, textos, listas y objetos.
 */
export type Dato = null | boolean | number | string | Dato[] | { [clave: string]: Dato };
/**
 * Lo que cambió. Un valor suelto lo reemplaza; una lista de uno (`[x]`) es un objeto o una lista entera, y un objeto
 * dice qué cambió adentro: `+` es el largo nuevo de una lista y `-`, las claves que ya no están.
 */
export type Cambio = null | boolean | number | string | [Dato] | { [clave: string]: Cambio };

/** Milésimas: menos que eso no se ve, y así un número ocupa la mitad. */
const redondo = (v: number): number =>
  Number.isInteger(v) ? v : Number.isFinite(v) ? Math.round(v * 1000) / 1000 || 0 : 0;

const esObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Una copia lista para viajar. Por `texto` pasan los textos: los largos van aparte (`emisor.ts`). */
export function fijar(v: unknown, texto: (t: string) => string = (t) => t): Dato {
  if (typeof v === 'number') return redondo(v);
  if (typeof v === 'string') return texto(v);
  if (Array.isArray(v)) return v.map((x) => fijar(x, texto));
  if (esObjeto(v)) {
    const sale: { [clave: string]: Dato } = {};
    for (const k in v) if (v[k] !== undefined) sale[k] = fijar(v[k], texto);
    return sale;
  }
  return typeof v === 'boolean' ? v : null;
}

/** Qué hay que cambiarle a `a` para que sea `b`; `undefined`, nada. */
export function diferencia(a: Dato, b: Dato): Cambio | undefined {
  if (a === b) return undefined;
  if (typeof b !== 'object' || b === null) return b;
  if (Array.isArray(b)) {
    if (!Array.isArray(a)) return [b];
    const sale: { [clave: string]: Cambio } = {};
    let hay = a.length !== b.length;
    if (hay) sale['+'] = b.length;
    b.forEach((x, i) => {
      const d = i < a.length ? diferencia(a[i]!, x) : entero(x);
      if (d === undefined) return;
      sale[i] = d;
      hay = true;
    });
    return hay ? sale : undefined;
  }
  if (!esObjeto(a)) return [b];
  const sale: { [clave: string]: Cambio } = {};
  let hay = false;
  for (const k in b) {
    const d = k in a ? diferencia(a[k] as Dato, b[k]!) : entero(b[k]!);
    if (d === undefined) continue;
    sale[k] = d;
    hay = true;
  }
  const sobran = Object.keys(a).filter((k) => !(k in b));
  if (sobran.length) sale['-'] = [sobran];
  return hay || sobran.length ? sale : undefined;
}
const entero = (v: Dato): Cambio => (typeof v === 'object' && v !== null ? [v] : v);

/** `a` con esos cambios. No toca `a`: lo que no cambió se comparte. */
export function aplicar(a: Dato, c: Cambio | undefined): Dato {
  if (c === undefined) return a;
  if (typeof c !== 'object' || c === null) return c;
  if (Array.isArray(c)) return c[0];
  if (Array.isArray(a)) {
    const sale = a.slice(0, typeof c['+'] === 'number' ? c['+'] : a.length);
    for (const k in c) if (k !== '+') sale[Number(k)] = aplicar(a[Number(k)] ?? null, c[k]);
    return sale;
  }
  const sale: { [clave: string]: Dato } = { ...(esObjeto(a) ? a : {}) };
  const sobran = c['-'];
  if (Array.isArray(sobran)) for (const k of sobran[0] as string[]) delete sale[k];
  for (const k in c)
    if (k !== '-' && k !== '__proto__') sale[k] = aplicar((sale[k] ?? null) as Dato, c[k]);
  return sale;
}

/**
 * Pasa `de` a `a`, que tiene la misma forma, sin cambiar los objetos de `a`: el que ya tenía uno agarrado, como una
 * escena, ve lo nuevo. Devuelve el que quedó.
 */
export function volcar(de: unknown, a: unknown): unknown {
  if (Array.isArray(de)) {
    if (!Array.isArray(a)) return de.map((x) => volcar(x, undefined));
    a.length = Math.min(a.length, de.length);
    for (let i = 0; i < de.length; i++) a[i] = volcar(de[i], a[i]);
    return a;
  }
  if (!esObjeto(de)) return de;
  const sale = esObjeto(a) ? a : {};
  for (const k in sale) if (!(k in de)) delete sale[k];
  for (const k in de) sale[k] = volcar(de[k], sale[k]);
  return sale;
}
