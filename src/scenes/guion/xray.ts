/**
 * Piezas puras de la presentación del X-ray (issue #30): carteles, reloj del guion y efecto de
 * rayos X.
 *
 * Cámara lenta: el tick del guion ES el tick de la cinemática del motor (`tickGuionXray`), así
 * los golpes del guion caen en el mismo tick que `xray_strike`. La cámara lenta es sólo visual:
 * los guiones ya dejan el tiempo quieto después de cada golpe (la pose queda sostenida) y,
 * durante `camara_lenta`, la escena anima poses y pedazos con `tickVisual` (avanza al 40%).
 */
import type { ActorGuion, Guion, HuesoGuion } from '../../characters/ficha';
import type { Cinematic, EngineEvent } from '../../engine/types';
import type { EstadoGuion } from './evaluar';
import { ritmoDeGuion } from './evaluar';

/** Ticks que el rival queda translúcido después de cada golpe (~0,7 s, como el prototipo). */
export const RAYOS_TICKS = 42;

/** Cartel del evento: X-RAY al arrancar, ¡ACERCATE! si no se activa, ¡ESQUIVÓ! si saltó. */
export function textoXray(ev: EngineEvent): string | null {
  switch (ev.type) {
    case 'xray_start':
      return 'X-RAY';
    case 'xray_denied':
      return '¡ACERCATE!';
    case 'xray_whiff':
      return '¡ESQUIVÓ!';
    default:
      return null;
  }
}

/** Tick del guion para la cinemática del motor: el mismo, 1 a 1. */
export function tickGuionXray(cin: Cinematic): number {
  return cin.tick;
}

const visuales = new WeakMap<Guion, number[]>();

/** Tiempo "visual" acumulado hasta `tick`: avanza a `ritmoDeGuion` (0,4 en cámara lenta). */
export function tickVisual(guion: Guion, tick: number): number {
  let suma = visuales.get(guion);
  if (!suma) visuales.set(guion, (suma = [0]));
  const entero = Math.max(0, Math.floor(tick));
  for (let t = suma.length; t <= entero; t++) suma.push(suma[t - 1]! + ritmoDeGuion(guion, t - 1));
  return suma[entero]! + Math.max(0, tick - entero) * ritmoDeGuion(guion, entero);
}

/** Hueso en rojo si `actor` está en rayos X por un golpe reciente; `null` si no. */
export function rayosDe(estado: EstadoGuion, actor: ActorGuion): HuesoGuion | null {
  const g = estado.golpe;
  if (!g || g.a !== actor || g.hace < 0 || g.hace >= (g.rayos ?? RAYOS_TICKS)) return null;
  return g.hueso;
}
