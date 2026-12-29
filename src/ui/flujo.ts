/**
 * Flujo de pantallas como reductor puro: menú → selección → mapa → intro → pelea → victoria, y de
 * la victoria a la revancha (pelea sin intro) o a elegir personaje.
 * Una acción que no corresponde a la pantalla actual devuelve el mismo estado.
 */
import { mismasOpciones, OPCIONES_DE_SIEMPRE } from './opciones';
import type { OpcionesDePelea } from './opciones';

export type Pantalla = 'menu' | 'seleccion' | 'mapa' | 'intro' | 'pelea' | 'victoria';
/**
 * `versus` contra la CPU; `dos` jugadores en la misma compu; `online`, cada uno en la suya; `practica`
 * contra un muñeco, sin intro ni reloj; `equipos`, online de a varios con relevo.
 */
export type Modo = 'versus' | 'dos' | 'online' | 'practica' | 'equipos';
export type Dificultad = 'facil' | 'normal' | 'dificil';

export const NOMBRE_DIFICULTAD: Readonly<Record<Dificultad, string>> = {
  facil: 'Fácil',
  normal: 'Normal',
  dificil: 'Difícil',
};

/** `clasica`, de costado y en una línea; `3d`, por todo el piso y chocando contra los objetos. */
export type Estilo = 'clasica' | '3d';

export const NOMBRE_ESTILO: Readonly<Record<Estilo, string>> = {
  clasica: 'Clásica',
  '3d': '3D',
};
export const DETALLE_ESTILO: Readonly<Record<Estilo, string>> = {
  clasica: 'De costado, como siempre',
  '3d': 'Te movés para los costados y chocás con los objetos',
};
export const esEstilo = (x: unknown): x is Estilo => x === 'clasica' || x === '3d';
export const otroEstilo = (e: Estilo): Estilo => (e === '3d' ? 'clasica' : '3d');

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
  /** Por equipos: los personajes de cada uno, en el orden en que entran. `p1` y `p2` son los que están. */
  equipos: readonly [readonly string[], readonly string[]] | null;
  /** Por equipos, en `victoria`: qué lugar de cada equipo quedó adentro. */
  adentro: readonly [number, number];
  /** Online: qué jugador soy en esta compu; por equipos, de qué lado estoy. */
  yo: 1 | 2;
  /** Dificultad de la CPU; se elige en el menú y se conserva al volver. */
  dificultad: Dificultad;
  /** Id del escenario (`stages/registro.ts`); se conserva al volver, como la dificultad. */
  escenario: string;
  /** Clásica o 3D; se conserva igual. Online la elige el que manda en la sala. */
  estilo: Estilo;
  /** Rounds y tiempo; se conservan y viajan igual que `estilo`. */
  opciones: OpcionesDePelea;
}

export type Accion =
  | { tipo: 'jugar' }
  | { tipo: 'dosJugadores' }
  | { tipo: 'practicar' }
  /** Los dos ya están conectados. */
  | { tipo: 'online'; yo: 1 | 2 }
  /** Ya están los equipos: a elegir personajes. */
  | { tipo: 'equipos'; yo: 1 | 2 }
  | { tipo: 'dificultad'; valor: Dificultad }
  | { tipo: 'escenario'; id: string }
  | { tipo: 'estilo'; valor: Estilo }
  | { tipo: 'opciones'; valor: OpcionesDePelea }
  /** Los personajes ya están: falta el mapa. */
  | { tipo: 'verMapas'; p1: string; p2: string; equipos?: EstadoFlujo['equipos'] }
  /** Arranca la pelea, en `escenario`. */
  | { tipo: 'elegir'; p1: string; p2: string }
  | { tipo: 'introTerminada' }
  | { tipo: 'finPartida'; ganador: 1 | 2 | 0; adentro?: readonly [number, number] }
  | { tipo: 'victoriaTerminada' }
  | { tipo: 'revancha' }
  | { tipo: 'elegirPersonaje' }
  | { tipo: 'volver' };

export const ESTADO_INICIAL: EstadoFlujo = Object.freeze({
  pantalla: 'menu',
  p1: null,
  p2: null,
  equipos: null,
  adentro: [0, 0] as const,
  ganador: null,
  escenaTerminada: false,
  modo: 'versus',
  yo: 1,
  dificultad: 'normal',
  escenario: 'oficina',
  estilo: 'clasica',
  opciones: OPCIONES_DE_SIEMPRE,
}) as EstadoFlujo;

