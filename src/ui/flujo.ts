/**
 * Flujo de pantallas como reductor puro: menú → selección → mapa → intro → pelea → victoria, y de
 * la victoria a la revancha (pelea sin intro) o a elegir personaje.
 * Una acción que no corresponde a la pantalla actual devuelve el mismo estado.
 */
export type Pantalla = 'menu' | 'seleccion' | 'mapa' | 'intro' | 'pelea' | 'victoria';
/**
 * `versus` contra la CPU; `dos` jugadores en la misma compu; `online`, cada uno en la suya; `practica`
 * contra un muñeco, sin intro ni reloj.
 */
export type Modo = 'versus' | 'dos' | 'online' | 'practica';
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
  /** Id del personaje de la CPU, del jugador 2 o del muñeco. */
  p2: string | null;
  /** 1 o 2, 0 empate; solo en `victoria`. */
  ganador: 1 | 2 | 0 | null;
  /** En `victoria`: la escena terminó (o se saltó) y se ven los botones. El empate no tiene escena. */
  escenaTerminada: boolean;
  modo: Modo;
  /** Online: qué jugador soy en esta compu. */
  yo: 1 | 2;
  /** Dificultad de la CPU; se elige en el menú y se conserva al volver. */
  dificultad: Dificultad;
  /** Id del escenario (`stages/registro.ts`); se conserva al volver, como la dificultad. */
  escenario: string;
}

export type Accion =
  | { tipo: 'jugar' }
  | { tipo: 'dosJugadores' }
  | { tipo: 'practicar' }
  /** Los dos ya están conectados. */
  | { tipo: 'online'; yo: 1 | 2 }
  | { tipo: 'dificultad'; valor: Dificultad }
  | { tipo: 'escenario'; id: string }
  /** Los personajes ya están: falta el mapa. */
  | { tipo: 'verMapas'; p1: string; p2: string }
  /** Arranca la pelea, en `escenario`. */
  | { tipo: 'elegir'; p1: string; p2: string }
  | { tipo: 'introTerminada' }
  | { tipo: 'finPartida'; ganador: 1 | 2 | 0 }
  | { tipo: 'victoriaTerminada' }
  | { tipo: 'revancha' }
  | { tipo: 'elegirPersonaje' }
  | { tipo: 'volver' };

export const ESTADO_INICIAL: EstadoFlujo = Object.freeze({
  pantalla: 'menu',
  p1: null,
  p2: null,
  ganador: null,
  escenaTerminada: false,
  modo: 'versus',
  yo: 1,
  dificultad: 'normal',
  escenario: 'oficina',
}) as EstadoFlujo;

export function siguiente(estado: EstadoFlujo, accion: Accion): EstadoFlujo {
  switch (accion.tipo) {
    case 'jugar':
      return estado.pantalla === 'menu'
        ? { ...estado, pantalla: 'seleccion', modo: 'versus' }
        : estado;
    case 'dosJugadores':
      return estado.pantalla === 'menu'
        ? { ...estado, pantalla: 'seleccion', modo: 'dos' }
        : estado;
    case 'practicar':
      return estado.pantalla === 'menu'
        ? { ...estado, pantalla: 'seleccion', modo: 'practica' }
        : estado;
    case 'online':
      return estado.pantalla === 'menu'
        ? { ...estado, pantalla: 'seleccion', modo: 'online', yo: accion.yo }
        : estado;
    case 'dificultad':
      return estado.pantalla === 'menu' && estado.dificultad !== accion.valor
        ? { ...estado, dificultad: accion.valor }
        : estado;
    case 'escenario':
      return ['menu', 'seleccion', 'mapa'].includes(estado.pantalla) &&
        estado.escenario !== accion.id
        ? { ...estado, escenario: accion.id }
        : estado;
    case 'verMapas':
      return estado.pantalla === 'seleccion'
        ? { ...estado, pantalla: 'mapa', p1: accion.p1, p2: accion.p2 }
        : estado;
    case 'elegir':
      return estado.pantalla === 'seleccion' || estado.pantalla === 'mapa'
        ? {
            ...estado,
            pantalla: estado.modo === 'practica' ? 'pelea' : 'intro',
            p1: accion.p1,
            p2: accion.p2,
            ganador: null,
            escenaTerminada: false,
          }
        : estado;
    case 'introTerminada':
      return estado.pantalla === 'intro' ? { ...estado, pantalla: 'pelea' } : estado;
    case 'finPartida':
      return estado.pantalla === 'pelea'
        ? {
            ...estado,
            pantalla: 'victoria',
            ganador: accion.ganador,
            escenaTerminada: accion.ganador === 0,
          }
        : estado;
    case 'victoriaTerminada':
      return estado.pantalla === 'victoria' && !estado.escenaTerminada
        ? { ...estado, escenaTerminada: true }
        : estado;
    case 'revancha':
      return estado.pantalla === 'victoria' && estado.escenaTerminada
        ? { ...estado, pantalla: 'pelea', ganador: null, escenaTerminada: false }
        : estado;
    case 'elegirPersonaje':
      return estado.pantalla === 'victoria' && estado.escenaTerminada
        ? {
            ...ESTADO_INICIAL,
            pantalla: 'seleccion',
            modo: estado.modo,
            yo: estado.yo,
            dificultad: estado.dificultad,
            escenario: estado.escenario,
          }
        : estado;
    case 'volver':
      // Del mapa se vuelve a los personajes, no al menú.
      if (estado.pantalla === 'mapa')
        return { ...estado, pantalla: 'seleccion', p1: null, p2: null };
      return estado.dificultad === ESTADO_INICIAL.dificultad &&
        estado.escenario === ESTADO_INICIAL.escenario
        ? ESTADO_INICIAL
        : { ...ESTADO_INICIAL, dificultad: estado.dificultad, escenario: estado.escenario };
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

/**
 * Ficha con otra ropa para el segundo cuando los dos eligen el mismo personaje: así no se
 * confunden. Cambia el buzo por el color de acento oscurecido.
 */
export function ropaAlternativa<T extends { colores: { primario: string; acento?: string } }>(
  ficha: T,
): T {
  const acento = /^#[0-9a-f]{6}$/i.test(ficha.colores.acento ?? '')
    ? ficha.colores.acento!
    : '#7a5cff';
  const oscuro = [1, 3, 5]
    .map((i) => Math.round(parseInt(acento.slice(i, i + 2), 16) * 0.55))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('');
  return { ...ficha, colores: { ...ficha.colores, primario: `#${oscuro}` } };
}
