/**
 * La carrera en una compu, online. Son dos copias: `firme` solo avanza con volantes confirmados y es igual
 * en todas las compus; `vista` es la que se ve y va más adelante, con lo propio al instante y suponiendo
 * que los demás siguen igual. Si lo supuesto no era, `vista` se rehace desde `firme`. Puro: no sabe de red.
 */
import { copiarCarrera, deTexto } from '../motor/copiar';
import { vueltaCorta } from '../motor/azar';
import { avanzarCarrera } from '../motor/carrera';
import type { Volantes } from '../motor/carrera';
import type { Carrera, Suceso } from '../motor/tipos';
import { CPU, SUELTO, deBits } from './volantes';

/** Lo que falta para que un kart corregido llegue a su lugar: se dibuja corrido y se achica solo. */
export interface Corrimiento {
  x: number;
  y: number;
  z: number;
  rumbo: number;
}

/** Al rehacer, un suceso puede caer unos ticks antes o después: es el mismo y no suena dos veces. */
const VENTANA = 6;
/** Más lejos que esto (m) no se disimula: aparece en su lugar. */
const SALTO = 9;
/** Qué rápido se acomoda (por segundo). */
const APURO = 9;

export interface Linea {
  readonly vista: Carrera;
  readonly firme: Carrera;
  /** Ticks jugados en `vista`. */
  readonly tick: number;
  /** Los volantes confirmados de cada tick, en el orden de `personas`. */
  readonly firmes: readonly (readonly number[])[];
  readonly corrimientos: readonly Corrimiento[];
  /** Cuántas veces se rehizo y cuántos ticks, para medir. */
  readonly correcciones: { veces: number; ticks: number };
  /** Juega un tick más; `mio` es el volante propio. */
  avanzar: (mio: number) => void;
  /** Lo que apretó uno en un tick que todavía no está confirmado. */
  anotar: (persona: number, tick: number, bits: number) => void;
  /** Lo que se anotó de esa persona en ese tick, si llegó. */
  anotado: (persona: number, tick: number) => number | undefined;
  confirmar: (cuadro: readonly number[]) => void;
  /** Después de confirmar: rehace lo que se ve, si hace falta. */
  acomodar: () => void;
  /** Cambia `firme` por la de otra compu (`aTexto`) y rehace todo; `false`, sin tocar nada, si no sirve. */
  reemplazar: (texto: string) => boolean;
  /** Pasa el tiempo para los corrimientos. */
  suavizar: (dt: number) => void;
  sacarSucesos: () => Suceso[];
}