/** Por equipos, `p1` y `p2` son los que están adentro; si no, los de siempre. */
const conAdentro = (
  { equipos, p1, p2 }: EstadoFlujo,
  adentro: readonly [number, number],
): Pick<EstadoFlujo, 'p1' | 'p2' | 'adentro'> => ({
  p1: equipos?.[0][adentro[0]] ?? p1,
  p2: equipos?.[1][adentro[1]] ?? p2,
  adentro,
});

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
    case 'equipos':
      return estado.pantalla === 'menu'
        ? { ...estado, pantalla: 'seleccion', modo: 'equipos', yo: accion.yo }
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
    case 'estilo':
      return ['menu', 'seleccion', 'mapa'].includes(estado.pantalla) &&
        estado.estilo !== accion.valor
        ? { ...estado, estilo: accion.valor }
        : estado;
    case 'opciones':
      return ['menu', 'seleccion', 'mapa'].includes(estado.pantalla) &&
        !mismasOpciones(estado.opciones, accion.valor)
        ? { ...estado, opciones: accion.valor }
        : estado;
    case 'verMapas':
      return estado.pantalla === 'seleccion'
        ? {
            ...estado,
            pantalla: 'mapa',
            p1: accion.p1,
            p2: accion.p2,
            equipos: accion.equipos ?? null,
          }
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
            ...conAdentro(estado, accion.adentro ?? [0, 0]),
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
        ? {
            ...estado,
            pantalla: 'pelea',
            ...conAdentro(estado, [0, 0]),
            ganador: null,
            escenaTerminada: false,
          }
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
            estilo: estado.estilo,
            opciones: estado.opciones,
          }
        : estado;
    case 'volver':
      // Del mapa se vuelve a los personajes, no al menú.
      if (estado.pantalla === 'mapa')
        return { ...estado, pantalla: 'seleccion', p1: null, p2: null, equipos: null };
      return estado.dificultad === ESTADO_INICIAL.dificultad &&
        estado.escenario === ESTADO_INICIAL.escenario &&
        estado.estilo === ESTADO_INICIAL.estilo &&
        mismasOpciones(estado.opciones, ESTADO_INICIAL.opciones)
        ? ESTADO_INICIAL
        : {
            ...ESTADO_INICIAL,
            dificultad: estado.dificultad,
            escenario: estado.escenario,
            estilo: estado.estilo,
            opciones: estado.opciones,
          };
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

type ConRopa = { colores: { primario: string; acento?: string } };

/** Buzos para el tercero en adelante con el mismo personaje; apagados, para que no brillen. */
const MAS_BUZOS = ['#2f6b46', '#8a3b2a', '#5b3f86', '#8a6a1f'];

/**
 * Los personajes de los dos equipos, con otra ropa para los que se repiten: el primero va con la suya,
 * el segundo con la alternativa de siempre y los demás con un buzo de cada color.
 */
export function vestir<T extends ConRopa & { id: string }>(
  equipos: readonly [readonly T[], readonly T[]],
): readonly [readonly T[], readonly T[]] {
  const vistos = new Map<string, number>();
  const uno = (ficha: T): T => {
    const n = vistos.get(ficha.id) ?? 0;
    vistos.set(ficha.id, n + 1);
    if (n === 0) return ficha;
    if (n === 1) return ropaAlternativa(ficha);
    const primario = MAS_BUZOS[(n - 2) % MAS_BUZOS.length]!;
    return { ...ficha, colores: { ...ficha.colores, primario } };
  };
  // De a uno por equipo: en un espejo, el que cambia es el del segundo.
  const salida: [T[], T[]] = [[], []];
  for (let i = 0; i < Math.max(equipos[0].length, equipos[1].length); i++)
    for (const lado of [0, 1] as const) {
      const ficha = equipos[lado][i];
      if (ficha) salida[lado][i] = uno(ficha);
    }
  return salida;
}

/**
 * Ficha con otra ropa para el segundo cuando los dos eligen el mismo personaje: así no se
 * confunden. Cambia el buzo por el color de acento oscurecido.
 */
export function ropaAlternativa<T extends ConRopa>(ficha: T): T {
  const acento = /^#[0-9a-f]{6}$/i.test(ficha.colores.acento ?? '')
    ? ficha.colores.acento!
    : '#7a5cff';
  const oscuro = [1, 3, 5]
    .map((i) => Math.round(parseInt(acento.slice(i, i + 2), 16) * 0.55))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('');
  return { ...ficha, colores: { ...ficha.colores, primario: `#${oscuro}` } };
}
