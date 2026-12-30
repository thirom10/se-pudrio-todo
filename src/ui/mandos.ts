/**
 * Joysticks con la Gamepad API. La lectura es pura (`leerMando`, `leerMenu`); `crearLectorDeMandos`
 * la compara con la anterior y le avisa a cada jugador qué se apretó y qué se soltó, como si fueran
 * teclas. Quién usa cada joystick lo decide `repartir` (`controles.ts`).
 */
import type { InputFrame } from '../engine/types';
import { codigoDeMando } from './controles';
import type { Teclado } from './teclado';

/** Lo que hace falta de un `Gamepad`. */
export interface EstadoMando {
  readonly buttons: readonly { readonly pressed: boolean; readonly value?: number }[];
  readonly axes: readonly number[];
  readonly id?: string;
  /** `standard` si el navegador ya sabe dónde está cada botón; vacío en muchos genéricos. */
  readonly mapping?: string;
  /** Es un celular (`src/celulares`): cómo se llama cada botón en su pantalla. */
  readonly celular?: Readonly<Record<number, string>>;
  /** El lugar que le dio el navegador: es el mismo mientras no se desenchufe. */
  readonly index?: number;
  /** El que no cambia aunque se corte y vuelva; solo los celulares. */
  readonly clave?: string;
  /** Un celular que se cortó: conserva su lugar, pero no hay nadie apretando. */
  readonly cortado?: boolean;
}

/** Para saber que un joystick es el de antes, aunque cambie el orden en la lista. */
export const claveDeMando = (m: EstadoMando): string => m.clave ?? `joystick:${m.index ?? 0}`;

/** Lo que se puede poner en un botón. */
export type Accion =
  | 'punchLight'
  | 'punchHeavy'
  | 'kickLight'
  | 'kickHeavy'
  | 'block'
  | 'grab'
  | 'xray'
  | 'tag'
  | 'pausa';
export const ACCIONES: readonly (readonly [Accion, string])[] = [
  ['punchLight', 'Puño'],
  ['punchHeavy', 'Puño fuerte'],
  ['kickLight', 'Patada'],
  ['kickHeavy', 'Patada fuerte'],
  ['block', 'Bloquear'],
  ['grab', 'Objeto'],
  ['xray', 'X-ray'],
  ['tag', 'Relevo (equipos)'],
  ['pausa', 'Pausa'],
];
/** Número de botón de cada acción. */
export type Botones = Readonly<Record<Accion, number>>;

/** Mapeo estándar: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 9 Start. */
const ESTANDAR: Botones = {
  punchLight: 2,
  punchHeavy: 3,
  kickLight: 0,
  kickHeavy: 1,
  grab: 4,
  block: 5,
  xray: 7,
  tag: 6,
  pausa: 9,
};
/** Los USB genéricos numeran los cuatro de la derecha al revés: 1 △, 2 ○, 3 ✕, 4 □. */
const GENERICO: Botones = { ...ESTANDAR, punchLight: 3, punchHeavy: 0, kickLight: 2 };
const SELECT = 8;
/** La cruceta en el mapeo estándar. */
const CRUCETA = { up: 12, down: 13, left: 14, right: 15 } as const;

/** Cuánto hay que mover el stick para que cuente, y hasta dónde tiene que volver para soltarse. */
const APRIETA = 0.5;
const SUELTA = 0.35;
/** Para saltar hay que subirlo un poco más: caminando es fácil irse apenas para arriba. */
const SALTA = 0.6;

const esEstandar = (m: EstadoMando): boolean => m.mapping === undefined || m.mapping === 'standard';

export const apretado = (m: EstadoMando, i: number): boolean =>
  !!m.buttons[i] && (m.buttons[i].pressed || (m.buttons[i].value ?? 0) > 0.5);

// ---------- Botones a gusto, guardados por modelo de joystick ----------

const CLAVE = 'spt.mandos';
let propios: Record<string, Botones> | null = null;

/**
 * Los que se configuraron antes de que existiera el relevo no lo tienen: va en el primer botón que no
 * estén usando, para no pisarles ninguno.
 */
function conRelevo(b: Partial<Botones> | null): Partial<Botones> | null {
  if (!b || b.tag !== undefined) return b;
  const usados = Object.values(b);
  return { ...b, tag: [6, 7, 4, 5, 10, 11, SELECT].find((i) => !usados.includes(i)) ?? 12 };
}

/** Lee lo guardado; lo que no se entienda se ignora y quedan los de fábrica. */
export function leerPropios(texto: string | null): Record<string, Botones> {
  try {
    const todo = JSON.parse(texto ?? '{}') as Record<string, Partial<Botones> | null>;
    return Object.fromEntries(
      Object.entries(todo)
        .map(([id, b]) => [id, conRelevo(b)] as const)
        .filter((e): e is [string, Botones] =>
          ACCIONES.every(([a]) => Number.isInteger(e[1]?.[a]) && e[1]![a]! >= 0),
        ),
    );
  } catch {
    return {};
  }
}

