/**
 * Varios en la misma compu: quién juega con qué. Un control es una mitad del teclado, un joystick o un celular. Puro.
 */
import { claveDeMando, leerMenu } from '../ui/mandos';
import type { EstadoMando, OrdenDeMenu } from '../ui/mandos';

/** Con más, a cada uno le queda muy poca pantalla. */
export const MAX_LOCALES = 4;

/** `WASD`, `FLECHAS` o la clave de un joystick o un celular (`claveDeMando`). */
export type Control = string;
export const WASD: Control = 'teclado:wasd';
export const FLECHAS: Control = 'teclado:flechas';
export const esTeclado = (c: Control): boolean => c === WASD || c === FLECHAS;

/** Qué parte del teclado usa alguien. */
export type Lado = 'entero' | 'izquierda' | 'derecha';

/** Si hay uno solo con el teclado, lo tiene entero. */
export function ladoDe(controles: readonly Control[], c: Control): Lado | null {
  if (!esTeclado(c)) return null;
  if (controles.filter(esTeclado).length < 2) return 'entero';
  return c === WASD ? 'izquierda' : 'derecha';
}

/** De dónde salen los botones de alguien. */
export interface Fuente {
  lado: Lado | null;
  mandos: readonly EstadoMando[];
}

const conectado = (mandos: readonly EstadoMando[], c: Control) =>
  mandos.find((m) => claveDeMando(m) === c && !m.cortado);

/** Una por jugador; `null` si su control no está: a ese lo maneja la CPU hasta que vuelva. */
export const fuentesDe = (
  controles: readonly Control[],
  mandos: readonly EstadoMando[],
): (Fuente | null)[] =>
  controles.map((c) => {
    if (esTeclado(c)) return { lado: ladoDe(controles, c), mandos: [] };
    const m = conectado(mandos, c);
    return m ? { lado: null, mandos: [m] } : null;
  });

/** Los que se quedaron sin control, por número de jugador. */
export const sinControl = (
  controles: readonly Control[],
  mandos: readonly EstadoMando[],
): number[] => controles.flatMap((c, i) => (esTeclado(c) || conectado(mandos, c) ? [] : [i]));

/** La parte del teclado que está libre, si hay. */
export const tecladoLibre = (controles: readonly Control[]): Control | null =>
  [WASD, FLECHAS].find((c) => !controles.includes(c)) ?? null;

// ---------- Para entrar y elegir ----------

export interface Pedido {
  control: Control;
  orden: OrdenDeMenu;
}

const TECLAS: Readonly<Record<string, readonly [Control, OrdenDeMenu]>> = {
  KeyA: [WASD, 'left'],
  KeyD: [WASD, 'right'],
  KeyW: [WASD, 'up'],
  KeyS: [WASD, 'down'],
  Space: [WASD, 'elegir'],
  KeyX: [WASD, 'volver'],
  ArrowLeft: [FLECHAS, 'left'],
  ArrowRight: [FLECHAS, 'right'],
  ArrowUp: [FLECHAS, 'up'],
  ArrowDown: [FLECHAS, 'down'],
  Enter: [FLECHAS, 'elegir'],
  NumpadEnter: [FLECHAS, 'elegir'],
  Backspace: [FLECHAS, 'volver'],
};
export function pedidoDeTecla(code: string): Pedido | null {
  const [control, orden] = TECLAS[code] ?? [];
  return control && orden ? { control, orden } : null;
}

/**
 * Lo que se acaba de apretar en cada joystick y cada celular. El recién enchufado solo anota: el botón que lo
 * despertó no elige nada. Hay joysticks que el navegador ve dos veces: si uno que nadie usa aprieta lo mismo y a la
 * vez que otro, es el mismo.
 */
export function crearOido(): (
  mandos: readonly EstadoMando[],
  controles: readonly Control[],
) => Pedido[] {
  let antes = new Map<Control, Set<OrdenDeMenu>>();
  return (mandos, controles) => {
    const previo = antes;
    antes = new Map(
      mandos.map((m) => {
        const clave = claveDeMando(m);
        return [clave, leerMenu(m, previo.get(clave))];
      }),
    );
    const pedidos: Pedido[] = [];
    for (const [control, ahora] of antes) {
      const estaba = previo.get(control);
      if (estaba)
        for (const orden of ahora) if (!estaba.has(orden)) pedidos.push({ control, orden });
    }
    const enchufado = (c: Control) => mandos.some((m) => claveDeMando(m) === c && !m.celular);
    // Primero los que ya juegan: el repetido es el otro.
    pedidos.sort(
      (a, b) => Number(controles.includes(b.control)) - Number(controles.includes(a.control)),
    );
    return pedidos.filter(
      (p, i) =>
        controles.includes(p.control) ||
        !enchufado(p.control) ||
        !pedidos.slice(0, i).some((q) => q.orden === p.orden && enchufado(q.control)),
    );
  };
}
