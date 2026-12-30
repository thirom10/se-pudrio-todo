/** Teclado y joystick para los tanques. La lectura es pura; `engancharControles` la conecta a la ventana. */
import {
  apretado,
  botonesDe,
  leerMenu,
  mandosConectados,
  nombreDeBoton,
  nombresDe,
  unoOElOtro,
} from '../ui/mandos';
import type { EstadoMando } from '../ui/mandos';
import type { Fuente, Lado } from '../local/controles';
import type { Mando } from './bits';

type Orden =
  | 'avanza'
  | 'retrocede'
  | 'izquierda'
  | 'derecha'
  | 'dispara'
  | 'atras'
  | 'cambia'
  | 'mapa'
  | 'centra'
  | 'apuntaIzquierda'
  | 'apuntaDerecha';

export const TECLAS: Readonly<Record<string, Orden>> = {
  KeyW: 'avanza',
  ArrowUp: 'avanza',
  KeyS: 'retrocede',
  ArrowDown: 'retrocede',
  KeyA: 'izquierda',
  ArrowLeft: 'izquierda',
  KeyD: 'derecha',
  ArrowRight: 'derecha',
  Space: 'dispara',
  KeyJ: 'dispara',
  KeyC: 'atras',
  KeyK: 'atras',
  KeyQ: 'cambia',
  KeyM: 'mapa',
  KeyR: 'centra',
};

/** Dos en el mismo teclado, sin mouse: la torreta se gira con dos teclas. Ninguna es de los dos. */
const IZQUIERDA: Readonly<Record<string, Orden>> = {
  ...{ KeyW: 'avanza', KeyS: 'retrocede', KeyA: 'izquierda', KeyD: 'derecha' },
  ...{ KeyQ: 'apuntaIzquierda', KeyE: 'apuntaDerecha', KeyR: 'centra' },
  ...{ Space: 'dispara', KeyF: 'dispara', KeyG: 'atras', KeyT: 'mapa', KeyH: 'cambia' },
};
const DERECHA: Readonly<Record<string, Orden>> = {
  ...{ ArrowUp: 'avanza', ArrowDown: 'retrocede', ArrowLeft: 'izquierda', ArrowRight: 'derecha' },
  ...{ KeyU: 'apuntaIzquierda', KeyO: 'apuntaDerecha', KeyP: 'centra' },
  ...{ KeyL: 'dispara', KeyK: 'atras', KeyI: 'mapa', KeyJ: 'cambia' },
  ...{ Numpad4: 'apuntaIzquierda', Numpad6: 'apuntaDerecha', Numpad5: 'centra' },
  ...{ Numpad0: 'dispara', Numpad2: 'atras', Numpad8: 'mapa', Numpad1: 'cambia' },
};
export const TECLADOS: Readonly<Record<Lado, Readonly<Record<string, Orden>>>> = {
  entero: TECLAS,
  izquierda: IZQUIERDA,
  derecha: DERECHA,
};
/** Para la ayuda: qué hace cada tecla de cada uno. */
export const TECLAS_PARA_DOS = [
  ['Avanzar y marcha atrás', 'W S', '↑ ↓'],
  ['Doblar', 'A D', '← →'],
  ['Disparar', 'Espacio o F', 'L o Num 0'],
  ['Girar la torreta', 'Q E', 'U O o Num 4 6'],
  ['Torreta al frente', 'R', 'P o Num 5'],
  ['Mirar para atrás', 'G', 'K o Num 2'],
  ['Mapa', 'T', 'I o Num 8'],
  ['Ya sin tanque, mirar a otro', 'H', 'J o Num 1'],
] as const;
/** Con las teclas la torreta va más despacio que con el stick a fondo: si no, no se le acierta a nada. */
const APUNTA = 0.45;

