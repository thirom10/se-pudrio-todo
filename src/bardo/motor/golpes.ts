/** Sacar vida, repartir la barra y dejar a alguien en el piso: lo que comparten los golpes y los agarres. */
import { interruptAttack } from '../../engine/fighter';
import type { Fighter } from '../../engine/fighter';
import { addMeter, meterGainDealt, meterGainReceived } from '../../engine/meter';
import { defenseScale } from '../../engine/combat';
import { strengthScale } from '../../engine/fighter';
import type { FighterDefinition } from '../../engine/types';
import { DE_AGARRADO, DE_REMATE, PARA_SIEMPRE, ROJO } from './constantes';
import type { Peleador, Pelea, Suceso } from './tipos';

export const avisar = (s: Pelea, suceso: Suceso): void => void s.sucesos.push(suceso);

/** Le queda tan poca vida que lo baja cualquier remate, y nada más que eso. */
export const enRojo = (p: Peleador): boolean =>
  p.f.state !== 'ko' && p.f.health <= p.f.maxHealth * ROJO;

const PUNIOS: ReadonlySet<string | null> = new Set(['punch_light', 'punch_heavy']);
/** Está pegando con lo que tiene en la mano. */
export const pegaArmado = ({ f }: Peleador): boolean =>
  f.heldProp !== null && PUNIOS.has(f.attackSlot) && !f.airAttack;

/** La del golpe que está tirando: con algo en la mano llega más lejos y duele más. */
export const fichaDeGolpe = (p: Peleador): FighterDefinition =>
  !pegaArmado(p) ? fichaDe(p) : p.furia > 0 ? p.armadoFurioso : p.armado;

/** La ficha con la que pelea ahora. */
export const fichaDe = (p: Peleador): FighterDefinition => (p.furia > 0 ? p.furioso : p.def);

/** Anota un daño ya cobrado: de quién fue, cuánto suma y cuánto carga la barra de cada uno. */
export function anotarDanio(s: Pelea, de: number, a: number, danio: number): void {
  const victima = s.peleadores[a]!;
  if (danio <= 0) return;
  victima.techo = Math.max(1, victima.techo - Math.ceil(danio * PARA_SIEMPRE));
  victima.entero = 0;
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

/**
 * Cobra un daño ya calculado. En rojo duele más si es un remate; si no lo es, nunca baja a nadie: lo deja
 * con un punto. Devuelve cuánto fue.
 */
export function cobrar(s: Pelea, de: number, a: number, danio: number, remata: boolean): number {
  const victima = s.peleadores[a]!;
  const { f } = victima;
  const mas = (remata && enRojo(victima) ? DE_REMATE : 1) * (victima.gente > 0 ? DE_AGARRADO : 1);
  const saca = Math.min(Math.round(danio * mas), remata ? f.health : f.health - 1);
  if (saca <= 0) return 0;
  f.health -= saca;
  anotarDanio(s, de, a, saca);
  if (f.health <= 0) matar(f);
  return saca;
}

/** Le saca vida con la fuerza del que pega y la defensa del que recibe. Devuelve cuánto fue. */
export function lastimar(s: Pelea, de: number, a: number, crudo: number, remata = false): number {
  const victima = s.peleadores[a]!;
  const fuerza = de === a ? 1 : strengthScale(fichaDe(s.peleadores[de]!));
  const danio = Math.max(1, Math.round(crudo * fuerza * defenseScale(fichaDe(victima))));
  return cobrar(s, de, a, danio, remata);
}
