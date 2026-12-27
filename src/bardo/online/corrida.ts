/** Qué hay que saber de una pelea para jugarla en vivo entre varias compus (`online/enVivo`). */
import * as enVivo from '../../online/enVivo/corrida';
import type { JuegoEnVivo } from '../../online/enVivo/linea';
import { CPU, SUELTO, limpiar } from '../bits';
import { aTexto, copiarPelea, deTexto, huellaDe } from '../motor/copiar';
import { avanzarPelea } from '../motor/pelea';
import { mirada } from '../motor/sentidos';
import type { Pelea, Suceso } from '../motor/tipos';

export const PELEA: JuegoEnVivo<Pelea, Suceso> = {
  suelto: SUELTO,
  cpu: CPU,
  limpiar,
  // Acá un botón que llega tarde es un golpe que se ve tarde: vale la pena mandar de más.
  anticipa: true,
  avanzar: (s, personas, cuadro) => {
    const bits = s.peleadores.map(() => CPU);
    personas.forEach((cual, p) => (bits[cual] = cuadro[p]!));
    avanzarPelea(s, bits);
  },
  tick: (s) => s.tick,
  sucesos: (s) => s.sucesos,
  claveDe: ({ tipo, de, a, slot, que }) => [tipo, de, a, slot, que].join(),
  cuerpos: (s) =>
    s.peleadores.map(({ f }) => {
      const m = mirada(f);
      return { x: f.x, y: f.y, z: f.z, rumbo: Math.atan2(m.x, m.z) };
    }),
  copiar: copiarPelea,
  aTexto,
  deTexto,
  huella: huellaDe,
};

export type Corrida = enVivo.Corrida<Pelea, Suceso>;
export type Jefe = enVivo.Jefe<Pelea, Suceso>;
export type Invitado = enVivo.Invitado<Pelea, Suceso>;
export type DatosDeCorrida = enVivo.DatosDeCorrida<Pelea>;
