/** Qué hay que saber de una partida para jugarla en vivo entre varias compus (`online/enVivo`). */
import * as enVivo from '../../online/enVivo/corrida';
import type { JuegoEnVivo } from '../../online/enVivo/linea';
import { CPU, SUELTO, limpiar } from '../bits';
import { aTexto, copiarPartida, deTexto, huellaDe } from '../motor/copiar';
import { avanzarPartida } from '../motor/partida';
import type { Partida, Suceso } from '../motor/tipos';

/** Qué suceso es, sin los números que cambian un pelito al rehacer. */
function claveDe(s: Suceso): string {
  switch (s.tipo) {
    case 'tiro':
      return ['tiro', s.de, s.que, s.vez].join();
    case 'rebote':
    case 'aparece':
      return [s.tipo, Math.round(s.x / 2), Math.round(s.z / 2)].join();
    case 'baja':
      return ['baja', s.a].join();
    case 'arranca':
      return ['arranca', s.ronda].join();
    default:
      return [s.tipo, s.de].join();
  }
}

export const TANQUES: JuegoEnVivo<Partida, Suceso> = {
  suelto: SUELTO,
  cpu: CPU,
  limpiar,
  // Un tanque que se ve tarde es una bala que pega donde ya no hay nadie: vale la pena mandar de más.
  anticipa: true,
  avanzar: (s, personas, cuadro) => {
    const bits = s.tanques.map(() => CPU);
    personas.forEach((cual, p) => (bits[cual] = cuadro[p]!));
    avanzarPartida(s, bits);
  },
  tick: (s) => s.tick,
  sucesos: (s) => s.sucesos,
  claveDe,
  cuerpos: (s) => s.tanques.map(({ x, z, rumbo }) => ({ x, y: 0, z, rumbo })),
  copiar: copiarPartida,
  aTexto,
  deTexto,
  huella: huellaDe,
};

export type Corrida = enVivo.Corrida<Partida, Suceso>;
export type Jefe = enVivo.Jefe<Partida, Suceso>;
export type Invitado = enVivo.Invitado<Partida, Suceso>;
