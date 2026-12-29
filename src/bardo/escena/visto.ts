/**
 * Cómo se ve cada peleador, que no es lo mismo que dónde está: el motor lo mueve a saltos de un tick y, online,
 * a veces lo corrige. Acá se suaviza y se recuerda lo que le acaba de pasar, para dibujar la reacción.
 */
import type { AttackSlot } from '../../engine/types';
import type { PisoDePelea } from '../../scenes/Rompibles';
import { vueltaCorta } from '../../scenes/marco';
import type { Pose } from '../../scenes/poses';
import { pisoEn } from '../../scenes/marco';
import type { FichaEscenario } from '../../stages/fichaEscenario';
import { ZONAS } from '../../ui/impacto';
import type { Zona } from '../../ui/impacto';
import { useBardo } from '../estado';
import type { SucesoVisto } from '../estado';
import { mirada } from '../motor/sentidos';
import type { Pelea, Peleador, Suceso } from '../motor/tipos';

export interface Visto {
  x: number;
  y: number;
  z: number;
  rumbo: number;
  /** Alto del piso: los escalones se suben de a poco. */
  piso: number;
  zona: Zona;
  /** Fogonazo y temblor del último golpe, de 1 a 0. */
  golpe: number;
  /** Un movimiento que el motor no tiene: el rodillazo, el lanzamiento. */
  gesto: { pose: keyof typeof GESTOS; queda: number } | null;
  /**
   * Segundos que le quedan clavado en el golpe. Es solo del dibujo: la pelea sigue de largo y después la
   * alcanza, así online nadie espera a nadie.
   */
  pausa: number;
}

/** Lo que hace el que tiene a otro agarrado. */
export const GESTOS = {
  rodilla: {
    lS: [-1.5, 0, 0.1],
    lE: [-0.5],
    rS: [-1.5, 0, -0.1],
    rE: [-0.5],
    torso: [-0.18],
    lH: [0.12],
    lK: [0.15],
    rH: [-1.75],
    rK: [1.95],
    gesto: 'furia',
  },
  lanza: {
    lS: [-1.75, 0, -0.35],
    lE: [-0.15],
    rS: [-1.75, 0, 0.35],
    rE: [-0.15],
    torso: [0.42, 0.5],
    lH: [-0.75, 0, 0.1],
    lK: [0.8],
    rH: [0.55, 0, -0.1],
    rK: [0.35],
    hy: -0.14,
    gesto: 'furia',
    open: true,
  },
  estampa: {
    lS: [-0.95, 0, 0.15],
    lE: [-0.35],
    rS: [-0.95, 0, -0.15],
    rE: [-0.35],
    torso: [1.05],
    head: [-0.3],
    lH: [-1.1, 0, 0.2],
    lK: [1.35],
    rH: [-0.7, 0, -0.2],
    rK: [1.3],
    hy: -0.3,
    gesto: 'furia',
    open: true,
  },
  /** Con los brazos abiertos: lo tiene la gente. */
  sujeto: {
    lS: [-0.35, 0, 1.45],
    lE: [-0.35],
    rS: [-0.35, 0, -1.45],
    rE: [-0.35],
    torso: [-0.22],
    head: [0.3],
    lH: [-0.45, 0, 0.12],
    lK: [0.5],
    rH: [0.2, 0, -0.12],
    rK: [0.35],
    hy: -0.08,
  },
  /** Devuelve el golpe con las dos manos. */
  devuelve: {
    lS: [-1.6, 0, -0.1],
    lE: [-0.1],
    rS: [-1.6, 0, 0.1],
    rE: [-0.1],
    torso: [0.3],
    lH: [-0.85, 0, 0.12],
    lK: [0.95],
    rH: [0.5, 0, -0.12],
    rK: [0.3],
    hy: -0.16,
    gesto: 'furia',
    open: true,
  },
  grita: {
    lS: [-0.25, 0, 1.15],
    lE: [-1.5],
    rS: [-0.25, 0, -1.15],
    rE: [-1.5],
    torso: [-0.3],
    head: [-0.4],
    lH: [-0.2, 0, 0.3],
    rH: [-0.2, 0, -0.3],
    lK: [0.35],
    rK: [0.35],
    hy: -0.05,
    gesto: 'furia',
    open: true,
  },
} as const satisfies Record<string, Pose>;

const TICKS_DE_GESTO = {
  rodilla: 12,
  lanza: 20,
  estampa: 22,
  grita: 34,
  devuelve: 18,
  sujeto: 1,
} as const;
const GESTO_DE = {
  rodillazo: 'rodilla',
  lanzar: 'lanza',
  estampar: 'estampa',
  furia: 'grita',
  contra: 'devuelve',
} as const;

