/**
 * Una carrera entre varias compus, de un lado. Todos juegan sin esperar a nadie:
 *
 * - Cada uno le manda sus volantes al que creó la sala (el jefe).
 * - El jefe **confirma** cada tick apenas tiene los de todos, o a los `PACIENCIA` ticks con lo que haya: al
 *   que falta se le repite lo último y, si sigue sin aparecer, lo maneja la CPU hasta que vuelva.
 * - Lo confirmado le llega a todos y es lo único que decide la carrera. Lo que se ve es una predicción
 *   (`linea.ts`).
 *
 * No sabe por dónde viajan los paquetes (`enviar`), así se prueba sin red.
 */
import { avanzar } from '../../ui/loop';
import type { Carrera, Suceso } from '../motor/tipos';
import { aTexto, huellaDe } from '../motor/copiar';
import { crearLinea, esCpu } from './linea';
import type { Linea } from './linea';
import { MAX_CUADROS, escribirPaquete, leerPaquete } from './paquetes';
import { CPU, SUELTO } from './volantes';

/** Cuánto espera el jefe los volantes que faltan (200 ms). Hasta acá, nadie pierde un botón. */
export const PACIENCIA = 12;
/** Cuánto repite lo último de alguien antes de pasárselo a la CPU (medio segundo). */
const REPITE = 30;
/** Cuánto se puede adelantar un invitado a lo último confirmado. Después, espera. */
export const MAX_ADELANTO = 60;
/** Sin jugar ningún tick igual se manda algo cada tanto. */
const CADA_ENVIO = 1 / 30;
/** Cada cuántos ticks se comparan las huellas. */
export const CADA_HUELLA = 120;
/** Ticks de margen para que lo propio llegue a tiempo aunque un paquete se atrase. */
const COLCHON = 5;
const PESO = 0.06;

export interface Huella {
  readonly tick: number;
  readonly valor: number;
}

export interface Corrida {
  readonly linea: Linea;
  /** El kart de cada persona. */
  readonly personas: readonly number[];
  /** Todavía no largó: falta que carguen los demás. */
  readonly quieta: boolean;
  /** Segundos que lleva frenada porque no llega nada. */
  readonly esperando: number;
  /** Cuánto falta para el próximo tick, de 0 a 1. */
  readonly alfa: number;
  /** De quién se perdió la señal (o se fue): por ahora lo maneja la CPU. */
  autos: () => readonly boolean[];
  /** Un cuadro de pantalla; `leer` da el volante propio y se llama una vez por tick. */
  cuadro: (dt: number, leer: () => number) => Suceso[];
  /** Llega un paquete; para el jefe, `de` es la persona que lo manda. */
  recibir: (datos: ArrayBuffer | Uint8Array, de: number) => void;
  sacarHuellas: () => Huella[];
}

export interface Jefe extends Corrida {
  /** Ya cargaron todos. */
  arrancar: () => void;
  /** Esa persona se fue y no vuelve. */
  darDeBaja: (persona: number) => void;
  /** La carrera confirmada, para el que se desfasó. */
  estado: () => string;
}

export interface Invitado extends Corrida {
  /** Se fue el jefe: sigue acá, y a los demás los maneja la CPU. */
  seguirSolo: () => void;
  /** Reemplaza la carrera confirmada por la del jefe; `false` si no se entiende. */
  ponerEstado: (texto: string) => boolean;
}

export interface DatosDeCorrida {
  /** Dos carreras iguales recién creadas. */
  vista: Carrera;
  firme: Carrera;
  /** El kart de cada persona; la 0 es el jefe. */
  personas: readonly number[];
  /** Número de carrera en la sala. */
  numero: number;
}

/** Lo que tienen en común los dos lados. */
function base({ vista, firme, personas }: DatosDeCorrida, yo: number) {
  const linea = crearLinea(vista, firme, personas, yo);
  let huellas: Huella[] = [];
  return {
    linea,
    confirmar: (cuadro: readonly number[]) => {
      linea.confirmar(cuadro);
      const tick = linea.firmes.length;
      if (tick % CADA_HUELLA === 0) huellas.push({ tick, valor: huellaDe(firme) });
    },
    autos: () => {
      const ultimo = linea.firmes.at(-1);
      return personas.map((_, p) => esCpu(ultimo?.[p]));
    },
    sacarHuellas: () => {
      const salen = huellas;
      huellas = [];
      return salen;
    },
  };
}

