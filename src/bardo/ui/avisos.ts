/** Lo que se lee mientras se pelea: el cartel del medio, la crónica y las ayudas. Puro: del estado al texto. */
import { RADIO_DE_PELIGRO, TICKS, TICKS_CUENTA } from '../motor/constantes';
import { enRojo } from '../motor/golpes';
import { DE_ARRIBA } from '../motor/peligros';
import { cuantosViven, distancia, vive } from '../motor/sentidos';
import type { Pelea, Suceso } from '../motor/tipos';

export const puestoDe = (n: number): string => `${n}º`;

/** Lo que pasa a mitad de la pelea en cada lugar. */
const CAMBIOS: Readonly<Record<string, string>> = {
  oficina: '¡Se viene el techo abajo!',
  escuela: '¡Vuelan los bancos!',
  'plaza-monte-grande': '¡Arrancó la pirotecnia!',
};

/** Con cuántos quedan se dice de otra manera. */
export function cartelDe(
  s: Pelea,
  yo: number,
  nombres: readonly string[],
  escenario = '',
): string | null {
  if (s.fase === 'cuenta') return String(Math.ceil((TICKS_CUENTA - s.faseTicks) / TICKS) || 1);
  if (s.fase === 'pelea') {
    if (s.faseTicks < 55) return '¡Todos contra todos!';
    const cambioHace = s.cambio > 0 ? s.faseTicks - s.cambio : Infinity;
    return cambioHace < 100 ? (CAMBIOS[escenario] ?? '¡Ojo arriba!') : null;
  }
  if (s.ganador === null) return 'No quedó nadie';
  return s.ganador === yo ? '¡Quedaste en pie!' : `Ganó ${nombres[s.ganador]}`;
}

/** Minutos y segundos que quedan; sin límite, los que van. */
export function relojDe(s: Pelea): string {
  const hasta = s.fase === 'fin' ? s.limite : 0;
  const pasaron = s.fase === 'pelea' ? s.faseTicks : hasta;
  const quedan =
    s.limite > 0
      ? Math.max(0, Math.ceil((s.limite - pasaron) / TICKS))
      : Math.floor(
          Math.max(0, s.tick - TICKS_CUENTA - (s.fase === 'fin' ? s.faseTicks : 0)) / TICKS,
        );
  return `${Math.floor(quedan / 60)}:${String(quedan % 60).padStart(2, '0')}`;
}

type Frase = (de: string, a: string) => string;
const BAJO: readonly Frase[] = [
  (de, a) => `${de} deprecó a ${a}`,
  (de, a) => `${de} mandó a ${a} a /dev/null`,
  (de, a) => `${de} le hizo rollback a ${a}`,
  (de, a) => `${de} cerró el ticket de ${a}`,
  (de, a) => `${de} sacó a ${a} de producción`,
  (de, a) => `${de} mergeó a ${a} contra el piso`,
];
const SOLO: readonly ((a: string) => string)[] = [
  (a) => `${a} se bajó solo`,
  (a) => `${a}: exit code 1`,
];

/** Un renglón de la crónica, si lo que pasó es para contarlo. `contra` es lo último con lo que se dio. */
export function cronicaDe(
  s: Suceso,
  nombres: readonly string[],
  tick: number,
  contra?: string,
): string | null {
  const de = nombres[s.de] ?? '';
  const a = nombres[s.a ?? -1] ?? '';
  switch (s.tipo) {
    case 'eliminado':
      if (contra === DE_ARRIBA) return `A ${a} le cayó todo encima`;
      if (s.de === s.a) return SOLO[tick % SOLO.length]!(a);
      return contra ? `${de} bajó a ${a} contra ${contra}` : BAJO[tick % BAJO.length]!(de, a);
    case 'contra':
      return `${de} se lo devolvió a ${a}`;
    case 'regalo':
      return `La gente le alcanzó algo a ${de}`;
    case 'furia':
      return `¡A ${de} se le pudrió todo!`;
    case 'rompe':
      return `${de} rompió algo que no estaba en garantía`;
    default:
      return null;
  }
}

/** Lo que le pasa a uno y conviene saber ya. */
export function alertaDe(s: Pelea, yo: number, nombres: readonly string[]): string | null {
  const p = s.peleadores[yo];
  if (!p || s.fase !== 'pelea') return null;
  if (!vive(p)) return null;
  if (p.preso !== null) return `¡Te agarró ${nombres[p.preso]}! Apretá de todo`;
  if (p.gente > 0) return '¡Te tiene la gente! Apretá de todo';
  if (s.peligros.some((q) => distancia(q, p.f) < RADIO_DE_PELIGRO)) return '¡Correte, que cae!';
  if (p.agarre) return `Lo tenés a ${nombres[p.agarre.quien]}`;
  if (p.furia > 0) return '¡Se pudrió!';
  if (enRojo(p)) return 'En rojo: un golpe fuerte te baja';
  if (cuantosViven(s) === 2 && s.peleadores.length > 2) return 'Quedan dos';
  return null;
}

export interface Renglon {
  i: number;
  puesto: number;
  bajados: number;
  hecho: number;
}

/** La tabla del final, del que ganó al primero que cayó. Los que cayeron juntos comparten puesto. */
export const tablaDe = (s: Pelea): Renglon[] =>
  s.peleadores
    .map((p, i) => ({
      i,
      puesto: p.puesto ?? 1,
      bajados: p.bajados,
      hecho: Math.round(p.hecho),
    }))
    .sort((a, b) => a.puesto - b.puesto || b.hecho - a.hecho || a.i - b.i);
