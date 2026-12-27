/**
 * Rollback: cada uno juega sin esperar a los otros. Mientras no llegan los botones de alguien se supone
 * que sigue apretando lo mismo; cuando llegan y eran otros, se vuelve a ese tick y se rehace hasta el
 * presente. Puro: no sabe de red ni de relojes.
 *
 * `crearSesionDe` es para cualquier cantidad: las `Reglas` dicen cómo se juega un tick y los botones de
 * quiénes importan en cada uno (por equipos, los de los dos que están adentro). A los demás no se los
 * espera, y no hacen rehacer nada. `crearSesion` es la de uno contra uno.
 */
import type { EngineEvent } from '../engine/types';
import { huella, tickCuadro } from './cuadro';
import type { Cuadro } from './cuadro';

/** Ticks que tardan en salir los botones propios (50 ms): le da tiempo a llegar a lo del rival. */
export const DEMORA = 3;
/** Cuánto se puede adelantar a lo último que se sabe del rival. Después, se lo espera. */
export const MAX_ADELANTO = 8;
/** Cada cuántos ticks se comparan las huellas. */
export const CADA_HUELLA = 60;
/** Un evento que al rehacer cae unos ticks antes o después es el mismo: no suena dos veces. */
const VENTANA = MAX_ADELANTO + 4;

export interface Huella {
  readonly tick: number;
  readonly valor: number;
}

/** Cómo se juega. Los jugadores van por número, desde 0. */
export interface Reglas {
  readonly cuantos: number;
  /** Un tick, con los botones de cada jugador; solo puede mirar los de `adentro`. */
  avanzar: (c: Cuadro, bits: readonly number[]) => Cuadro;
  /** De quiénes hacen falta los botones para jugar el tick que sigue a `c`. */
  adentro: (c: Cuadro) => readonly number[];
  /** Ese jugador se fue. */
  retirar?: (c: Cuadro, jugador: number) => Cuadro;
}

interface Comun {
  /** Cuántos ticks se jugaron. */
  readonly tick: number;
  /** Lo que se ve: puede tener botones supuestos. */
  readonly cuadro: Cuadro;
  /** El último estado que ya no puede cambiar. */
  readonly seguro: Cuadro;
  /** Botones propios desde el tick 0, incluidos los que todavía no salieron. */
  readonly mias: readonly number[];
  /** Cuántas veces se rehizo y cuántos ticks en total, para medir. */
  readonly correcciones: { veces: number; ticks: number };
  puedeAvanzar: () => boolean;
  /** Juega un tick; `bits` son los botones propios de ahora, que salen `DEMORA` ticks después. */
  avanzar: (bits: number) => void;
  /** Eventos para sonar y dibujar desde la última vez, sin repetir los de ticks rehechos. */
  sacarEventos: () => EngineEvent[];
  sacarHuellas: () => Huella[];
}

export interface SesionDe extends Comun {
  /** Botones de cada uno desde el tick 0, sin huecos. */
  readonly botones: readonly (readonly number[])[];
  /** A quién se está esperando: el que está adentro y más atrasado viene. `null` si no hay otro. */
  readonly esperado: number | null;
  /** Cuántos ticks se podrían jugar ya, sin suponer nada, para ponerse al día. */
  readonly atraso: number;
  /** Botones de `jugador` a partir del tick `desde`. Los repetidos y los que dejan un hueco no cuentan. */
  recibir: (jugador: number, desde: number, bits: readonly number[]) => void;
  /** Ese jugador se fue: desde el tick `desde` no juega más. */
  darDeBaja: (jugador: number, desde: number) => void;
  /** Los que se fueron y desde qué tick. */
  readonly bajas: ReadonlyMap<number, number>;
}

