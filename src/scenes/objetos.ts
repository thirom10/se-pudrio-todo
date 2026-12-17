/**
 * Objetos tirables del escenario (`MatchState.props`): forma de bloques según el nombre y
 * dónde dibujarlos. Puro: sin Three.
 */
import type { MatchState, PropSnapshot } from '../engine/types';

export interface Forma {
  tipo: 'monitor' | 'silla' | 'taza' | 'caja';
  w: number;
  h: number;
  d: number;
  color: string;
}

const FORMAS: readonly Forma[] = [
  { tipo: 'monitor', w: 0.55, h: 0.38, d: 0.1, color: '#1c1f26' },
  { tipo: 'silla', w: 0.45, h: 0.55, d: 0.45, color: '#2b2f3a' },
  { tipo: 'taza', w: 0.1, h: 0.12, d: 0.1, color: '#f2efe8' },
];
const CAJA: Forma = { tipo: 'caja', w: 0.3, h: 0.3, d: 0.3, color: '#8a6a44' };
const ALIAS: Readonly<Record<string, Forma['tipo']>> = { chair: 'silla', mug: 'taza' };

export function formaDe(id: string): Forma {
  const n = id.toLowerCase();
  for (const f of FORMAS) if (n.includes(f.tipo)) return f;
  for (const [alias, tipo] of Object.entries(ALIAS))
    if (n.includes(alias)) return FORMAS.find((f) => f.tipo === tipo) ?? CAJA;
  return CAJA;
}

export interface Ubicacion {
  visible: boolean;
  x: number;
  /** Centro del objeto. */
  y: number;
  /** Giro en radianes (vuela dando vueltas). */
  giro: number;
}

/** `t` en segundos, para el giro en vuelo. */
export function ubicarObjeto(p: PropSnapshot, m: MatchState, t = 0): Ubicacion {
  const f = formaDe(p.id);
  if (p.state === 'gone') return { visible: false, x: p.x, y: p.y, giro: 0 };
  if (p.state === 'held' && p.holder) {
    const h = p.holder === 1 ? m.p1 : m.p2;
    return { visible: true, x: h.x + h.facing * 0.15, y: h.y + 1.95 + f.h / 2, giro: 0 };
  }
  if (p.state === 'flying') {
    const sentido = p.vx < 0 ? 1 : -1;
    return { visible: true, x: p.x, y: p.y + f.h / 2, giro: sentido * t * 12 };
  }
  return { visible: true, x: p.x, y: p.y + f.h / 2, giro: 0 };
}
