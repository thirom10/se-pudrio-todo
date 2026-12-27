/**
 * Controles por modo: qué tecla hace qué para cada jugador y cómo se muestran en la ayuda.
 *
 * De a dos en un teclado, J1 usa la izquierda (WASD + R T F G) y J2 la derecha (flechas + los
 * mismos U I J K de siempre, o el teclado numérico). Ninguna tecla se repite entre los dos.
 * Los pasos al costado de la pelea 3D salen con un toque de arriba o abajo, o con teclas propias al
 * lado de las de moverse.
 */
import { KEYBOARD_MAP } from '../engine/input';
import type { InputFrame } from '../engine/types';
import type { Modo } from './flujo';
import type { Mapa } from './teclado';

/** Botones del joystick como si fueran teclas: `mandos.ts` los manda con estos nombres. */
export const codigoDeMando = (campo: keyof InputFrame): string => `Mando:${campo}`;

const MANDO: Mapa = Object.fromEntries(
  (
    [
      'left',
      'right',
      'up',
      'down',
      'block',
      'punchLight',
      'punchHeavy',
      'kickLight',
      'kickHeavy',
      'grab',
      'tag',
      'sideIn',
      'sideOut',
    ] as const
  ).map((campo) => [codigoDeMando(campo), campo]),
);

const J1_DE_A_DOS: Mapa = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  Space: 'block',
  KeyF: 'punchLight',
  KeyG: 'punchHeavy',
  KeyR: 'kickLight',
  KeyT: 'kickHeavy',
  KeyH: 'grab',
  KeyE: 'sideIn',
  KeyC: 'sideOut',
};

const J2_DE_A_DOS: Mapa = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyL: 'block',
  KeyJ: 'punchLight',
  KeyK: 'punchHeavy',
  KeyU: 'kickLight',
  KeyI: 'kickHeavy',
  KeyO: 'grab',
  Numpad0: 'block',
  Numpad1: 'punchLight',
  Numpad2: 'punchHeavy',
  Numpad4: 'kickLight',
  Numpad5: 'kickHeavy',
  Numpad3: 'grab',
  KeyY: 'sideIn',
  KeyN: 'sideOut',
  Numpad9: 'sideIn',
  Numpad6: 'sideOut',
};

/** Con qué juega alguien. `ambos`: contra la CPU sirven los dos a la vez. */
export type Aparato = 'teclado' | 'mando' | 'ambos';

/**
 * Con qué juega cada uno según cuántos joysticks haya. De a dos con uno solo, J1 lo usa y J2 se
 * queda con el teclado entero; `cambiado` da vuelta los lados.
 */
export function aparatoDe(modo: Modo, jugador: 1 | 2, cuantos: number, cambiado: boolean): Aparato {
  if (cuantos === 0) return 'teclado';
  if (modo !== 'dos') return 'ambos';
  if (cuantos > 1) return 'mando';
  return (jugador === 1) !== cambiado ? 'mando' : 'teclado';
}

/** Teclas de cada jugador, con las acciones del joystick incluidas. */
export function mapaDe(modo: Modo, jugador: 1 | 2, cuantos = 0, cambiado = false): Mapa {
  if (modo !== 'dos') return { ...KEYBOARD_MAP, ...MANDO };
  // Un joystick: el otro tiene todo el teclado para él, con las teclas de siempre.
  if (cuantos === 1)
    return aparatoDe(modo, jugador, cuantos, cambiado) === 'mando' ? MANDO : KEYBOARD_MAP;
  return { ...(jugador === 1 ? J1_DE_A_DOS : J2_DE_A_DOS), ...MANDO };
}

/** De quién es el joystick número `i`: contra la CPU, todos de J1; de a dos, uno de cada uno. */
export function jugadorDeMando(modo: Modo, i: number, cambiado: boolean): 0 | 1 | null {
  if (modo !== 'dos') return 0;
  if (i > 1) return null;
  return (i === 0) !== cambiado ? 0 : 1;
}

