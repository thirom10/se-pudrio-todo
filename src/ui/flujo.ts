/**
 * Flujo de pantallas como reductor puro: menú → selección → intro → pelea → resultado → menú.
 * Una acción que no corresponde a la pantalla actual devuelve el mismo estado.
 */
export type Pantalla = 'menu' | 'seleccion' | 'intro' | 'pelea' | 'resultado';
/** `versus` contra la CPU; `practica` contra un muñeco, sin intro ni reloj. */
export type Modo = 'versus' | 'practica';
export type Dificultad = 'facil' | 'normal' | 'dificil';

export const NOMBRE_DIFICULTAD: Readonly<Record<Dificultad, string>> = {
  facil: 'Fácil',
  normal: 'Normal',
  dificil: 'Difícil',
};

export interface EstadoFlujo {
  pantalla: Pantalla;
  /** Id del personaje del jugador 1. */
  p1: string | null;
  /** Id del personaje de la CPU. */
  p2: string | null;
  /** 1 o 2, 0 empate; solo en `resultado`. */
  ganador: 1 | 2 | 0 | null;
  modo: Modo;
  /** Dificultad de la CPU; se elige en el menú y se conserva al volver. */
  dificultad: Dificultad;
}

export type Accion =
  | { tipo: 'jugar' }
  | { tipo: 'practicar' }
  | { tipo: 'dificultad'; valor: Dificultad }
  | { tipo: 'elegir'; p1: string; p2: string }
  | { tipo: 'introTerminada' }
  | { tipo: 'finPartida'; ganador: 1 | 2 | 0 }
  | { tipo: 'volver' };

export const ESTADO_INICIAL: EstadoFlujo = Object.freeze({
  pantalla: 'menu',
  p1: null,
  p2: null,
  ganador: null,
  modo: 'versus',
  dificultad: 'normal',
}) as EstadoFlujo;

export function siguiente(estado: EstadoFlujo, accion: Accion): EstadoFlujo {
  switch (accion.tipo) {
    case 'jugar':
      return estado.pantalla === 'menu'
        ? { ...estado, pantalla: 'seleccion', modo: 'versus' }
        : estado;
    case 'practicar':
      return estado.pantalla === 'menu'
        ? { ...estado, pantalla: 'seleccion', modo: 'practica' }
        : estado;
    case 'dificultad':
      return estado.pantalla === 'menu' && estado.dificultad !== accion.valor
        ? { ...estado, dificultad: accion.valor }
        : estado;
    case 'elegir':
      return estado.pantalla === 'seleccion'
        ? {
            ...estado,
            pantalla: estado.modo === 'practica' ? 'pelea' : 'intro',
            p1: accion.p1,
            p2: accion.p2,
            ganador: null,
          }
        : estado;
    case 'introTerminada':
      return estado.pantalla === 'intro' ? { ...estado, pantalla: 'pelea' } : estado;
    case 'finPartida':
      return estado.pantalla === 'pelea'
        ? { ...estado, pantalla: 'resultado', ganador: accion.ganador }
        : estado;
    case 'volver':
      return estado.dificultad === ESTADO_INICIAL.dificultad
        ? ESTADO_INICIAL
        : { ...ESTADO_INICIAL, dificultad: estado.dificultad };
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
