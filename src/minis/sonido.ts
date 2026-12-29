/** A qué suena cada cosa. Son los sonidos de siempre (`src/audio/blips.ts`). */
import { sonarEfecto } from '../audio/blips';
import type { Suceso } from './motor/tipos';

const SUENA: Readonly<Record<Suceso['que'], string>> = {
  salta: 'resorte',
  embiste: 'silbido',
  choque: 'caida',
  golpe: 'gancho',
  cae: 'aplastada',
  explota: 'estruendo',
  pasa: 'campanita',
  aviso: 'chasquido',
  atrapado: 'menu_negado',
  llega: 'chapita',
  gol: 'gong',
  patea: 'pinita_rapida',
  palo: 'madera',
  rompe: 'crunch',
  senal: 'campanada',
  acierto: 'menu_elegir',
  turno: 'campanita',
  tira: 'silbido',
  bollo: 'chasquido',
  agarra: 'chapita',
  sopla: 'viento',
  vuelca: 'aplastada',
  agita: 'chasquido',
};
/** Más juntos que esto, no se distinguen y aturden. */
const JUNTOS = 3;

export function sonarSucesos(sucesos: readonly Suceso[]): void {
  const cuales = new Set(sucesos.map((s) => SUENA[s.que]));
  for (const id of [...cuales].slice(0, JUNTOS)) sonarEfecto(id);
}
