/** Jugar desde la misma compu: el teclado hace de palanca y de los dos botones. */
import type { Entrada } from './mando';

type Orden = 'arriba' | 'abajo' | 'izq' | 'der' | 'a' | 'b';

const TECLAS: Readonly<Record<string, Orden>> = {
  ArrowUp: 'arriba',
  KeyW: 'arriba',
  ArrowDown: 'abajo',
  KeyS: 'abajo',
  ArrowLeft: 'izq',
  KeyA: 'izq',
  ArrowRight: 'der',
  KeyD: 'der',
  Space: 'a',
  KeyJ: 'a',
  KeyK: 'b',
};
/** Cómo se llama cada botón en el teclado, para la ayuda. */
export const TECLA_DE = { a: 'Espacio', b: 'K' } as const;

export const esTecla = (code: string): boolean => code in TECLAS;

/** Las teclas apretadas, como palanca y botones. Lo usan la compu y la página del celular. */
export class Teclado {
  private van = new Set<string>();
  private toques = { a: false, b: false };

  apretar(code: string): void {
    const que = TECLAS[code];
    if (!que || this.van.has(code)) return;
    this.van.add(code);
    if (que === 'a' || que === 'b') this.toques[que] = true;
  }
  soltar(code: string): void {
    this.van.delete(code);
  }
  soltarTodo(): void {
    this.van.clear();
    this.olvidarToques();
  }
  /** Lo que se apretó antes de empezar no cuenta. */
  olvidarToques(): void {
    this.toques = { a: false, b: false };
  }

  palanca(): Pick<Entrada, 'x' | 'y' | 'a' | 'b'> {
    const va = new Set([...this.van].map((c) => TECLAS[c]));
    const eje = (mas: Orden, menos: Orden) => (va.has(mas) ? 1 : 0) - (va.has(menos) ? 1 : 0);
    const [x, y] = [eje('der', 'izq'), eje('abajo', 'arriba')];
    // En diagonal no se va más rápido que derecho.
    const k = x && y ? Math.SQRT1_2 : 1;
    return { x: x * k, y: y * k, a: va.has('a'), b: va.has('b') };
  }
  /** Lo de este tick: cada toque sale una sola vez, aunque se haya soltado enseguida. */
  leer(): Entrada {
    const { a: tocoA, b: tocoB } = this.toques;
    this.olvidarToques();
    const p = this.palanca();
    return { ...p, a: p.a || tocoA, b: p.b || tocoB, tocoA, tocoB };
  }
}

/** El de esta compu. */
export const teclado = new Teclado();