const vistoDe = (p: Peleador, piso: number): Visto => {
  const m = mirada(p.f);
  return {
    x: p.f.x,
    y: p.f.y,
    z: p.f.z,
    rumbo: Math.atan2(m.x, m.z),
    piso,
    zona: 'media',
    golpe: 0,
    gesto: null,
    pausa: 0,
  };
};

/** Más lejos que esto en un cuadro no es un paso: aparece allá. */
const SALTO = 1.6;
/** Rapidez con que lo dibujado alcanza al motor. */
const K = 55;

/** Un cuadro más: acerca lo dibujado a lo que dice el motor y apaga los fogonazos. */
export function suavizar(
  vistos: Visto[],
  s: Pelea,
  escenario: FichaEscenario,
  corrimientos: readonly { x: number; y: number; z: number; rumbo: number }[] | null,
  dt: number,
): void {
  const k = 1 - Math.exp(-dt * K);
  s.peleadores.forEach((p, i) => {
    const suelo = pisoEn(escenario, p.f.x, p.f.z);
    const v = (vistos[i] ??= vistoDe(p, suelo));
    const c = corrimientos?.[i];
    const x = p.f.x + (c?.x ?? 0);
    const y = p.f.y + (c?.y ?? 0);
    const z = p.f.z + (c?.z ?? 0);
    const m = mirada(p.f);
    // Clavado en el golpe: no se mueve, y al soltarse alcanza al motor de un tirón.
    if (v.pausa > 0) {
      v.pausa -= dt;
      return;
    }
    const kk = Math.hypot(x - v.x, z - v.z) > SALTO ? 1 : k;
    v.x += (x - v.x) * kk;
    v.y += (y - v.y) * kk;
    v.z += (z - v.z) * kk;
    v.piso += (suelo - v.piso) * (1 - Math.exp(-dt * 14));
    v.rumbo += vueltaCorta(v.rumbo, Math.atan2(m.x, m.z) + (c?.rumbo ?? 0)) * k;
    v.golpe = Math.max(0, v.golpe - dt * 5);
    if (v.gesto && (v.gesto.queda -= dt * 60) <= 0) v.gesto = null;
  });
}

/** Desde este daño un golpe pesa. */
const PESADO = 9;
/** Cuánto se clavan los dos (s): lo que hace que un golpe fuerte se sienta fuerte. */
export function pesoDe(s: Suceso): number {
  switch (s.tipo) {
    case 'golpe':
    case 'cosazo':
      return (s.danio ?? 0) < PESADO ? 0 : Math.min(0.11, 0.045 + (s.danio ?? 0) / 350);
    case 'contra':
      return 0.13;
    case 'estampar':
      return 0.11;
    case 'choque':
    case 'guardia_rota':
      return 0.09;
    default:
      return 0;
  }
}

/** Lo que cambia en cómo se ve cada uno. */
export function anotarSuceso(vistos: readonly Visto[], s: Suceso): void {
  const a = s.a === undefined ? undefined : vistos[s.a];
  if (a && s.danio) {
    a.golpe = Math.min(1, 0.45 + s.danio / 22);
    a.zona = ZONAS[s.slot as AttackSlot] ?? 'media';
  }
  const gesto = GESTO_DE[s.tipo as keyof typeof GESTO_DE];
  const de = vistos[s.de];
  const peso = pesoDe(s);
  if (peso > 0) {
    if (a) a.pausa = peso;
    // El que tiró a otro contra algo ya no lo está tocando.
    if (de && s.tipo !== 'choque' && s.tipo !== 'cosazo') de.pausa = peso;
  }
  if (gesto && de) de.gesto = { pose: gesto, queda: TICKS_DE_GESTO[gesto] };
}

/** Para leer una sola vez cada suceso que se publicó. */
export function crearLector(): (atender: (s: Suceso) => void) => void {
  let leido = 0;
  return (atender) => {
    const { sucesos }: { sucesos: SucesoVisto[] } = useBardo.getState();
    for (const { id, s } of sucesos) {
      if (id <= leido) continue;
      leido = id;
      atender(s);
    }
  };
}

/** Qué muebles siguen en pie y dónde está cada uno, para `Rompibles`. */
export function pisoDeBardo(): PisoDePelea | null {
  const s = useBardo.getState().pelea;
  return s && { arena: s.arena, gente: s.peleadores.map((p) => p.f) };
}
