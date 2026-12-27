/** Sacar vida, repartir la barra y dejar a alguien en el piso: lo que comparten los golpes y los agarres. */
import { interruptAttack } from '../../engine/fighter';
import type { Fighter } from '../../engine/fighter';
import { addMeter, meterGainDealt, meterGainReceived } from '../../engine/meter';
import { defenseScale } from '../../engine/combat';
import { strengthScale } from '../../engine/fighter';
import type { FighterDefinition } from '../../engine/types';
import type { Peleador, Pelea, Suceso } from './tipos';

export const avisar = (s: Pelea, suceso: Suceso): void => void s.sucesos.push(suceso);

/** La ficha con la que pelea ahora. */
export const fichaDe = (p: Peleador): FighterDefinition => (p.furia > 0 ? p.furioso : p.def);

/** Anota un daño ya cobrado: de quién fue, cuánto suma y cuánto carga la barra de cada uno. */
export function anotarDanio(s: Pelea, de: number, a: number, danio: number): void {
  const victima = s.peleadores[a]!;
  if (danio <= 0) return;
  victima.f.meter = addMeter(victima.f.meter, meterGainReceived(danio, victima.f.maxHealth));
  if (de === a) return;
  const autor = s.peleadores[de]!;
  victima.ultimo = { quien: de, ticks: 0 };
  autor.hecho += danio;
  // Con la furia puesta la barra no carga: si no, no se le terminaría nunca.
  if (autor.furia === 0)
    autor.f.meter = addMeter(autor.f.meter, meterGainDealt(danio, victima.f.maxHealth));
}

/** Tirado en el piso, soltando lo que estuviera haciendo. */
export function voltear(f: Fighter, vy: number): void {
  interruptAttack(f);
  f.state = 'knockdown';
  f.stateTicks = 0;
  f.hitstun = 0;
  f.blockstun = 0;
  f.vy = vy;
  f.getupChoice = null;
  f.slipped = false;
}

export function matar(f: Fighter): void {
  f.health = 0;
  f.state = 'ko';
  f.stateTicks = 0;
  f.hitstun = 0;
  f.blockstun = 0;
}

/** Le saca vida con la fuerza del que pega y la defensa del que recibe. Devuelve cuánto fue. */
export function lastimar(s: Pelea, de: number, a: number, crudo: number): number {
  const victima = s.peleadores[a]!;
  const fuerza = de === a ? 1 : strengthScale(fichaDe(s.peleadores[de]!));
  const danio = Math.min(
    victima.f.health,
    Math.max(1, Math.round(crudo * fuerza * defenseScale(fichaDe(victima)))),
  );
  victima.f.health -= danio;
  anotarDanio(s, de, a, danio);
  if (victima.f.health <= 0) matar(victima.f);
  return danio;
}
