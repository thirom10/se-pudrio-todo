/**
 * Objetos tirables del escenario (`MatchState.props`): forma de bloques según el nombre y
 * dónde dibujarlos. Puro: sin Three.
 */
import type { EngineEvent, HazardSnapshot, MatchState, PropSnapshot } from '../engine/types';

export interface Forma {
  tipo:
    | 'monitor'
    | 'silla'
    | 'taza'
    | 'botella'
    | 'mochila'
    | 'pelota'
    | 'termo'
    | 'llave'
    | 'casco'
    | 'caja';
  w: number;
  h: number;
  d: number;
  color: string;
  /** En el piso queda acostado, no parado. */
  plano?: boolean;
}

const FORMAS: readonly Forma[] = [
  { tipo: 'monitor', w: 0.55, h: 0.38, d: 0.1, color: '#1c1f26' },
  { tipo: 'silla', w: 0.45, h: 0.55, d: 0.45, color: '#2b2f3a' },
  { tipo: 'taza', w: 0.1, h: 0.12, d: 0.1, color: '#f2efe8' },
  // Botella de cerveza de Thiago (S5): vidrio verde.
  { tipo: 'botella', w: 0.075, h: 0.28, d: 0.075, color: '#2f6b2a' },
  // Los de la escuela.
  { tipo: 'mochila', w: 0.36, h: 0.44, d: 0.24, color: '#2c4f8a' },
  { tipo: 'pelota', w: 0.24, h: 0.24, d: 0.24, color: '#efece2' },
  { tipo: 'termo', w: 0.11, h: 0.34, d: 0.11, color: '#1f6b46' },
  // Los de Mariano.
  { tipo: 'llave', w: 0.11, h: 0.44, d: 0.03, color: '#b4bac1', plano: true },
  { tipo: 'casco', w: 0.29, h: 0.27, d: 0.33, color: '#e4e1d8' },
];
const CAJA: Forma = { tipo: 'caja', w: 0.3, h: 0.3, d: 0.3, color: '#8a6a44' };
const ALIAS: Readonly<Record<string, Forma['tipo']>> = { chair: 'silla', mug: 'taza' };

/** Forma de un objeto del motor: su `kind` si lo trae, si no el nombre (`id`). */
export function formaDeObjeto(p: Pick<PropSnapshot, 'id' | 'kind'>): Forma {
  return formaDe(p.kind ?? p.id);
}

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
  /** Solo en la pelea 3D, con el giro en Y para que mire como vuela. */
  z?: number;
  rumbo?: number;
  /** Giro en radianes (vuela dando vueltas). */
  giro: number;
  /** Tirado en el piso, de plano. */
  acostado?: boolean;
}

/** `t` en segundos, para el giro en vuelo. */
export function ubicarObjeto(p: PropSnapshot, m: MatchState, t = 0): Ubicacion {
  const f = formaDeObjeto(p);
  if (p.state === 'gone') return { visible: false, x: p.x, y: p.y, giro: 0 };
  if (p.state === 'held' && p.holder) {
    const h = p.holder === 1 ? m.p1 : m.p2;
    const y = h.y + 1.95 + f.h / 2;
    if (h.depth) {
      const { z, look } = h.depth;
      const rumbo = Math.atan2(-look.z, look.x);
      return { visible: true, x: h.x + look.x * 0.15, y, z: z + look.z * 0.15, giro: 0, rumbo };
    }
    return { visible: true, x: h.x + h.facing * 0.15, y, giro: 0 };
  }
  // En la 3D, `z` va con lo demás; en la clásica está todo sobre la misma línea.
  const enPiso = p.z === undefined ? {} : { z: p.z };
  if (p.state === 'flying') {
    if (p.z !== undefined)
      return {
        visible: true,
        x: p.x,
        y: p.y + f.h / 2,
        z: p.z,
        giro: -t * 12,
        rumbo: Math.atan2(-(p.vz ?? 0), p.vx),
      };
    const sentido = p.vx < 0 ? 1 : -1;
    return { visible: true, x: p.x, y: p.y + f.h / 2, giro: sentido * t * 12 };
  }
  if (f.plano)
    return { visible: true, x: p.x, y: p.y + f.d / 2, giro: 0.7, acostado: true, ...enPiso };
  return { visible: true, x: p.x, y: p.y + f.h / 2, giro: 0, ...enPiso };
}

/** Opacidad de la mancha de cerveza (S6): se desvanece en sus últimos `FUNDIDO_MANCHA` ticks. */
export const OPACIDAD_MANCHA = 0.6;
export const FUNDIDO_MANCHA = 30;
export function opacidadMancha(h: Pick<HazardSnapshot, 'ticksLeft'>): number {
  return OPACIDAD_MANCHA * Math.max(0, Math.min(1, h.ticksLeft / FUNDIDO_MANCHA));
}

/** Efecto de vidrio roto: dónde y de qué tipo (con cerveza que salpica o solo vidrio). */
export interface EfectoVidrio {
  x: number;
  y: number;
  z?: number;
  salpica: boolean;
}

/**
 * Efecto de un evento de la botella: al dejar la mancha (`hazard_spawn`), vidrio y salpicadura
 * en el piso; al pegarle a alguien (`prop_hit` de una botella), vidrio a la altura del pecho.
 */
export function efectoDeBotella(ev: EngineEvent, m: MatchState): EfectoVidrio | null {
  if (ev.type === 'hazard_spawn') {
    const h = m.hazards?.find((z) => z.id === ev.prop);
    const p = m.props?.find((o) => o.id === ev.prop);
    const x = h?.x ?? p?.x;
    const z = h?.z ?? p?.z;
    return x === undefined
      ? null
      : { x, y: 0.05, salpica: true, ...(z === undefined ? {} : { z }) };
  }
  if (ev.type === 'prop_hit') {
    const p = m.props?.find((o) => o.id === ev.prop);
    if (!p || formaDeObjeto(p).tipo !== 'botella') return null;
    const blanco = ev.target === 1 ? m.p1 : ev.target === 2 ? m.p2 : null;
    if (!blanco)
      return { x: p.x, y: p.y, salpica: false, ...(p.z === undefined ? {} : { z: p.z }) };
    const donde = { x: blanco.x, y: blanco.y + 1.3, salpica: false };
    return blanco.depth ? { ...donde, z: blanco.depth.z } : donde;
  }
  return null;
}
