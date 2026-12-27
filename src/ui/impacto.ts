/**
 * Impacto de los golpes, por fuera del motor (que sigue determinístico): cuántos ticks se frena
 * la pelea al conectar, en qué zona pegó y cuánto vuela el que queda K.O. Puro.
 */
import type { AttackSlot, EngineEvent, MatchState } from '../engine/types';

export type Zona = 'alta' | 'media' | 'baja' | 'gancho';

export interface Impacto {
  /** Quién lo recibió. */
  blanco: 1 | 2;
  zona: Zona;
  /** 0 (un bloqueo) a 1 (K.O.). */
  fuerza: number;
  bloqueado: boolean;
}

export const ZONAS: Readonly<Record<AttackSlot, Zona>> = {
  punch_light: 'alta',
  punch_heavy: 'alta',
  kick_light: 'media',
  kick_heavy: 'alta',
  crouch_punch: 'gancho',
  crouch_kick: 'baja',
  grab: 'media',
  special: 'media',
};

/** Altura del contacto (m desde los pies). */
export const ALTURA_ZONA: Readonly<Record<Zona, number>> = {
  alta: 1.55,
  gancho: 1.5,
  media: 1.08,
  baja: 0.3,
};

const PESADOS: readonly (AttackSlot | undefined)[] = ['punch_heavy', 'kick_heavy', 'special'];

export const PAUSA_KO = 18;
export const PAUSA_MAX = 12;

/** Lee los eventos del tick: el impacto más fuerte y los ticks de pausa (0 = sin golpes). */
export function leerImpacto(eventos: readonly EngineEvent[]): {
  impacto: Impacto | null;
  pausa: number;
} {
  let impacto: Impacto | null = null;
  let pausa = 0;
  for (const ev of eventos) {
    const golpe = ev.type === 'hit' || ev.type === 'prop_hit' || ev.type === 'throw';
    if ((!golpe && ev.type !== 'block') || !ev.target || ev.quality === 'whiff') continue;
    const bloqueado = ev.type === 'block' || ev.quality === 'blocked';
    const pesado = PESADOS.includes(ev.slot) || ev.type === 'prop_hit' || ev.type === 'throw';
    const extra = ev.quality === 'counter' ? 2 : 0;
    const ticks = bloqueado ? (pesado ? 4 : 2) : (pesado ? 8 : 4) + extra;
    if (ticks < pausa) continue;
    pausa = Math.min(PAUSA_MAX, ticks);
    impacto = {
      blanco: ev.target,
      zona: ev.slot ? ZONAS[ev.slot] : 'media',
      fuerza: pausa / PAUSA_KO,
      bloqueado,
    };
  }
  // El `ko` lo emite el que cayó: `player` es la víctima.
  if (impacto && eventos.some((e) => e.type === 'ko')) {
    return { impacto: { ...impacto, fuerza: 1, bloqueado: false }, pausa: PAUSA_KO };
  }
  return { impacto, pausa };
}

export const DISTANCIA_KO = 1;
const SEGUNDOS_KO = 0.75;

/**
 * Vuelo del que quedó K.O.: el motor lo deja clavado donde le pegaron, así que el arco lo pone
 * la escena. `seg` son los segundos desde el K.O.; nunca lo saca del escenario.
 */
export function vueloKO(m: MatchState, jugador: 1 | 2, seg: number): { dx: number; dy: number } {
  const yo = jugador === 1 ? m.p1 : m.p2;
  const otro = jugador === 1 ? m.p2 : m.p1;
  if (yo.state !== 'ko' && yo.health > 0) return { dx: 0, dy: 0 };
  const p = Math.min(1, Math.max(0, seg / SEGUNDOS_KO));
  const lado = yo.x === otro.x ? -yo.facing : Math.sign(yo.x - otro.x);
  // En la 3D lo frena la escena, que sabe con qué choca.
  const limite = m.depth ? Infinity : m.stageHalfWidth - 0.4;
  const fin = Math.max(-limite, Math.min(limite, yo.x + lado * DISTANCIA_KO));
  return { dx: (fin - yo.x) * (1 - (1 - p) ** 2), dy: 0.42 * 4 * p * (1 - p) };
}