function guardados(): Record<string, Botones> {
  if (!propios) {
    try {
      propios = leerPropios(localStorage.getItem(CLAVE));
    } catch {
      propios = {}; // Sin permiso para guardar: solo por esta vez.
    }
  }
  return propios;
}

/** Guarda los botones de un modelo; `null` vuelve a los de fábrica. */
export function guardarBotones(id: string, botones: Botones | null): void {
  const nuevos = { ...guardados() };
  if (botones) nuevos[id] = botones;
  else delete nuevos[id];
  propios = nuevos;
  try {
    localStorage.setItem(CLAVE, JSON.stringify(nuevos));
  } catch {
    // Sin permiso para guardar: queda hasta cerrar la página.
  }
}

export const tienePropios = (m: EstadoMando): boolean => !!guardados()[m.id ?? ''];

/** Un celular dice en cada botón lo que hace: no hay nada que configurar. */
export const botonesDe = (m: EstadoMando): Botones =>
  m.celular ? ESTANDAR : (guardados()[m.id ?? ''] ?? (esEstandar(m) ? ESTANDAR : GENERICO));

/** Botones que no se pueden usar para otra cosa: la cruceta. */
export const esDeCruceta = (m: EstadoMando, i: number): boolean =>
  esEstandar(m) && Object.values(CRUCETA).some((n) => n === i);

// ---------- Cómo se llama cada botón ----------

const NOMBRES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'L3', 'R3'],
  play: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3'],
} as const;

export function nombreDeBoton(m: EstadoMando | undefined, i: number): string {
  if (m?.celular) return m.celular[i] ?? '—';
  if (m && !esEstandar(m)) return `Botón ${i + 1}`;
  const id = m?.id ?? '';
  const marca = /054c|playstation|dualshock|dualsense|sony/i.test(id)
    ? 'play'
    : /057e|nintendo|joy-con/i.test(id)
      ? 'nintendo'
      : 'xbox';
  return NOMBRES[marca][i] ?? `Botón ${i + 1}`;
}

/** Nombre del joystick sin los códigos que le pega el navegador. */
export const nombreDeMando = (id = ''): string =>
  id
    .replace(/\(.*?\)/g, '')
    .replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '')
    .trim() || 'Joystick';

/** Nombre del botón de cada acción; sin joystick, los de uno de Xbox. */
export function nombresDe(m: EstadoMando | undefined): Readonly<Record<Accion, string>> {
  const b = m ? botonesDe(m) : ESTANDAR;
  return Object.fromEntries(ACCIONES.map(([a]) => [a, nombreDeBoton(m, b[a])])) as Record<
    Accion,
    string
  >;
}

/** El que elige en los menús: el de abajo de los cuatro (en un genérico, el de la patada). */
const botonElegir = (m: EstadoMando): number => (esEstandar(m) ? 0 : botonesDe(m).kickLight);
const botonVolver = (m: EstadoMando): number => (esEstandar(m) ? 1 : botonesDe(m).kickHeavy);
export const nombreElegir = (m: EstadoMando | undefined): string =>
  m?.celular ? 'Elegir' : nombreDeBoton(m, m ? botonElegir(m) : 0);
/** En los selectores. */
export const nombreSelect = (m: EstadoMando | undefined): string =>
  m?.celular ? 'Opciones' : nombreDeBoton(m, SELECT);

/** «A o B»; si el joystick no tiene el segundo, uno solo. */
export const unoOElOtro = (a: string, b: string): string =>
  b === '—' || a === b ? a : `${a} o ${b}`;

// ---------- Lectura ----------

type Lado = 'left' | 'right' | 'up' | 'down';

/**
 * Cruceta de los que no son estándar: o viene en un solo eje con ocho posiciones (Windows) o en dos
 * ejes aparte (Linux). Suelta, el primero marca algo fuera de -1..1.
 */
function crucetaSuelta(m: EstadoMando): Lado[] {
  // -1 es arriba y va girando de a octavos como un reloj; cualquier otro valor no es una cruceta.
  const giro = (((m.axes[9] ?? NaN) + 1) * 7) / 2;
  const octavo = Math.round(giro);
  if (octavo >= 0 && octavo <= 7 && Math.abs(giro - octavo) < 0.1) {
    return (
      [
        ['up'],
        ['up', 'right'],
        ['right'],
        ['down', 'right'],
        ['down'],
        ['down', 'left'],
        ['left'],
        ['up', 'left'],
      ] as Lado[][]
    )[octavo]!;
  }
  if (m.axes.length !== 8) return [];
  const [x, y] = [m.axes[6]!, m.axes[7]!];
  const out: Lado[] = [];
  if (Math.abs(x) > APRIETA) out.push(x < 0 ? 'left' : 'right');
  if (Math.abs(y) > APRIETA) out.push(y < 0 ? 'up' : 'down');
  return out;
}

