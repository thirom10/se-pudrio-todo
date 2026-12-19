/**
 * Lista de movimientos de un personaje armada desde su ficha: teclas, frame data, especial
 * con su secuencia en flechas, X-ray y cadenas de combo. Pura; la muestra el panel de práctica.
 */
import type {
  AttackData,
  AttackSlot,
  ButtonName,
  MotionDirection,
  SpecialInput,
} from '../engine/types';
import type { Ficha, FichaEspecial } from '../characters/ficha';

export interface Movimiento {
  nombre: string;
  teclas: string;
  inicio?: number;
  activo?: number;
  recuperacion?: number;
  dano?: number;
}

export interface ListaMovimientos {
  movimientos: Movimiento[];
  /** "Puño → Puño fuerte, Patada fuerte". */
  cadenas: string[];
}

const FLECHAS: Readonly<Record<MotionDirection, readonly [string, string]>> = {
  down: ['↓', '↓'],
  up: ['↑', '↑'],
  forward: ['→', '←'],
  back: ['←', '→'],
  'down-forward': ['↘', '↙'],
  'down-back': ['↙', '↘'],
};

/** Flecha de una dirección; `facing` 1 = mirando a la derecha. */
export function flechaDe(d: MotionDirection, facing: 1 | -1 = 1): string {
  return FLECHAS[d][facing === 1 ? 0 : 1];
}

const BOTONES: Readonly<Record<ButtonName, string>> = {
  punchLight: 'J',
  punchHeavy: 'K',
  kickLight: 'U',
  kickHeavy: 'I',
  punch: 'J/K',
  kick: 'U/I',
};

export function teclaDeBoton(b: ButtonName): string {
  return BOTONES[b];
}

export function teclasDeEntrada(e: SpecialInput, facing: 1 | -1 = 1): string {
  return `${e.motion.map((d) => flechaDe(d, facing)).join(' ')} + ${teclaDeBoton(e.button)}`;
}

const NORMALES: readonly (readonly [Exclude<AttackSlot, 'special'>, string, string])[] = [
  ['punch_light', 'Puño', 'J'],
  ['punch_heavy', 'Puño fuerte', 'K'],
  ['kick_light', 'Patada', 'U'],
  ['kick_heavy', 'Patada fuerte', 'I'],
  ['crouch_punch', 'Puño agachado', 'S + J'],
  ['crouch_kick', 'Barrida agachado', 'S + U'],
  ['grab', 'Agarrar / tirar objeto', 'H'],
];

const datosDe = (d: AttackData) => ({
  inicio: d.frames.startup,
  activo: d.frames.active,
  recuperacion: d.frames.recovery,
  dano: d.damage,
});

function nombreRanura(ficha: Ficha, slot: AttackSlot): string {
  if (slot === 'special') return ficha.especial.nombre;
  return NORMALES.find(([s]) => s === slot)?.[1] ?? slot;
}

/** Especial extra de la ficha (por ejemplo la botella de Thiago): nombre, entrada y datos. */
export type EspecialExtra = Pick<FichaEspecial, 'nombre' | 'entrada' | 'datos'>;

/**
 * `extras`: especiales extra de la ficha, uno por fila después del especial. Punto de
 * integración: cuando la ficha traiga su lista (p. ej. `ficha.especiales`), el panel la pasa acá.
 */
export function listaDeMovimientos(
  ficha: Ficha,
  facing: 1 | -1 = 1,
  extras: readonly EspecialExtra[] = [],
): ListaMovimientos {
  const movimientos: Movimiento[] = NORMALES.map(([slot, nombre, teclas]) => ({
    nombre,
    teclas,
    ...datosDe(ficha.ataques[slot]),
  }));
  const esp = ficha.especial;
  movimientos.push({
    nombre: esp.nombre,
    teclas: esp.entrada ? teclasDeEntrada(esp.entrada, facing) : '—',
    ...datosDe(esp.datos ?? ficha.ataques[esp.ranura]),
  });
  for (const x of extras)
    movimientos.push({
      nombre: x.nombre,
      teclas: x.entrada ? teclasDeEntrada(x.entrada, facing) : '—',
      ...(x.datos ? datosDe(x.datos) : {}),
    });
  movimientos.push({ nombre: `X-ray: ${ficha.xray.nombre}`, teclas: 'K + I' });
  const cadenas = Object.entries(ficha.cadenas ?? {})
    .filter(([, a]) => a && a.length > 0)
    .map(
      ([de, a]) =>
        `${nombreRanura(ficha, de as AttackSlot)} → ${(a ?? []).map((s) => nombreRanura(ficha, s)).join(', ')}`,
    );
  return { movimientos, cadenas };
}
