/**
 * Joysticks con la Gamepad API. El primero es de J1 y el segundo de J2; el teclado sigue andando
 * al mismo tiempo. La lectura es pura (`leerMando`); `Mandos` la compara con la anterior y avisa
 * qué se apretó y qué se soltó, como si fueran teclas.
 */
import type { InputFrame } from '../engine/types';
import { codigoDeMando } from './controles';
import type { Teclado } from './teclado';

/** Lo que hace falta de un `Gamepad`. */
export interface EstadoMando {
  readonly buttons: readonly { readonly pressed: boolean; readonly value?: number }[];
  readonly axes: readonly number[];
}

/** Cuánto hay que mover el stick para que cuente. */
const ZONA_MUERTA = 0.5;

/** Mapeo estándar: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 7 RT, 9 Start, 12-15 cruceta. */
export const BOTON = { a: 0, start: 9, arriba: 12, abajo: 13, izquierda: 14, derecha: 15 } as const;

const apretado = (m: EstadoMando, i: number): boolean =>
  !!m.buttons[i] && (m.buttons[i].pressed || (m.buttons[i].value ?? 0) > 0.5);

/** Acciones apretadas en el joystick. El gatillo derecho aprieta los dos fuertes: X-ray. */
export function leerMando(m: EstadoMando): Set<keyof InputFrame> {
  const out = new Set<keyof InputFrame>();
  const [x = 0, y = 0] = m.axes;
  if (apretado(m, BOTON.izquierda) || x < -ZONA_MUERTA) out.add('left');
  if (apretado(m, BOTON.derecha) || x > ZONA_MUERTA) out.add('right');
  if (apretado(m, BOTON.arriba) || y < -ZONA_MUERTA) out.add('up');
  if (apretado(m, BOTON.abajo) || y > ZONA_MUERTA) out.add('down');
  if (apretado(m, 2)) out.add('punchLight');
  if (apretado(m, 3)) out.add('punchHeavy');
  if (apretado(m, 0)) out.add('kickLight');
  if (apretado(m, 1)) out.add('kickHeavy');
  if (apretado(m, 4)) out.add('grab');
  if (apretado(m, 5)) out.add('block');
  if (apretado(m, 7)) out.add('punchHeavy').add('kickHeavy');
  return out;
}

/** Joysticks conectados, en orden de conexión. */
export function mandosConectados(): Gamepad[] {
  try {
    return [...navigator.getGamepads()].filter((m): m is Gamepad => !!m?.connected);
  } catch {
    return []; // Navegador sin joysticks o página sin permiso.
  }
}

/** Pasa los joysticks a los teclados de cada jugador. Llamar una vez por cuadro. */
export function crearLectorDeMandos(
  teclados: readonly Teclado[],
): (mandos?: readonly EstadoMando[]) => void {
  const antes = teclados.map(() => new Set<keyof InputFrame>());
  return (mandos = mandosConectados()) => {
    teclados.forEach((teclado, i) => {
      const m = mandos[i];
      // Desconectado: se suelta todo lo que tenía apretado.
      const ahora = m ? leerMando(m) : new Set<keyof InputFrame>();
      for (const c of ahora) if (!antes[i]!.has(c)) teclado.abajo(codigoDeMando(c));
      for (const c of antes[i]!) if (!ahora.has(c)) teclado.arriba(codigoDeMando(c));
      antes[i] = ahora;
    });
  };
}
