/**
 * Rollback: cada uno juega sin esperar al otro. Mientras no llegan los botones del rival se supone que
 * sigue apretando lo mismo; cuando llegan y eran otros, se vuelve a ese tick y se rehace hasta el
 * presente. Puro: no sabe de red ni de relojes.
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

export interface Sesion {
  /** Cuántos ticks se jugaron. */
  readonly tick: number;
  /** De cuántos ticks se saben los botones del rival, sin huecos. */
  readonly recibidos: number;
  /** Lo que se ve: puede tener botones supuestos. */
  readonly cuadro: Cuadro;
  /** El último estado que ya no puede cambiar. */
  readonly seguro: Cuadro;
  /** Botones propios desde el tick 0, incluidos los que todavía no salieron. */
  readonly mias: readonly number[];
  /** Botones del rival desde el tick 0. */
  readonly suyas: readonly number[];
  /** Cuántas veces se rehizo y cuántos ticks en total, para medir. */
  readonly correcciones: { veces: number; ticks: number };
  puedeAvanzar: () => boolean;
  /** Juega un tick; `bits` son los botones propios de ahora, que salen `DEMORA` ticks después. */
  avanzar: (bits: number) => void;
  /** Botones del rival a partir del tick `desde`. Los repetidos y los que dejan un hueco no cuentan. */
  recibir: (desde: number, bits: readonly number[]) => void;
  /** Eventos para sonar y dibujar desde la última vez, sin repetir los de ticks rehechos. */
  sacarEventos: () => EngineEvent[];
  sacarHuellas: () => Huella[];
}

export function crearSesion(yo: 1 | 2, inicial: Cuadro, demora = DEMORA): Sesion {
  const mias: number[] = Array.from({ length: demora }, () => 0);
  const suyas: number[] = [];
  /** Lo que se usó del rival en cada tick, real o supuesto. */
  const usadas: number[] = [];
  /** `cuadros[i]` es el estado antes del tick `base + i`; el último es el presente. */
  let cuadros: Cuadro[] = [inicial];
  let base = 0;
  let tick = 0;
  /** Hasta acá ya se comparó lo supuesto con lo real. */
  let revisado = 0;
  let eventos: EngineEvent[] = [];
  let huellas: Huella[] = [];
  let vistos: { clave: string; tick: number }[] = [];
  const correcciones = { veces: 0, ticks: 0 };

  const jugar = (t: number) => {
    const suyo = suyas[t] ?? suyas[suyas.length - 1] ?? 0;
    usadas[t] = suyo;
    const mio = mias[t]!;
    const antes = cuadros[t - base]!;
    const despues = yo === 1 ? tickCuadro(antes, mio, suyo) : tickCuadro(antes, suyo, mio);
    cuadros[t - base + 1] = despues;
    for (const ev of despues.partida.eventos) {
      const { type, player, target, slot, health, quality, strike, prop, winner } = ev;
      const clave = [type, player, target, slot, health, quality, strike, prop, winner].join();
      if (vistos.some((v) => v.clave === clave && Math.abs(v.tick - t) <= VENTANA)) continue;
      vistos.push({ clave, tick: t });
      eventos.push(ev);
    }
  };

  /** Rehace desde el primer tick en que se supuso mal. */
  const corregir = () => {
    const hasta = Math.min(suyas.length, tick);
    while (revisado < hasta && usadas[revisado] === suyas[revisado]) revisado++;
    if (revisado < hasta) {
      correcciones.veces++;
      correcciones.ticks += tick - revisado;
      for (let t = revisado; t < tick; t++) jugar(t);
      revisado = hasta;
    }
    // Lo que quedó atrás ya no cambia: se anotan las huellas y se tira.
    for (let t = base + 1; t <= revisado; t++)
      if (t % CADA_HUELLA === 0) huellas.push({ tick: t, valor: huella(cuadros[t - base]!) });
    cuadros = cuadros.slice(revisado - base);
    base = revisado;
    vistos = vistos.filter((v) => v.tick >= base - VENTANA);
  };

  return {
    get tick() {
      return tick;
    },
    get recibidos() {
      return suyas.length;
    },
    get cuadro() {
      return cuadros[tick - base]!;
    },
    get seguro() {
      return cuadros[0]!;
    },
    mias,
    suyas,
    correcciones,
    puedeAvanzar: () => tick - suyas.length < MAX_ADELANTO,
    avanzar: (bits) => {
      mias.push(bits);
      jugar(tick);
      tick++;
      corregir();
    },
    recibir: (desde, bits) => {
      if (desde > suyas.length) return;
      const nuevos = bits.slice(suyas.length - desde);
      if (nuevos.length === 0) return;
      suyas.push(...nuevos);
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
