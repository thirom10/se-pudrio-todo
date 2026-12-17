/**
 * Flujo de pantallas como reductor puro: menú → selección → intro → pelea → resultado → menú.
 * Una acción que no corresponde a la pantalla actual devuelve el mismo estado.
 */
export type Pantalla = 'menu' | 'seleccion' | 'intro' | 'pelea' | 'resultado';

export interface EstadoFlujo {
  pantalla: Pantalla;
  /** Id del personaje del jugador 1. */
  p1: string | null;
  /** Id del personaje de la CPU. */
  p2: string | null;
  /** 1 o 2, 0 empate; solo en `resultado`. */
  ganador: 1 | 2 | 0 | null;
}

export type Accion =
  | { tipo: 'jugar' }
  | { tipo: 'elegir'; p1: string; p2: string }
  | { tipo: 'introTerminada' }
  | { tipo: 'finPartida'; ganador: 1 | 2 | 0 }
  | { tipo: 'volver' };

export const ESTADO_INICIAL: EstadoFlujo = Object.freeze({
  pantalla: 'menu',
  p1: null,
  p2: null,
  ganador: null,
}) as EstadoFlujo;

export function siguiente(estado: EstadoFlujo, accion: Accion): EstadoFlujo {
  switch (accion.tipo) {
    case 'jugar':
      return estado.pantalla === 'menu' ? { ...estado, pantalla: 'seleccion' } : estado;
    case 'elegir':
      return estado.pantalla === 'seleccion'
        ? { ...estado, pantalla: 'intro', p1: accion.p1, p2: accion.p2, ganador: null }
        : estado;
    case 'introTerminada':
      return estado.pantalla === 'intro' ? { ...estado, pantalla: 'pelea' } : estado;
    case 'finPartida':
      return estado.pantalla === 'pelea'
        ? { ...estado, pantalla: 'resultado', ganador: accion.ganador }
        : estado;
    case 'volver':
      return ESTADO_INICIAL;
  }
}

/** La CPU juega con otro personaje jugable (al azar si hay varios); si no hay otro, el mismo. */
export function elegirRival(
  ids: readonly string[],
  p1: string,
  azar: () => number = Math.random,
): string {
  const otros = ids.filter((id) => id !== p1);
  if (otros.length === 0) return p1;
  const i = Math.min(otros.length - 1, Math.floor(azar() * otros.length));
  return otros[i] ?? p1;
}