export function crearJefe(
  datos: DatosDeCorrida,
  enviar: (persona: number, datos: Uint8Array<ArrayBuffer>) => void,
): Jefe {
  const { personas, numero } = datos;
  const { linea, confirmar, autos, sacarHuellas } = base(datos, 0);
  const otros = personas.map(() => ({
    /** Hasta dónde le llegó lo confirmado y cuántos volantes suyos seguidos hay. */
    vio: 0,
    seguidos: 0,
    tick: 0,
    /** El último volante de verdad y en qué tick fue. */
    ultimo: SUELTO,
    en: 0,
    baja: false,
  }));
  let quieta = true;
  let acumulado = 0;
  let sinEnviar = 0;

  /** El volante de esa persona en ese tick, o `undefined` si todavía vale la pena esperarlo. */
  const volanteDe = (p: number, t: number): number | undefined => {
    const o = otros[p]!;
    const bits = o.baja ? CPU : linea.anotado(p, t);
    if (bits !== undefined) {
      if (!o.baja) [o.ultimo, o.en] = [bits, t];
      return bits;
    }
    if (t >= linea.tick - PACIENCIA) return undefined;
    return t - o.en <= REPITE ? o.ultimo : CPU;
  };

  const confirmarLoQueSePueda = () => {
    while (linea.firmes.length < linea.tick) {
      const t = linea.firmes.length;
      const cuadro: number[] = [];
      for (let p = 0; p < personas.length; p++) {
        const bits = volanteDe(p, t);
        if (bits === undefined) return;
        cuadro.push(bits);
      }
      confirmar(cuadro);
    }
  };

  const repartir = () => {
    sinEnviar = 0;
    otros.forEach((o, p) => {
      if (p === 0 || o.baja) return;
      // Lo que ya está confirmado no hace falta que llegue.
      while (o.seguidos < linea.firmes.length || linea.anotado(p, o.seguidos) !== undefined)
        o.seguidos++;
      enviar(
        p,
        escribirPaquete({
          carrera: numero,
          tick: linea.tick,
          ventaja: linea.tick - o.tick,
          recibidos: o.seguidos,
          desde: o.vio,
          cuadros: linea.firmes.slice(o.vio, o.vio + MAX_CUADROS),
        }),
      );
    });
  };

  return {
    linea,
    personas,
    get quieta() {
      return quieta;
    },
    esperando: 0,
    get alfa() {
      return acumulado * 60;
    },
    autos,
    sacarHuellas,
    arrancar: () => {
      quieta = false;
    },
    darDeBaja: (p) => {
      if (p > 0) otros[p]!.baja = true;
    },
    estado: () => aTexto(datos.firme),
    cuadro: (dt, leer) => {
      if (quieta) return [];
      const avance = avanzar(acumulado, dt);
      acumulado = avance.acumulado;
      linea.suavizar(dt);
      // Primero lo que llegó, así lo nuevo se juega sobre lo cierto.
      confirmarLoQueSePueda();
      linea.acomodar();
      for (let i = 0; i < avance.ticks; i++) linea.avanzar(leer());
      confirmarLoQueSePueda();
      linea.acomodar();
      sinEnviar += dt;
      if (avance.ticks > 0 || sinEnviar >= CADA_ENVIO) repartir();
      return linea.sacarSucesos();
    },
    recibir: (crudo, de) => {
      const o = otros[de];
      const p = leerPaquete(crudo, 1);
      if (!o || de === 0 || !p || p.carrera !== (numero & 255)) return;
      // Pueden llegar desordenados: vale el más nuevo.
      o.tick = Math.max(o.tick, p.tick);
      if (p.recibidos <= linea.firmes.length) o.vio = Math.max(o.vio, p.recibidos);
      // Muy adelantado no puede venir: es basura.
      if (p.desde > linea.tick + 600) return;
      p.cuadros.forEach(([bits], i) => linea.anotar(de, p.desde + i, bits! & CPU ? SUELTO : bits!));
    },
  };
}