/**
 * Direcciones apretadas, con la cruceta o el stick izquierdo. `antes` es lo que estaba apretado: el
 * stick se suelta más abajo de donde se aprieta, para que un temblor no cuente como dos toques.
 */
function direcciones(m: EstadoMando, antes: ReadonlySet<string>): Set<Lado> {
  const out = new Set<Lado>();
  const [x = 0, y = 0] = m.axes;
  const stick = (lado: Lado, cuanto: number, desde = APRIETA) => {
    if (cuanto > (antes.has(lado) ? SUELTA : desde)) out.add(lado);
  };
  stick('left', -x);
  stick('right', x);
  stick('up', -y, SALTA);
  stick('down', y);
  if (esEstandar(m))
    for (const lado of ['left', 'right', 'up', 'down'] as const)
      if (apretado(m, CRUCETA[lado])) out.add(lado);
  if (!esEstandar(m)) for (const lado of crucetaSuelta(m)) out.add(lado);
  return out;
}

const NADA: ReadonlySet<string> = new Set();

/** Acciones de pelea apretadas en el joystick. El del X-ray aprieta los dos fuertes. */
export function leerMando(
  m: EstadoMando,
  antes: ReadonlySet<string> = NADA,
): Set<keyof InputFrame> {
  const out = new Set<keyof InputFrame>(direcciones(m, antes));
  const b = botonesDe(m);
  for (const a of [
    'punchLight',
    'punchHeavy',
    'kickLight',
    'kickHeavy',
    'block',
    'grab',
    'tag',
  ] as const)
    if (apretado(m, b[a])) out.add(a);
  if (apretado(m, b.xray)) out.add('punchHeavy').add('kickHeavy');
  // Pelea 3D: el stick derecho para arriba va al fondo. En los que no son estándar no se sabe cuál es.
  const alto = esEstandar(m) ? (m.axes[3] ?? 0) : 0;
  if (-alto > (antes.has('sideIn') ? SUELTA : APRIETA)) out.add('sideIn');
  if (alto > (antes.has('sideOut') ? SUELTA : APRIETA)) out.add('sideOut');
  return out;
}

export type OrdenDeMenu = Lado | 'elegir' | 'volver' | 'pausa' | 'select';

/** Lo mismo para los menús. */
export function leerMenu(m: EstadoMando, antes: ReadonlySet<string> = NADA): Set<OrdenDeMenu> {
  const out = new Set<OrdenDeMenu>(direcciones(m, antes));
  if (apretado(m, botonElegir(m))) out.add('elegir');
  if (apretado(m, botonVolver(m))) out.add('volver');
  if (apretado(m, botonesDe(m).pausa)) out.add('pausa');
  if (apretado(m, SELECT)) out.add('select');
  return out;
}

/** Los celulares que hacen de joystick. Los pone `src/celulares`. */
let deCelulares: () => readonly EstadoMando[] = () => [];
export const sumarMandos = (leer: () => readonly EstadoMando[]): void => {
  deCelulares = leer;
};

/** Todos los joysticks: primero los enchufados y después los celulares. */
export const mandosConectados = (): EstadoMando[] => [...enchufados(), ...deCelulares()];

/** En orden de conexión. Aparecen recién al apretarles un botón. */
function enchufados(): Gamepad[] {
  try {
    // Algunos teclados y volantes raros se anuncian como joystick: con menos de seis botones, no.
    return [...navigator.getGamepads()].filter(
      (m): m is Gamepad => !!m?.connected && m.buttons.length >= 6,
    );
  } catch {
    return []; // Navegador sin joysticks o página sin permiso.
  }
}

/** Pasa los joysticks de cada jugador a su teclado. Llamar una vez por cuadro. */
export function crearLectorDeMandos(
  teclados: readonly Teclado[],
): (porJugador: readonly (readonly EstadoMando[])[]) => void {
  const antes = teclados.map(() => new Set<keyof InputFrame>());
  return (porJugador) => {
    teclados.forEach((teclado, i) => {
      // Desconectado: se suelta todo lo que tenía apretado.
      const ahora = new Set((porJugador[i] ?? []).flatMap((m) => [...leerMando(m, antes[i])]));
      for (const c of ahora) if (!antes[i]!.has(c)) teclado.abajo(codigoDeMando(c));
      for (const c of antes[i]!) if (!ahora.has(c)) teclado.arriba(codigoDeMando(c));
      antes[i] = ahora;
    });
  };
}