/** Lo que se maneja y, aparte, lo que solo cambia lo que uno ve. */
export interface Pedido extends Omit<Mando, 'mira'> {
  atras: boolean;
  cambia: boolean;
  mapa: boolean;
  /** Que la cámara y la torreta vuelvan al frente del tanque. */
  centra: boolean;
  /** Cuánto pide mover la mirada el stick derecho, de -1 a 1: a la izquierda y para arriba. */
  ojeaX: number;
  ojeaY: number;
}

export function pedidoDeTeclas(teclas: Iterable<string>, mapa = TECLAS): Pedido {
  const pide = new Set<Orden>();
  for (const t of teclas) if (mapa[t]) pide.add(mapa[t]);
  const uno = (a: Orden, b: Orden) => (pide.has(a) ? 1 : 0) - (pide.has(b) ? 1 : 0);
  return {
    avanza: uno('avanza', 'retrocede'),
    gira: uno('izquierda', 'derecha'),
    dispara: pide.has('dispara'),
    atras: pide.has('atras'),
    cambia: pide.has('cambia'),
    mapa: pide.has('mapa'),
    centra: pide.has('centra'),
    ojeaX: uno('apuntaIzquierda', 'apuntaDerecha') * APUNTA,
    ojeaY: 0,
  };
}

const MUERTA = 0.18;
const SELECT = 8;
const R3 = 11;

/** Lo que pide el stick en un eje: nada cerca del medio, y desde ahí de a poco. */
const eje = (v = 0): number =>
  Math.abs(v) < MUERTA ? 0 : Math.max(-1, Math.min(1, ((v - Math.sign(v) * MUERTA) / 0.8) * 1.05));

/** Cerca del medio, más suave, para apuntar fino. Y al revés que el eje: a la izquierda y para arriba suma. */
const fino = (v: number): number => v * -Math.abs(v) || 0;

/** Con los botones de las peleas, así lo configurado en Controles vale también acá. */
export function pedidoDeMando(m: EstadoMando): Pedido {
  const b = botonesDe(m);
  const cruz = leerMenu(m);
  const comun = m.mapping === undefined || m.mapping === 'standard';
  const [x, y] = [eje(m.axes[0]), eje(m.axes[1])];
  const uno = (a: 'up' | 'left', c: 'down' | 'right') =>
    (cruz.has(a) ? 1 : 0) - (cruz.has(c) ? 1 : 0);
  return {
    // La cruceta va a fondo; el stick, según cuánto se lo mueva.
    avanza: x || y ? -y : uno('up', 'down'),
    gira: x || y ? -x : uno('left', 'right'),
    dispara: apretado(m, b.kickLight) || apretado(m, b.punchLight) || apretado(m, b.xray),
    atras: apretado(m, b.block),
    cambia: apretado(m, b.tag),
    mapa: apretado(m, SELECT),
    centra: apretado(m, R3),
    // En los genéricos no se sabe cuáles son los ejes del stick derecho.
    ojeaX: comun ? fino(eje(m.axes[2])) : 0,
    ojeaY: comun ? fino(eje(m.axes[3])) : 0,
  };
}

const masFuerte = (a: number, b: number) => (Math.abs(b) > Math.abs(a) ? b : a);

/** Hay joysticks que el navegador ve dos veces: sumados doblarían de más, así que vale el que más pide. */
export const juntar = (todos: readonly Pedido[]): Pedido => ({
  avanza: todos.reduce((v, p) => masFuerte(v, p.avanza), 0),
  gira: todos.reduce((v, p) => masFuerte(v, p.gira), 0),
  dispara: todos.some((p) => p.dispara),
  atras: todos.some((p) => p.atras),
  cambia: todos.some((p) => p.cambia),
  mapa: todos.some((p) => p.mapa),
  centra: todos.some((p) => p.centra),
  ojeaX: todos.reduce((v, p) => masFuerte(v, p.ojeaX), 0),
  ojeaY: todos.reduce((v, p) => masFuerte(v, p.ojeaY), 0),
});

/** Desde cuánto para atrás cuenta como reversa: menos que esto es el stick apenas torcido. */
const REVERSA = 0.25;