/** Los joysticks de cada jugador, para `crearLectorDeMandos`. */
export function repartirMandos<T>(modo: Modo, mandos: readonly T[], cambiado: boolean): [T[], T[]] {
  const de = (j: 0 | 1) => mandos.filter((_, i) => jugadorDeMando(modo, i, cambiado) === j);
  return [de(0), de(1)];
}

/** Cómo se tira el X-ray, para el cartel de la barra llena. `boton` es el nombre en su joystick. */
export function teclasXray(
  modo: Modo,
  jugador: 1 | 2,
  aparato: Aparato = 'teclado',
  boton = 'RT',
  cuantos = 0,
): string {
  if (aparato === 'mando') return boton;
  const teclas = modo === 'dos' && jugador === 1 && cuantos !== 1 ? 'G + T' : 'K + I';
  return aparato === 'ambos' ? `${teclas} o ${boton}` : teclas;
}

/** Cómo se llama cada jugador en el HUD; online, `yo` es el de esta compu. */
export function etiquetaDe(modo: Modo, jugador: 1 | 2, dificultad: string, yo: 1 | 2 = 1): string {
  if (modo === 'dos') return `J${jugador}`;
  if (modo === 'online' || modo === 'equipos') return jugador === yo ? 'VOS' : 'RIVAL';
  if (jugador === 1) return 'VOS';
  return modo === 'practica' ? 'MUÑECO' : `CPU · ${dificultad.toUpperCase()}`;
}

type NombresDeMando = Readonly<
  Record<
    'punchLight' | 'punchHeavy' | 'kickLight' | 'kickHeavy' | 'block' | 'grab' | 'xray' | 'pausa',
    string
  >
>;

/** Acción, J1 y J2 en un solo teclado, y el teclado entero. */
const AYUDA: readonly (readonly [string, string, string, string])[] = [
  ['Moverse', 'A D', '← →', 'A D'],
  ['Correr / esquivar', 'D D / A A', '→ → / ← ←', 'D D / A A'],
  ['Saltar / agacharse', 'W / S', '↑ / ↓', 'W / S'],
  ['Puño / fuerte', 'F / G', 'J / K · 1 / 2', 'J / K'],
  ['Patada / fuerte', 'R / T', 'U / I · 4 / 5', 'U / I'],
  ['Bloquear', 'Espacio o atrás', 'L · 0 o atrás', 'L o atrás'],
  ['Objeto', 'H', 'O · 3', 'H'],
  [
    'Al costado (3D)',
    'W / S cortito · E / C',
    '↑ / ↓ cortito · Y / N · 9 / 6',
    'W / S cortito · E / C',
  ],
  ['X-ray', 'G + T', 'K + I · 2 + 5', 'K + I'],
  ['Pausa', 'Esc', 'Esc', 'Esc'],
];

const ayudaDeMando = (n: NombresDeMando): readonly string[] => [
  'Stick o cruceta',
  'Dos toques',
  'Arriba / abajo',
  `${n.punchLight} / ${n.punchHeavy}`,
  `${n.kickLight} / ${n.kickHeavy}`,
  `${n.block} o atrás`,
  n.grab,
  'Arriba / abajo cortito · stick derecho',
  n.xray,
  n.pausa,
];

/** La tabla de a dos: con un joystick, una columna por jugador; si no, el teclado partido. */
export function ayudaDeADos(
  cuantos: number,
  cambiado: boolean,
  nombres: NombresDeMando,
): { columnas: string[]; filas: string[][] } {
  const mando = ayudaDeMando(nombres);
  if (cuantos !== 1)
    return {
      columnas: ['J1', 'J2', 'Joystick'],
      filas: AYUDA.map(([accion, j1, j2], i) => [accion, j1, j2, mando[i]!]),
    };
  const lado = <T>(m: T, t: T): T[] => (cambiado ? [t, m] : [m, t]);
  return {
    columnas: lado('Joystick', 'Teclado').map((que, i) => `J${i + 1} · ${que}`),
    filas: AYUDA.map(([accion, , , entero], i) => [accion, ...lado(mando[i]!, entero)]),
  };
}