export function crearInvitado(
  datos: DatosDeCorrida & { yo: number },
  enviar: (datos: Uint8Array<ArrayBuffer>) => void,
): Invitado {
  const { personas, numero, yo } = datos;
  const { linea, confirmar, autos, sacarHuellas } = base(datos, yo);
  let solo = false;
  let acumulado = 0;
  let sinEnviar = 0;
  let esperando = 0;
  /** Cuántos ticks propios ya tiene el jefe. */
  let confirmados = 0;
  let suTick = 0;
  let suVentaja = 0;
  /** Cuánto se va adelante del jefe y cuánto tarda en llegar un paquete, en ticks y en promedio. */
  let adelanto = 0;
  let ida = 0;

  const mandar = () => {
    sinEnviar = 0;
    const desde = Math.max(confirmados, linea.firmes.length);
    const cuadros: number[][] = [];
    for (let t = desde; t < linea.tick && cuadros.length < MAX_CUADROS; t++)
      cuadros.push([linea.anotado(yo, t) ?? SUELTO]);
    enviar(
      escribirPaquete({
        carrera: numero,
        tick: linea.tick,
        ventaja: linea.tick - suTick,
        recibidos: linea.firmes.length,
        desde,
        cuadros,
      }),
    );
  };

  /**
   * Con la misma hora que el jefe alcanza si los paquetes llegan antes de que se le acabe la paciencia. Si
   * está más lejos, este va un poco adelantado.
   */
  const ritmo = (): number => {
    const ventaja = linea.tick - suTick;
    const nuevo = (ventaja - suVentaja) / 2;
    // De golpe tan lejos es que volvió de un corte: el promedio viejo no sirve.
    const peso = Math.abs(nuevo - adelanto) > 15 ? 1 : PESO;
    adelanto += (nuevo - adelanto) * peso;
    ida += ((ventaja + suVentaja) / 2 - ida) * peso;
    const sobra = adelanto - Math.max(0, ida + COLCHON - PACIENCIA);
    if (sobra > 5) return 0.8;
    if (sobra > 1) return 0.96;
    if (sobra < -20) return 3;
    if (sobra < -5) return 1.25;
    if (sobra < -1) return 1.04;
    return 1;
  };

  const confirmarSolo = () => {
    while (linea.firmes.length < linea.tick) {
      const t = linea.firmes.length;
      confirmar(personas.map((_, p) => (p === yo ? (linea.anotado(yo, t) ?? SUELTO) : CPU)));
    }
  };

  return {
    linea,
    personas,
    get quieta() {
      return suTick === 0 && !solo;
    },
    get esperando() {
      return esperando;
    },
    get alfa() {
      return Math.min(1, acumulado * 60);
    },
    autos,
    sacarHuellas,
    seguirSolo: () => {
      solo = true;
      esperando = 0;
      confirmarSolo();
      linea.acomodar();
    },
    ponerEstado: (texto) => !solo && linea.reemplazar(texto),
    cuadro: (dt, leer) => {
      linea.acomodar();
      if (suTick === 0 && !solo) {
        // Que el jefe sepa que está.
        sinEnviar += dt;
        if (sinEnviar >= CADA_ENVIO) mandar();
        return linea.sacarSucesos();
      }
      const avance = avanzar(acumulado, dt * (solo ? 1 : ritmo()));
      acumulado = avance.acumulado;
      linea.suavizar(dt);
      let jugados = 0;
      const puede = () => solo || linea.tick - linea.firmes.length < MAX_ADELANTO;
      while (jugados < avance.ticks && puede()) {
        linea.avanzar(leer());
        jugados++;
      }
      if (solo) confirmarSolo();
      if (jugados > 0) esperando = 0;
      else if (!puede()) {
        esperando += dt;
        acumulado = 0;
      }
      sinEnviar += dt;
      if (!solo && (jugados > 0 || sinEnviar >= CADA_ENVIO)) mandar();
      return linea.sacarSucesos();
    },
    recibir: (crudo) => {
      const p = leerPaquete(crudo, personas.length);
      if (solo || !p || p.carrera !== (numero & 255)) return;
      if (p.tick >= suTick) {
        suTick = p.tick;
        suVentaja = p.ventaja;
      }
      confirmados = Math.max(confirmados, p.recibidos);
      // Un hueco no cuenta: el próximo lo trae de nuevo.
      if (p.desde > linea.firmes.length) return;
      for (const cuadro of p.cuadros.slice(linea.firmes.length - p.desde)) confirmar(cuadro);
    },
  };
}
