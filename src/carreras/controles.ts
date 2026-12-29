/** Teclado y joystick para manejar. La lectura es pura; `engancharVolante` la conecta a la ventana. */
import { acotar } from './motor/azar';
import type { Volante } from './motor/tipos';
import {
  apretado,
  botonesDe,
  leerMenu,
  mandosConectados,
  nombresDe,
  unoOElOtro,
} from '../ui/mandos';
import type { EstadoMando } from '../ui/mandos';

type Orden =
  'acelera' | 'frena' | 'izquierda' | 'derecha' | 'derrapa' | 'turbo' | 'poder' | 'atras';

/** Con WASD, los botones van en J, K, L y espacio; con las flechas, en Z, X, C y espacio. */
export const TECLAS: Readonly<Record<string, Orden>> = {
  KeyW: 'acelera',
  ArrowUp: 'acelera',
  KeyS: 'frena',
  ArrowDown: 'frena',
  KeyA: 'izquierda',
  ArrowLeft: 'izquierda',
  KeyD: 'derecha',
  ArrowRight: 'derecha',
  Space: 'derrapa',
  KeyK: 'turbo',
  KeyX: 'turbo',
  KeyJ: 'poder',
  KeyZ: 'poder',
  KeyL: 'atras',
  KeyC: 'atras',
};

export function volanteDeTeclas(teclas: Iterable<string>): Volante {
  const pide = new Set<Orden>();
  for (const t of teclas) if (TECLAS[t]) pide.add(TECLAS[t]);
  return {
    acelera: pide.has('acelera'),
    frena: pide.has('frena'),
    giro: (pide.has('izquierda') ? 1 : 0) - (pide.has('derecha') ? 1 : 0),
    derrapa: pide.has('derrapa'),
    turbo: pide.has('turbo'),
    poder: pide.has('poder') || pide.has('atras'),
    atras: pide.has('atras'),
  };
}

/** Lo que el stick se puede mover sin que doble. */
const MUERTA = 0.16;
const LT = 6;

/** Los botones de las peleas que acá hacen algo. */
const USADOS = [
  'kickLight',
  'kickHeavy',
  'punchLight',
  'punchHeavy',
  'block',
  'grab',
  'xray',
  'pausa',
] as const;

/** El gatillo izquierdo también frena, si no se lo configuró para otra cosa de las que se usan acá. */
const frenaConLT = (m: EstadoMando): boolean => {
  const b = botonesDe(m);
  return (
    (m.mapping === undefined || m.mapping === 'standard') && !USADOS.some((que) => b[que] === LT)
  );
};

/**
 * El joystick usa los botones de las peleas, así lo configurado en Controles vale también acá:
 * patada acelera, patada fuerte frena, bloquear derrapa, agarrar es el turbo, puño, el poder, y puño
 * fuerte, el poder para atrás (también con el stick para abajo).
 */
export function volanteDeMando(m: EstadoMando): Volante {
  const b = botonesDe(m);
  const cruz = leerMenu(m);
  const x = m.axes[0] ?? 0;
  const stick = Math.abs(x) < MUERTA ? 0 : (x - Math.sign(x) * MUERTA) / (1 - MUERTA);
  const fuerte = apretado(m, b.punchHeavy);
  const poder = apretado(m, b.punchLight) || fuerte;
  const lados = (cruz.has('left') ? 1 : 0) - (cruz.has('right') ? 1 : 0);
  return {
    acelera: apretado(m, b.kickLight) || apretado(m, b.xray),
    frena: apretado(m, b.kickHeavy) || (frenaConLT(m) && apretado(m, LT)),
    // El stick dobla de a poco; la cruceta, del todo.
    giro: stick ? acotar(-stick * 1.05, -1, 1) : lados,
    derrapa: apretado(m, b.block),
    turbo: apretado(m, b.grab),
    poder,
    atras: fuerte || (poder && (m.axes[1] ?? 0) > 0.6),
  };
}

export const juntarVolantes = (todos: readonly Volante[]): Volante => ({
  acelera: todos.some((v) => v.acelera),
  frena: todos.some((v) => v.frena),
  // El que más dobla: hay joysticks que el navegador ve dos veces, y sumados doblarían de más.
  giro: todos.reduce((g, v) => (Math.abs(v.giro) > Math.abs(g) ? v.giro : g), 0),
  derrapa: todos.some((v) => v.derrapa),
  turbo: todos.some((v) => v.turbo),
  poder: todos.some((v) => v.poder),
  atras: todos.some((v) => v.atras),
});

/** Qué hace cada tecla y cada botón, para la ayuda. */
export function ayudaDeManejo(m: EstadoMando | undefined): [string, string, string][] {
  const n = nombresDe(m);
  return [
    ['Acelerar', 'W / ↑', unoOElOtro(n.kickLight, n.xray)],
    ['Frenar / marcha atrás', 'S / ↓', n.kickHeavy],
    ['Doblar', 'A D / ← →', 'Stick o cruceta'],
    ['Saltar, truco en el aire y derrapar (mantener)', 'Espacio', n.block],
    ['Turbo del derrape', 'K / X', n.grab],
    ['Usar el poder', 'J / Z', n.punchLight],
    ['Tirarlo para atrás', 'L / C', n.punchHeavy],
    ['Pausa', 'Esc', n.pausa],
  ];
}

export interface ControlDeManejo {
  /** El volante de este tick: un toque muy corto sale igual, una vez. */
  leer: () => Volante;
  soltar: () => void;
}

export function engancharVolante(
  manejando: () => boolean,
  ventana: Window = window,
): ControlDeManejo {
  const apretadas = new Set<string>();
  /** Se apretaron y todavía no salieron en ningún tick. */
  const nuevas = new Set<string>();
  const abajo = (e: KeyboardEvent) => {
    // Quedó apretado de la carrera: que no elija el primer botón de la tabla.
    if (e.code === 'Space' && e.repeat) e.preventDefault();
    if (!manejando() || !TECLAS[e.code] || e.ctrlKey || e.metaKey) return;
    // Que las flechas y el espacio no muevan la página ni aprieten un botón.
    e.preventDefault();
    if (!e.repeat) nuevas.add(e.code);
    apretadas.add(e.code);
  };
  const arriba = (e: KeyboardEvent) => void apretadas.delete(e.code);
  const limpiar = () => {
    apretadas.clear();
    nuevas.clear();
  };
  ventana.addEventListener('keydown', abajo);
  ventana.addEventListener('keyup', arriba);
  ventana.addEventListener('blur', limpiar);
  return {
    leer: () => {
      const teclas = volanteDeTeclas([...apretadas, ...nuevas]);
      nuevas.clear();
      return juntarVolantes([teclas, ...mandosConectados().map(volanteDeMando)]);
    },
    soltar: () => {
      ventana.removeEventListener('keydown', abajo);
      ventana.removeEventListener('keyup', arriba);
      ventana.removeEventListener('blur', limpiar);
    },
  };
}
