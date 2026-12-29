/**
 * Un código QR a partir de un texto, sin librerías: modo de bytes, corrección M (se lee aunque le tape un
 * poco el reflejo de la tele) y hasta la versión 10, que son 213 letras. De sobra para un link.
 *
 * Sigue ISO/IEC 18004. Devuelve la grilla (`true` es negro), sin el margen blanco.
 */

/** Por versión, con corrección M: bytes de corrección por bloque, y los bloques (cuántos, de cuántos datos). */
const BLOQUES: readonly { ec: number; grupos: readonly (readonly [number, number])[] }[] = [
  { ec: 10, grupos: [[1, 16]] },
  { ec: 16, grupos: [[1, 28]] },
  { ec: 26, grupos: [[1, 44]] },
  { ec: 18, grupos: [[2, 32]] },
  { ec: 24, grupos: [[2, 43]] },
  { ec: 16, grupos: [[4, 27]] },
  { ec: 18, grupos: [[4, 31]] },
  {
    ec: 22,
    grupos: [
      [2, 38],
      [2, 39],
    ],
  },
  {
    ec: 22,
    grupos: [
      [3, 36],
      [2, 37],
    ],
  },
  {
    ec: 26,
    grupos: [
      [4, 43],
      [1, 44],
    ],
  },
];
/** Centros de los cuadraditos de alineación. */
const ALINEACION: readonly (readonly number[])[] = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];
/** Los dos bits de la corrección M, como van en el formato. */
const NIVEL_M = 0b00;

// ---------- Corrección de errores (Reed-Solomon en GF(256)) ----------

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 256) x ^= 0x11d;
}
const por = (a: number, b: number): number => (a && b ? EXP[LOG[a]! + LOG[b]!]! : 0);

/** Los bytes de corrección de un bloque. */
export function correccion(datos: readonly number[], cuantos: number): number[] {
  let generador = [1];
  for (let i = 0; i < cuantos; i++) {
    const nuevo = new Array<number>(generador.length + 1).fill(0);
    generador.forEach((c, j) => {
      nuevo[j]! ^= c;
      nuevo[j + 1]! ^= por(c, EXP[i]!);
    });
    generador = nuevo;
  }
  const resto = new Array<number>(cuantos).fill(0);
  for (const d of datos) {
    const f = d ^ resto.shift()!;
    resto.push(0);
    for (let j = 0; j < cuantos; j++) resto[j]! ^= por(generador[j + 1]!, f);
  }
  return resto;
}

// ---------- Los datos ----------

const capacidad = (version: number): number =>
  BLOQUES[version - 1]!.grupos.reduce((n, [cuantos, largo]) => n + cuantos * largo, 0);

