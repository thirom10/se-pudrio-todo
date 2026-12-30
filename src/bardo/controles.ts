/** Teclado y joystick del todos contra todos. La lectura es pura; `engancharControles` la conecta. */
import { KEYBOARD_MAP } from '../engine/input';
import type { InputFrame } from '../engine/types';
import type { Fuente, Lado } from '../local/controles';
import { aBits } from '../online/entradas';
import {
  apretado,
  claveDeMando,
  leerMando,
  mandosConectados,
  nombreDeBoton,
  nombresDe,
} from '../ui/mandos';
import type { EstadoMando } from '../ui/mandos';
import { crearTeclado, escucharTeclado } from '../ui/teclado';
import type { Mapa } from '../ui/teclado';
import { deBits } from '../online/entradas';

/** Los golpes van donde siempre. Espacio salta y Shift corre; las flechas también caminan. */
export const TECLAS: Mapa = {
  ...Object.fromEntries(
    Object.entries(KEYBOARD_MAP).filter(([, que]) => que !== 'sideIn' && que !== 'sideOut'),
  ),
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  Space: 'sideIn',
  ShiftLeft: 'sideOut',
  ShiftRight: 'sideOut',
};

/** Dos en el mismo teclado: los golpes, como en las peleas de a dos. Ninguna tecla es de los dos. */
const IZQUIERDA: Mapa = {
  ...{ KeyW: 'up', KeyA: 'left', KeyS: 'down', KeyD: 'right' },
  ...{ KeyF: 'punchLight', KeyG: 'punchHeavy', KeyR: 'kickLight', KeyT: 'kickHeavy' },
  ...{ Space: 'block', KeyH: 'grab', KeyQ: 'tag', KeyE: 'sideIn', KeyC: 'sideOut' },
};
const DERECHA: Mapa = {
  ...{ ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right' },
  ...{ KeyJ: 'punchLight', KeyK: 'punchHeavy', KeyU: 'kickLight', KeyI: 'kickHeavy' },
  ...{ KeyL: 'block', KeyO: 'grab', KeyY: 'tag', KeyP: 'sideIn', KeyN: 'sideOut' },
  ...{ Numpad1: 'punchLight', Numpad2: 'punchHeavy', Numpad4: 'kickLight', Numpad5: 'kickHeavy' },
  ...{ Numpad0: 'block', Numpad3: 'grab', Numpad7: 'tag', Numpad6: 'sideIn', Numpad9: 'sideOut' },
};
export const TECLADOS: Readonly<Record<Lado, Mapa>> = {
  entero: TECLAS,
  izquierda: IZQUIERDA,
  derecha: DERECHA,
};
/** Para la ayuda: qué hace cada tecla de cada uno. */
export const TECLAS_PARA_DOS = [
  ['Moverse (dos toques, correr)', 'W A S D', 'Las flechas'],
  ['Saltar y correr', 'E y C', 'P y N o Num 6 y 9'],
  ['Puño y puño fuerte', 'F y G', 'J y K o Num 1 y 2'],
  ['Patada y patada fuerte', 'R y T', 'U e I o Num 4 y 5'],
  ['Cubrirse', 'Espacio', 'L o Num 0'],
  ['Agarrar, levantar y tirar', 'H', 'O o Num 3'],
  ['Cambiar de rival', 'Q', 'Y o Num 7'],
  ['¡Se pudrió! (barra llena)', 'G + T', 'K + I o Num 2 + 5'],
] as const;

const L3 = 10;
const R3 = 11;

/**
 * El joystick, con los botones de las peleas. Saltar es el stick derecho para arriba, o apretarlo; correr,
 * apretar el izquierdo o dos toques.
 */
export function bitsDeMando(m: EstadoMando, antes: number): number {
  const previo = deBits(antes);
  const estaba = new Set((Object.keys(previo) as (keyof InputFrame)[]).filter((k) => previo[k]));
  const pide = leerMando(m, estaba);
  // En las peleas 3D el stick derecho para abajo es otra cosa.
  pide.delete('sideOut');
  if (apretado(m, L3)) pide.add('sideOut');
  if (apretado(m, R3)) pide.add('sideIn');
  return aBits(Object.fromEntries([...pide].map((k) => [k, true])) as unknown as InputFrame);
}

/** Qué hace cada tecla y cada botón, para la ayuda. */
export function ayudaDePelea(m: EstadoMando | undefined): [string, string, string][] {
  const n = nombresDe(m);
  return [
    ['Moverse', 'W A S D', 'Stick o cruceta'],
    ['Correr', 'Dos toques o Shift', `Dos toques o ${nombreDeBoton(m, L3)}`],
    ['Saltar', 'Espacio', m?.celular ? nombreDeBoton(m, R3) : 'Stick derecho'],
    ['Puño y puño fuerte', 'J y K', `${n.punchLight} y ${n.punchHeavy}`],
    ['Patada y patada fuerte', 'U e I', `${n.kickLight} y ${n.kickHeavy}`],
    ['Cubrirse (de frente)', 'L', n.block],
    ['Devolver el golpe', 'L justo a tiempo', `${n.block} justo a tiempo`],
    ['Gancho y barrida', 'L + J y L + U', `${n.block} + ${n.punchLight} y ${n.kickLight}`],
    ['Especiales', 'L + K y L + I', `${n.block} + ${n.punchHeavy} y ${n.kickHeavy}`],
    ['Agarrar, o levantar y tirar', 'H', n.grab],
    ['Pegar con lo que tenés', 'J y K', `${n.punchLight} y ${n.punchHeavy}`],
    ['Pedirle algo a la gente', 'H, contra el borde', `${n.grab}, contra el borde`],
    ['Cambiar de rival', 'Q', n.tag],
    ['¡Se pudrió! (barra llena)', 'K + I', n.xray],
  ];
}
/** Lo que se puede hacer con uno agarrado. */
export function ayudaDeAgarre(m: EstadoMando | undefined): [string, string, string][] {
  const n = nombresDe(m);
  return [
    ['Arrastrarlo', 'W A S D', 'Stick o cruceta'],
    ['Rodillazo', 'J o U', `${n.punchLight} o ${n.kickLight}`],
    ['Estamparlo contra el piso', 'K', n.punchHeavy],
    ['Tirarlo para donde apretás', 'H o I', `${n.grab} o ${n.kickHeavy}`],
    ['Zafar si te agarran', 'H a tiempo, o de todo', `${n.grab} a tiempo, o de todo`],
  ];
}

export interface Controles {
  /** Los botones de este tick. Un toque muy corto sale igual, una vez. */
  leer: () => number;
  /** Lo mismo para varios en la misma compu; `null`, el que se quedó sin control. */
  leerTodos: (fuentes: readonly (Fuente | null)[]) => (number | null)[];
  soltar: () => void;
}

export function engancharControles(jugando: () => boolean, ventana: Window = window): Controles {
  const lados = ['entero', 'izquierda', 'derecha'] as const;
  const teclados = lados.map((lado) => crearTeclado(TECLADOS[lado]));
  const soltar = escucharTeclado(teclados, jugando, ventana);
  /** Lo último que pidió cada joystick: el stick se suelta más abajo de donde se aprieta. */
  let deMandos = new Map<string, number>();
  const leerTodos: Controles['leerTodos'] = (fuentes) => {
    // Se leen los tres, así ninguno se queda con un toque viejo si alguien cambia de control.
    const teclas = teclados.map((t) => aBits(t.input()));
    const antes = deMandos;
    deMandos = new Map();
    return fuentes.map((f) => {
      if (!f) return null;
      let bits = f.lado ? teclas[lados.indexOf(f.lado)]! : 0;
      for (const m of f.mandos) {
        const clave = claveDeMando(m);
        const suyos = bitsDeMando(m, antes.get(clave) ?? 0);
        deMandos.set(clave, suyos);
        bits |= suyos;
      }
      return bits;
    });
  };
  return {
    leer: () => leerTodos([{ lado: 'entero', mandos: mandosConectados() }])[0]!,
    leerTodos,
    soltar,
  };
}
