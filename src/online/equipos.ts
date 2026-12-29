/** Cómo se juega online por equipos: quién maneja a quién y qué pasa cuando alguien se va. Puro. */
import { fichaAFighter } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { createMatch, retireMember } from '../engine/match';
import { obtenerEscenario } from '../stages/registro';
import { crearPartida } from '../ui/partida';
import type { Partida } from '../ui/partida';
import type { Estilo } from '../ui/flujo';
import type { OpcionesDePelea } from '../ui/opciones';
import { opcionesDePartida } from '../ui/practica';
import { crearCuadro, tickCuadro } from './cuadro';
import type { Cuadro } from './cuadro';
import type { Reglas } from './sesion';

/** Los dos equipos: en cada uno, algo por integrante, en el orden en que entran a pelear. */
export type Equipos<T> = readonly [readonly T[], readonly T[]];

/** Hasta cuántos por equipo. */
export const MAX_POR_EQUIPO = 3;

/** `puestos` dice qué jugador (desde 0) maneja a cada integrante. */
export function reglasDeEquipos(puestos: Equipos<number>): Reglas {
  const adentro = (c: Cuadro): readonly [number, number] => {
    const teams = c.partida.match.teams;
    return [puestos[0][teams?.[0].active ?? 0]!, puestos[1][teams?.[1].active ?? 0]!];
  };
  return {
    cuantos: puestos[0].length + puestos[1].length,
    adentro,
    avanzar: (c, bits) => {
      const [a, b] = adentro(c);
      return tickCuadro(c, bits[a]!, bits[b]!);
    },
    retirar: (c, jugador) => {
      const lado = puestos[0].includes(jugador) ? 0 : 1;
      const match = retireMember(
        c.partida.match,
        lado === 0 ? 1 : 2,
        puestos[lado].indexOf(jugador),
      );
      return { ...c, partida: { ...c.partida, match } };
    },
  };
}

/** La pelea tal como empieza en todas las compus. */
export function partidaDeEquipos(
  personajes: Equipos<string>,
  escenario: string,
  estilo: Estilo = 'clasica',
  opciones?: OpcionesDePelea,
): Partida {
  const e = obtenerEscenario(escenario);
  const [uno, dos] = personajes.map((ids) =>
    ids.map((id) => {
      const ficha = obtenerPersonaje(id);
      if (!ficha) throw new Error(`No existe el personaje «${id}»`);
      return fichaAFighter(ficha);
    }),
  ) as [ReturnType<typeof fichaAFighter>[], ReturnType<typeof fichaAFighter>[]];
  if (!e || !uno[0] || !dos[0]) throw new Error(`No se puede armar la pelea en «${escenario}»`);
  return crearPartida(
    createMatch(
      { p1: uno[0], p2: dos[0] },
      {
        ...opcionesDePartida(e, false, estilo, opciones, uno.length + dos.length),
        bench: { p1: uno.slice(1), p2: dos.slice(1) },
      },
    ),
  );
}

/** Todo lo que hace falta para repetir una pelea por equipos tal cual, como `registro.ts`. */
export interface RegistroDeEquipos {
  readonly version: string;
  readonly personajes: Equipos<string>;
  readonly puestos: Equipos<number>;
  readonly escenario: string;
  readonly estilo: Estilo;
  readonly opciones: OpcionesDePelea;
  /** Qué jugador lo guardó. */
  readonly yo: number;
  /** Botones por tick de cada jugador. */
  readonly botones: readonly (readonly number[])[];
  /** Quiénes se fueron y desde qué tick. */
  readonly bajas: readonly (readonly [jugador: number, desde: number])[];
  /** El tick en que las compus dieron distinto. */
  readonly tick: number;
}

/** Juega de nuevo un registro hasta donde alcancen los botones, o hasta el tick `hasta`. */
export function reproducirEquipos(
  r: Pick<
    RegistroDeEquipos,
    'personajes' | 'puestos' | 'escenario' | 'estilo' | 'opciones' | 'botones' | 'bajas'
  >,
  hasta = Infinity,
): { cuadro: Cuadro; tick: number } {
  const reglas = reglasDeEquipos(r.puestos);
  let cuadro = crearCuadro(partidaDeEquipos(r.personajes, r.escenario, r.estilo, r.opciones));
  let tick = 0;
  const bitsDe = (j: number) =>
    r.bajas.some(([quien, desde]) => quien === j && tick >= desde) ? 0 : r.botones[j]![tick];
  while (tick < hasta && !cuadro.partida.terminada) {
    for (const [j, desde] of r.bajas) if (desde === tick) cuadro = reglas.retirar!(cuadro, j);
    const bits = r.botones.map((_, j) => bitsDe(j));
    if (reglas.adentro(cuadro).some((j) => bits[j] === undefined)) break;
    cuadro = reglas.avanzar(
      cuadro,
      bits.map((b) => b ?? 0),
    );
    tick++;
  }
  return { cuadro, tick };
}
