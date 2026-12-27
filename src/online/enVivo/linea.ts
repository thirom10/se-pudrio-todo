/**
 * Un juego entre varios, visto desde una compu. Son dos copias: `firme` solo avanza con botones confirmados
 * y es igual en todas; `vista` es la que se ve y va más adelante, con lo propio al instante y suponiendo que
 * los demás siguen igual. Si lo supuesto no era, `vista` se rehace desde `firme`. Puro: no sabe de red.
 */

/** Lo que se dibuja y hay que acomodar de a poco cuando se corrige. */
export interface Cuerpo {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rumbo: number;
}

/** Qué sabe hacer un juego para jugarse así. `E` es su estado y `S`, lo que pasa en un tick. */
export interface JuegoEnVivo<E, S> {
  /** Botones de nadie tocando nada, y la marca de "que lo maneje la CPU". */
  readonly suelto: number;
  readonly cpu: number;
  /**
   * El jefe reparte también lo que todavía no confirmó. Gasta más internet, pero si uno anda lento los demás
   * igual ven enseguida lo que hacen los otros.
   */
  readonly anticipa?: boolean;
  /** Lo que llega de afuera se recorta a botones que existan. */
  limpiar: (bits: number) => number;
  /** Un tick, cambiando `e` en el lugar. `cuadro[p]` es de quien maneja al número `personas[p]`. */
  avanzar: (e: E, personas: readonly number[], cuadro: readonly number[]) => void;
  tick: (e: E) => number;
  sucesos: (e: E) => readonly S[];
  /** Qué suceso es, sin los números que cambian un pelito al rehacer. */
  claveDe: (s: S) => string;
  cuerpos: (e: E) => readonly Cuerpo[];
  copiar: (de: E, a: E) => void;
  aTexto: (e: E) => string;
  /** `false`, sin tocar nada, si no tiene la forma de este juego. */
  deTexto: (e: E, texto: string) => boolean;
  huella: (e: E) => number;
}

/** Lo que falta para que uno corregido llegue a su lugar: se dibuja corrido y se achica solo. */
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

export interface Linea<E, S> {
  readonly vista: E;
  readonly firme: E;
  /** Ticks jugados en `vista`. */
  readonly tick: number;
  /** Los botones confirmados de cada tick, en el orden de `personas`. */
  readonly firmes: readonly (readonly number[])[];
  readonly corrimientos: readonly Corrimiento[];
  /** Cuántas veces se rehizo y cuántos ticks, para medir. */
  readonly correcciones: { veces: number; ticks: number };
  /** Juega un tick más; `mio` son los botones propios. */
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
  sacarSucesos: () => S[];
}

/** `vista` y `firme` son dos estados iguales recién creados; `personas`, a quién maneja cada una. */
export function crearLinea<E, S>(
  juego: JuegoEnVivo<E, S>,
  vista: E,
  firme: E,
  personas: readonly number[],
  yo: number,
): Linea<E, S> {
  const firmes: (readonly number[])[] = [];
  const anotados: (number | undefined)[][] = personas.map(() => []);
  /** Lo que se usó en cada tick de `vista`. */
  const usados: (readonly number[])[] = [];
  const corrimientos = juego
    .cuerpos(vista)
    .map((): Corrimiento => ({ x: 0, y: 0, z: 0, rumbo: 0 }));
  const correcciones = { veces: 0, ticks: 0 };
  let tick = 0;
  let mal = false;
  let sucesos: S[] = [];
  let vistos: { clave: string; tick: number }[] = [];

  const jugar = (e: E, cuadro: readonly number[]) => juego.avanzar(e, personas, cuadro);

  const suponer = (t: number): readonly number[] =>
    firmes[t] ??
    personas.map((_, p) => {
      const sabido = anotados[p]![t];
      if (sabido !== undefined) return sabido;
      const ultimo = p === yo ? anotados[p]!.at(-1) : undefined;
      return ultimo ?? firmes.at(-1)?.[p] ?? juego.suelto;
    });

  const jugarVista = (t: number) => {
    const cuadro = suponer(t);
    usados[t] = cuadro;
    jugar(vista, cuadro);
    for (const s of juego.sucesos(vista)) {
      const clave = juego.claveDe(s);
      if (vistos.some((v) => v.clave === clave && Math.abs(v.tick - t) <= VENTANA)) continue;
      vistos.push({ clave, tick: t });
      sucesos.push(s);
    }
  };

  const rehacer = () => {
    const antes = juego.cuerpos(vista).map(({ x, y, z, rumbo }) => ({ x, y, z, rumbo }));
    const llegaba = tick;
    juego.copiar(firme, vista);
    tick = Math.max(tick, firmes.length);
    if (tick > firmes.length) {
      correcciones.veces++;
      correcciones.ticks += tick - firmes.length;
      for (let t = firmes.length; t < tick; t++) jugarVista(t);
    }
    mal = false;
    juego.cuerpos(vista).forEach((k, i) => {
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
        sucesos.push(...juego.sucesos(firme));
        mal = true;
      } else if (usados[t]!.some((b, p) => b !== cuadro[p])) mal = true;
    },
    acomodar: () => {
      if (mal) rehacer();
      vistos = vistos.filter((v) => v.tick >= firmes.length - VENTANA * 2);
    },
    reemplazar: (texto) => {
      if (!juego.deTexto(firme, texto)) return false;
      // Mientras viajaba se confirmaron más ticks, y se los vuelve a jugar; o todavía no llegaron, y no
      // hacen falta.
      while (firmes.length < juego.tick(firme)) firmes.push(personas.map(() => juego.suelto));
      for (const cuadro of firmes.slice(juego.tick(firme))) jugar(firme, cuadro);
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

/** Ángulo equivalente entre -π y π. */
function vueltaCorta(a: number): number {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}