/** Los bytes en el orden en que se dibujan: los bloques intercalados y atrás su corrección. */
function armarBytes(texto: Uint8Array, version: number): number[] {
  const bits: number[] = [];
  const poner = (valor: number, largo: number) => {
    for (let i = largo - 1; i >= 0; i--) bits.push((valor >>> i) & 1);
  };
  const total = capacidad(version);
  poner(0b0100, 4);
  poner(texto.length, version < 10 ? 8 : 16);
  for (const b of texto) poner(b, 8);
  poner(0, Math.min(4, total * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const datos: number[] = [];
  for (let i = 0; i < bits.length; i += 8)
    datos.push(bits.slice(i, i + 8).reduce((n, b) => n * 2 + b, 0));
  for (let relleno = 0xec; datos.length < total; relleno ^= 0xec ^ 0x11) datos.push(relleno);

  const { ec, grupos } = BLOQUES[version - 1]!;
  const bloques: number[][] = [];
  let desde = 0;
  for (const [cuantos, largo] of grupos)
    for (let i = 0; i < cuantos; i++) bloques.push(datos.slice(desde, (desde += largo)));
  const salida: number[] = [];
  const intercalar = (listas: readonly number[][]) => {
    for (let i = 0; i < Math.max(...listas.map((l) => l.length)); i++)
      for (const l of listas) if (i < l.length) salida.push(l[i]!);
  };
  intercalar(bloques);
  intercalar(bloques.map((b) => correccion(b, ec)));
  return salida;
}

// ---------- El dibujo ----------

type Grilla = (boolean | null)[][];

const MASCARAS: readonly ((f: number, c: number) => boolean)[] = [
  (f, c) => (f + c) % 2 === 0,
  (f) => f % 2 === 0,
  (_, c) => c % 3 === 0,
  (f, c) => (f + c) % 3 === 0,
  (f, c) => (Math.floor(f / 2) + Math.floor(c / 3)) % 2 === 0,
  (f, c) => ((f * c) % 2) + ((f * c) % 3) === 0,
  (f, c) => (((f * c) % 2) + ((f * c) % 3)) % 2 === 0,
  (f, c) => (((f + c) % 2) + ((f * c) % 3)) % 2 === 0,
];

/** El valor con el resto de dividir por `polinomio` pegado atrás: así van protegidos formato y versión. */
function conResto(valor: number, grado: number, polinomio: number): number {
  let r = valor << grado;
  for (let i = 31 - Math.clz32(r); i >= grado; i = 31 - Math.clz32(r))
    r ^= polinomio << (i - grado);
  return (valor << grado) | r;
}

/** Lo que va siempre igual en esa versión; `null`, lugar para datos. */
function base(version: number): Grilla {
  const n = version * 4 + 17;
  const g: Grilla = Array.from({ length: n }, () => new Array<boolean | null>(n).fill(null));
  for (let i = 0; i < n; i++) g[6]![i] = g[i]![6] = i % 2 === 0;
  // Los tres cuadrados grandes, con su borde blanco.
  for (const [f0, c0] of [
    [3, 3],
    [3, n - 4],
    [n - 4, 3],
  ] as const)
    for (let f = -4; f <= 4; f++)
      for (let c = -4; c <= 4; c++) {
        const anillo = Math.max(Math.abs(f), Math.abs(c));
        const fila = g[f0 + f];
        if (fila && c0 + c >= 0 && c0 + c < n) fila[c0 + c] = anillo !== 2 && anillo !== 4;
      }
  const centros = ALINEACION[version - 1]!;
  const ultimo = centros.at(-1);
  for (const f0 of centros)
    for (const c0 of centros) {
      // En las tres esquinas ya está el cuadrado grande.
      if ((f0 === 6 && (c0 === 6 || c0 === ultimo)) || (f0 === ultimo && c0 === 6)) continue;
      for (let f = -2; f <= 2; f++)
        for (let c = -2; c <= 2; c++) g[f0 + f]![c0 + c] = Math.max(Math.abs(f), Math.abs(c)) !== 1;
    }
  // Se reserva el lugar; el de verdad se pone al elegir la máscara.
  ponerFormato(g, 0);
  if (version >= 7) {
    const v = conResto(version, 12, 0x1f25);
    for (let i = 0; i < 18; i++) {
      const [a, b] = [Math.floor(i / 3), n - 11 + (i % 3)];
      g[a]![b] = g[b]![a] = ((v >>> i) & 1) === 1;
    }
  }
  return g;
}

function ponerFormato(g: Grilla, mascara: number): void {
  const n = g.length;
  const formato = conResto((NIVEL_M << 3) | mascara, 10, 0x537) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const negro = ((formato >>> i) & 1) === 1;
    // Al lado del cuadrado de arriba a la izquierda, salteando la línea punteada.
    if (i < 6) g[i]![8] = negro;
    else if (i < 8) g[i + 1]![8] = negro;
    else if (i === 8) g[8]![7] = negro;
    else g[8]![14 - i] = negro;
    // Y repetido entre los otros dos.
    if (i < 8) g[8]![n - 1 - i] = negro;
    else g[n - 15 + i]![8] = negro;
  }
  g[n - 8]![8] = true;
}

/** Cómo se ve la puntita de un cuadrado grande: si aparece en los datos, confunde. */
const RAROS = ['10111010000', '00001011101'];

/** Cuánto le costaría leerlo a una cámara: cuanto menos, mejor la máscara. */
function castigo(g: Grilla): number {
  const n = g.length;
  let total = 0;
  let negros = 0;
  const columnas = g.map((_, c) => g.map((fila) => fila[c]));
  for (const linea of [...g, ...columnas]) {
    const texto = linea.map((v) => (v ? '1' : '0')).join('');
    for (const tramo of texto.match(/0{5,}|1{5,}/g) ?? []) total += tramo.length - 2;
    for (let i = 0; i + 11 <= n; i++) if (RAROS.includes(texto.slice(i, i + 11))) total += 40;
  }
  for (let f = 0; f < n; f++)
    for (let c = 0; c < n; c++) {
      const v = g[f]![c];
      if (v) negros++;
      if (f && c && v === g[f - 1]![c] && v === g[f]![c - 1] && v === g[f - 1]![c - 1]) total += 3;
    }
  return total + Math.floor(Math.abs((negros * 20) / (n * n) - 10)) * 10;
}

export function codigoQr(texto: string): boolean[][] {
  const bytes = new TextEncoder().encode(texto);
  const version =
    BLOQUES.findIndex((_, i) => bytes.length + (i < 9 ? 2 : 3) <= capacidad(i + 1)) + 1;
  if (version === 0) throw new Error('El texto es muy largo para el código QR');
  const fijo = base(version);
  const n = fijo.length;
  const datos = armarBytes(bytes, version);

  const conDatos = fijo.map((fila) => [...fila]);
  let bit = 0;
  // De a dos columnas, desde abajo a la derecha, subiendo y bajando.
  for (let derecha = n - 1, sube = true; derecha > 0; derecha -= 2, sube = !sube) {
    if (derecha === 6) derecha--;
    for (let k = 0; k < n; k++) {
      const f = sube ? n - 1 - k : k;
      for (const c of [derecha, derecha - 1]) {
        if (fijo[f]![c] !== null) continue;
        conDatos[f]![c] = (((datos[bit >>> 3] ?? 0) >>> (7 - (bit & 7))) & 1) === 1;
        bit++;
      }
    }
  }

  const candidatos = MASCARAS.map((da, m) => {
    const g = conDatos.map((fila, f) =>
      fila.map((v, c) => (fijo[f]![c] === null ? v !== da(f, c) : v)),
    );
    ponerFormato(g, m);
    return { g, cuanto: castigo(g) };
  });
  return candidatos.reduce((a, b) => (b.cuanto < a.cuanto ? b : a)).g as boolean[][];
}

/** El dibujo de un QR para un `<path>`: cada tramo negro de una fila, un rectángulo. */
export function trazoDe(qr: readonly (readonly boolean[])[]): string {
  let d = '';
  qr.forEach((fila, y) => {
    for (let x = 0; x < fila.length; x++) {
      if (!fila[x]) continue;
      const desde = x;
      while (fila[x + 1]) x++;
      const largo = x - desde + 1;
      d += `M${desde} ${y}h${largo}v1h-${largo}z`;
    }
  });
  return d;
}