/** En reversa se dobla como en un auto: apretando para la izquierda, la cola va para la izquierda. */
export const comoUnAuto = (p: Pedido): Pedido =>
  // `|| 0`: sin doblar, que no quede un cero negativo.
  p.avanza <= -REVERSA ? { ...p, gira: -p.gira || 0 } : p;

/** Qué hace cada tecla y cada botón, para la ayuda. */
export function ayudaDeManejo(m: EstadoMando | undefined): [string, string, string][] {
  const n = nombresDe(m);
  return [
    ['Avanzar y marcha atrás', 'W S o ↑ ↓', 'Stick o cruceta'],
    ['Doblar', 'A D o ← →', 'Stick o cruceta'],
    ['Mover la cámara y apuntar', 'Mouse', m?.celular ? 'Apuntar' : 'Stick derecho'],
    ['Disparar o usar el poder', 'Clic, Espacio o J', unoOElOtro(n.kickLight, n.xray)],
    ['Volver la mira al frente', 'R', nombreDeBoton(m, R3)],
    ['Mirar para atrás', 'C o K', n.block],
    ['Ver el mapa entero', 'M', nombreDeBoton(m, SELECT)],
    ['Ya sin tanque, mirar a otro', 'Q', n.tag],
    ['Pausa', 'Esc', n.pausa],
  ];
}

export interface Controles {
  /** Lo que se pide en este tick: un toque muy corto sale igual, una vez. */
  leer: () => Pedido;
  /** Lo mismo para varios en la misma compu; `null`, el que se quedó sin control. */
  leerTodos: (fuentes: readonly (Fuente | null)[]) => (Pedido | null)[];
  soltar: () => void;
}

/** De a varios escucha las de cualquiera; de quién es cada una se ve al leer. */
export const esDeAlguno = (code: string): boolean =>
  Object.values(TECLADOS).some((mapa) => mapa[code] !== undefined);

export function engancharControles(
  jugando: () => boolean,
  ventana: Window = window,
  /** Con uno solo, las teclas que son del que comparte el teclado no hacen nada. */
  sirve: (code: string) => boolean = (code) => TECLAS[code] !== undefined,
): Controles {
  const apretadas = new Set<string>();
  /** Se apretaron y todavía no salieron en ningún tick. */
  const nuevas = new Set<string>();
  const abajo = (e: KeyboardEvent) => {
    // Quedó apretado de la partida: que no elija el primer botón de la tabla.
    if (e.code === 'Space' && e.repeat) e.preventDefault();
    if (!jugando() || !sirve(e.code) || e.ctrlKey || e.metaKey) return;
    // Que las flechas y el espacio no muevan la página ni aprieten un botón.
    e.preventDefault();
    if (!e.repeat) nuevas.add(e.code);
    apretadas.add(e.code);
  };
  const arriba = (e: KeyboardEvent) => void apretadas.delete(e.code);
  const limpiar = () => {
    apretadas.clear();
    nuevas.clear();
  };
  ventana.addEventListener('keydown', abajo);
  ventana.addEventListener('keyup', arriba);
  ventana.addEventListener('blur', limpiar);
  const leerTodos: Controles['leerTodos'] = (fuentes) => {
    const teclas = [...apretadas, ...nuevas];
    nuevas.clear();
    return fuentes.map((f) => {
      if (!f) return null;
      const deTeclas = f.lado ? [pedidoDeTeclas(teclas, TECLADOS[f.lado])] : [];
      return comoUnAuto(juntar([...deTeclas, ...f.mandos.map(pedidoDeMando)]));
    });
  };
  return {
    leer: () => leerTodos([{ lado: 'entero', mandos: mandosConectados() }])[0]!,
    leerTodos,
    soltar: () => {
      ventana.removeEventListener('keydown', abajo);
      ventana.removeEventListener('keyup', arriba);
      ventana.removeEventListener('blur', limpiar);
    },
  };
}
