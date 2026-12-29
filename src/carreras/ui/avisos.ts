/** Los carteles que salen en la carrera según lo que pasa. Puro: del suceso al texto. */
import { obtenerPersonaje } from '../../characters/registro';
import { formatoTiempo, vueltaDe } from '../motor/carrera';
import { adentro, compite } from '../motor/kart';
import { TICKS_LARGADA } from '../motor/constantes';
import type { Carrera, Kart, Suceso } from '../motor/tipos';

const nombre = (c: Carrera, n: number): string =>
  obtenerPersonaje(c.karts[n]?.id ?? '')?.nombre ?? '';

const CON = { bug: 'un bug', barril: 'un barril', charco: 'la birra' } as const;

/** Qué se le dice al jugador, si es para él. */
export function avisoDe(s: Suceso, c: Carrera, yo: Kart): string | null {
  switch (s.tipo) {
    case 'golpe':
      if (s.kart === yo.n)
        return s.autor === null || s.autor === yo.n
          ? 'Te la pusiste solo'
          : s.con === 'charco'
            ? `Patinaste con la birra de ${nombre(c, s.autor)}`
            : `${nombre(c, s.autor)} te dio con ${CON[s.con]}`;
      if (s.autor === yo.n) {
        const frases = obtenerPersonaje(yo.id)?.frases.golpe ?? [];
        const frase = frases[c.tick % Math.max(1, frases.length)];
        return `¡Le diste a ${nombre(c, s.kart)}!${frase ? ` «${frase}»` : ''}`;
      }
      return null;
    case 'escudo':
      return s.kart === yo.n ? 'El firewall lo frenó' : null;
    case 'usa':
      return s.poder === 'lag' && s.kart !== yo.n ? `${nombre(c, s.kart)} les tiró lag` : null;
    case 'ahogado':
      return s.kart !== yo.n
        ? null
        : c.tick <= TICKS_LARGADA + 1
          ? 'Se ahogó: aceleraste de más'
          : 'Se ahogó el turbo';
    case 'turbo':
      if (s.kart !== yo.n) return null;
      if (s.de === 'largada') return '¡Largada perfecta!';
      if (s.de === 'rebufo') return '¡Rebufo!';
      if (s.de === 'truco') return '¡Trucazo!';
      if (s.de === 'derrape' && s.cadena === 3) return '¡Triple turbo!';
      return null;
    case 'frenado':
      return s.autor === yo.n && s.de !== yo.n
        ? `¡Le frenaste el tiro a ${nombre(c, s.de)}!`
        : s.de === yo.n && s.autor !== yo.n
          ? `${nombre(c, s.autor)} te lo frenó`
          : null;
    case 'eliminado':
      return s.kart === yo.n
        ? null
        : `${nombre(c, s.kart)} quedó afuera${s.quedan > 1 ? `: quedan ${s.quedan}` : ''}`;
    case 'vuelta':
      if (c.modo === 'contrarreloj' && s.kart === yo.n)
        return `Vuelta en ${formatoTiempo(s.ticks)}`;
      return s.kart === yo.n && s.vuelta === c.vueltas - 1 ? '¡Última vuelta!' : null;
    default:
      return null;
  }
}

/** El cartel grande del medio: la cuenta, el verde, contramano o la llegada. */
export function cartelDe(c: Carrera, yo: Kart): string | null {
  const falta = TICKS_LARGADA - c.tick;
  if (falta > 180) return null;
  if (falta > 0) return String(Math.ceil(falta / 60));
  if (falta > -50) return '¡Largaron!';
  if (yo.llegada !== null) return yo.puesto === 1 ? '¡Ganaste!' : `Llegaste ${puestoDe(yo.puesto)}`;
  if (yo.fuera !== null) return 'Quedaste afuera';
  if (yo.contramano > 50) return '¡Contramano!';
  return null;
}

export const puestoDe = (n: number): string => `${n}º`;

/** Los puestos, del primero al último, como texto: cambia solo cuando alguien pasa a otro o queda afuera. */
export const tablaDe = (c: Carrera): string =>
  c.orden.map((n) => c.karts[n]!.id + (c.karts[n]!.fuera === null ? '' : AFUERA)).join(' ');
export const AFUERA = '!';

/** En una eliminación, el que se va si nadie lo pasa. */
export const peligra = (c: Carrera, yo: Kart): boolean =>
  c.modo === 'eliminacion' &&
  c.fase === 'carrera' &&
  compite(yo) &&
  yo.puesto > 1 &&
  !c.karts.some((k) => adentro(k) && k.puesto > yo.puesto);

export const vueltaTexto = (c: Carrera, yo: Kart): string => `${vueltaDe(c, yo)}/${c.vueltas}`;