/** `vista` y `firme` son dos carreras iguales recién creadas; `personas`, el kart de cada una. */
export function crearLinea(
  vista: Carrera,
  firme: Carrera,
  personas: readonly number[],
  yo: number,
): Linea {
  const firmes: (readonly number[])[] = [];
  const anotados: (number | undefined)[][] = personas.map(() => []);
  /** Lo que se usó en cada tick de `vista`. */
  const usados: (readonly number[])[] = [];
  const corrimientos = vista.karts.map((): Corrimiento => ({ x: 0, y: 0, z: 0, rumbo: 0 }));
  const correcciones = { veces: 0, ticks: 0 };
  let tick = 0;
  let mal = false;
  let sucesos: Suceso[] = [];
  let vistos: { clave: string; tick: number }[] = [];

  const jugar = (c: Carrera, cuadro: readonly number[]) => {
    const volantes: Record<number, Volantes[number]> = {};
    personas.forEach((kart, p) => (volantes[kart] = deBits(cuadro[p]!)));
    avanzarCarrera(c, volantes);
  };

  const suponer = (t: number): readonly number[] =>
    firmes[t] ??
    personas.map((_, p) => {
      const sabido = anotados[p]![t];
      if (sabido !== undefined) return sabido;
      const ultimo = p === yo ? anotados[p]!.at(-1) : undefined;
      return ultimo ?? firmes.at(-1)?.[p] ?? SUELTO;
    });

  const jugarVista = (t: number) => {
    const cuadro = suponer(t);
    usados[t] = cuadro;
    jugar(vista, cuadro);
    for (const s of vista.sucesos) {
      const clave = claveDe(s);
      if (vistos.some((v) => v.clave === clave && Math.abs(v.tick - t) <= VENTANA)) continue;
      vistos.push({ clave, tick: t });
      sucesos.push(s);
    }
  };

  const rehacer = () => {
    const antes = vista.karts.map(({ x, y, z, rumbo }) => ({ x, y, z, rumbo }));
    const llegaba = tick;
    copiarCarrera(firme, vista);
    tick = Math.max(tick, firmes.length);
    if (tick > firmes.length) {
      correcciones.veces++;
      correcciones.ticks += tick - firmes.length;
      for (let t = firmes.length; t < tick; t++) jugarVista(t);
    }
    mal = false;
    vista.karts.forEach((k, i) => {
      const c = corrimientos[i]!;
      const a = antes[i]!;
      const nuevo = {
        x: c.x + a.x - k.x,
        y: c.y + a.y - k.y,
        z: c.z + a.z - k.z,
        rumbo: vueltaCorta(c.rumbo + a.rumbo - k.rumbo),
      };
      const lejos = nuevo.x ** 2 + nuevo.y ** 2 + nuevo.z ** 2 > SALTO ** 2;
      Object.assign(c, lejos || llegaba !== tick ? { x: 0, y: 0, z: 0, rumbo: 0 } : nuevo);
    });
  };

  return {
    vista,
    firme,
    get tick() {
      return tick;
    },
    firmes,
    corrimientos,
    correcciones,
    avanzar: (mio) => {
      anotados[yo]![tick] ??= mio;
      jugarVista(tick);
      tick++;
    },
    anotar: (persona, t, bits) => {
      if (t < firmes.length) return;
      anotados[persona]![t] ??= bits;
      if (t < tick && usados[t]![persona] !== anotados[persona]![t]) mal = true;
    },
    anotado: (persona, t) => anotados[persona]![t],
    confirmar: (cuadro) => {
      const t = firmes.length;
      firmes.push(cuadro);
      jugar(firme, cuadro);
      if (t >= tick) {
        // La compu estuvo parada: lo que se ve quedó atrás.
        sucesos.push(...firme.sucesos);
        mal = true;
      } else if (usados[t]!.some((b, p) => b !== cuadro[p])) mal = true;
    },
    acomodar: () => {
      if (mal) rehacer();
      vistos = vistos.filter((v) => v.tick >= firmes.length - VENTANA * 2);
    },
    reemplazar: (texto) => {
      if (!deTexto(firme, texto)) return false;
      // Mientras viajaba se confirmaron más ticks, y se los vuelve a jugar; o todavía no llegaron, y no
      // hacen falta.
      while (firmes.length < firme.tick) firmes.push(personas.map(() => SUELTO));
      for (const cuadro of firmes.slice(firme.tick)) jugar(firme, cuadro);
      rehacer();
      return true;
    },
    suavizar: (dt) => {
      const queda = Math.exp(-dt * APURO);
      for (const c of corrimientos) {
        c.x *= queda;
        c.y *= queda;
        c.z *= queda;
        c.rumbo *= queda;
      }
    },
    sacarSucesos: () => {
      const salen = sucesos;
      sucesos = [];
      return salen;
    },
  };
}

/** Sin los números que cambian un pelito al rehacer, como la fuerza de un choque. */
function claveDe(s: Suceso): string {
  const { tipo, kart, luz, de, poder, con, vuelta } = s as Partial<Record<string, unknown>>;
  return [tipo, kart, luz, de, poder, con, vuelta].join();
}

export const esCpu = (bits: number | undefined): boolean => bits === CPU;