export function crearSesionDe(
  yo: number,
  inicial: Cuadro,
  reglas: Reglas,
  demora = DEMORA,
): SesionDe {
  const botones: number[][] = Array.from({ length: reglas.cuantos }, () => []);
  const mias = botones[yo]!;
  for (let i = 0; i < demora; i++) mias.push(0);
  const bajas = new Map<number, number>();
  /** Lo que se usó de cada uno en cada tick, real o supuesto. */
  const usadas: number[][] = [];
  /** `cuadros[i]` es el estado antes del tick `base + i`; el último es el presente. */
  let cuadros: Cuadro[] = [inicial];
  let base = 0;
  let tick = 0;
  let eventos: EngineEvent[] = [];
  let huellas: Huella[] = [];
  let vistos: { clave: string; tick: number }[] = [];
  const correcciones = { veces: 0, ticks: 0 };

  const seFue = (j: number, t: number) => t >= (bajas.get(j) ?? Infinity);
  /** Los botones de verdad de ese tick, o `undefined` si todavía no llegaron. */
  const reales = (j: number, t: number) => (seFue(j, t) ? 0 : botones[j]![t]);

  const jugar = (t: number) => {
    const bits = botones.map((b, j) => reales(j, t) ?? b[b.length - 1] ?? 0);
    usadas[t] = bits;
    let antes = cuadros[t - base]!;
    for (const [j, desde] of bajas) if (desde === t) antes = reglas.retirar?.(antes, j) ?? antes;
    const despues = reglas.avanzar(antes, bits);
    cuadros[t - base + 1] = despues;
    for (const ev of despues.partida.eventos) {
      const { type, player, target, slot, health, quality, strike, prop, winner } = ev;
      const clave = [type, player, target, slot, health, quality, strike, prop, winner].join();
      if (vistos.some((v) => v.clave === clave && Math.abs(v.tick - t) <= VENTANA)) continue;
      vistos.push({ clave, tick: t });
      eventos.push(ev);
    }
  };

  const rehacer = (desde: number) => {
    correcciones.veces++;
    correcciones.ticks += tick - desde;
    for (let t = desde; t < tick; t++) jugar(t);
  };

  /** Confirma los ticks de los que ya se sabe todo, y rehace desde el primero que se supuso mal. */
  const corregir = () => {
    let revisado = base;
    for (; revisado < tick; revisado++) {
      const adentro = reglas.adentro(cuadros[revisado - base]!);
      if (adentro.some((j) => reales(j, revisado) === undefined)) break;
      if (adentro.some((j) => reales(j, revisado) !== usadas[revisado]![j])) rehacer(revisado);
    }
    // Lo que quedó atrás ya no cambia: se anotan las huellas y se tira.
    for (let t = base + 1; t <= revisado; t++)
      if (t % CADA_HUELLA === 0) huellas.push({ tick: t, valor: huella(cuadros[t - base]!) });
    cuadros = cuadros.slice(revisado - base);
    base = revisado;
    vistos = vistos.filter((v) => v.tick >= base - VENTANA);
  };

  const esperado = (): number | null => {
    let peor: number | null = null;
    for (const j of reglas.adentro(cuadros[tick - base]!))
      if (j !== yo && !seFue(j, tick))
        if (peor === null || botones[j]!.length < botones[peor]!.length) peor = j;
    return peor;
  };

  return {
    get tick() {
      return tick;
    },
    get cuadro() {
      return cuadros[tick - base]!;
    },
    get seguro() {
      return cuadros[0]!;
    },
    get esperado() {
      return esperado();
    },
    get atraso() {
      const j = esperado();
      return j === null ? 0 : botones[j]!.length - tick;
    },
    botones,
    mias,
    bajas,
    correcciones,
    puedeAvanzar: () => {
      const j = esperado();
      return j === null || tick - botones[j]!.length < MAX_ADELANTO;
    },
    avanzar: (bits) => {
      mias.push(bits);
      jugar(tick);
      tick++;
      corregir();
    },
    recibir: (j, desde, bits) => {
      const suyas = botones[j];
      if (!suyas || j === yo || desde > suyas.length) return;
      const nuevos = bits.slice(suyas.length - desde);
      if (nuevos.length === 0) return;
      suyas.push(...nuevos);
      corregir();
    },
    darDeBaja: (j, desde) => {
      if (bajas.has(j) || !botones[j]) return;
      bajas.set(j, desde);
      if (desde < tick) rehacer(Math.max(base, desde));
      corregir();
    },
    sacarEventos: () => {
      const salen = eventos;
      eventos = [];
      return salen;
    },
    sacarHuellas: () => {
      const salen = huellas;
      huellas = [];
      return salen;
    },
  };
}

export interface Sesion extends Comun {
  /** De cuántos ticks se saben los botones del rival, sin huecos. */
  readonly recibidos: number;
  /** Botones del rival desde el tick 0. */
  readonly suyas: readonly number[];
  /** Botones del rival a partir del tick `desde`. */
  recibir: (desde: number, bits: readonly number[]) => void;
}

const LOS_DOS = [0, 1] as const;
const UNO_CONTRA_UNO: Reglas = {
  cuantos: 2,
  avanzar: (c, bits) => tickCuadro(c, bits[0]!, bits[1]!),
  adentro: () => LOS_DOS,
};

export function crearSesion(yo: 1 | 2, inicial: Cuadro, demora = DEMORA): Sesion {
  const s = crearSesionDe(yo - 1, inicial, UNO_CONTRA_UNO, demora);
  const rival = 2 - yo;
  return {
    get tick() {
      return s.tick;
    },
    get recibidos() {
      return s.botones[rival]!.length;
    },
    get cuadro() {
      return s.cuadro;
    },
    get seguro() {
      return s.seguro;
    },
    mias: s.mias,
    suyas: s.botones[rival]!,
    correcciones: s.correcciones,
    puedeAvanzar: s.puedeAvanzar,
    avanzar: s.avanzar,
    recibir: (desde, bits) => s.recibir(rival, desde, bits),
    sacarEventos: s.sacarEventos,
    sacarHuellas: s.sacarHuellas,
  };
}
