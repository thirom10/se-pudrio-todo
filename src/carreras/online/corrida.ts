/**
 * Las carreras online: qué hay que saber de una carrera para jugarla en vivo entre varios. Cómo se juega así
 * está en `online/enVivo`, que comparten con el todos contra todos.
 */
import * as enVivo from '../../online/enVivo/corrida';
import type { JuegoEnVivo } from '../../online/enVivo/linea';
import { avanzarCarrera } from '../motor/carrera';
import type { Volantes } from '../motor/carrera';
import { aTexto, copiarCarrera, deTexto, huellaDe } from '../motor/copiar';
import type { Carrera, Suceso } from '../motor/tipos';
import { CPU, SUELTO, deBits, limpiar } from './volantes';

export const CARRERA: JuegoEnVivo<Carrera, Suceso> = {
  suelto: SUELTO,
  cpu: CPU,
  limpiar,
  avanzar: (c, personas, cuadro) => {
    const volantes: Record<number, Volantes[number]> = {};
    personas.forEach((kart, p) => (volantes[kart] = deBits(cuadro[p]!)));
    avanzarCarrera(c, volantes);
  },
  tick: (c) => c.tick,
  sucesos: (c) => c.sucesos,
  /** Sin los números que cambian un pelito al rehacer, como la fuerza de un choque. */
  claveDe: (s) => {
    const { tipo, kart, luz, de, poder, con, vuelta } = s as Partial<Record<string, unknown>>;
    return [tipo, kart, luz, de, poder, con, vuelta].join();
  },
  cuerpos: (c) => c.karts,
  copiar: copiarCarrera,
  aTexto,
  deTexto,
  huella: huellaDe,
};

export type Corrida = enVivo.Corrida<Carrera, Suceso>;
export type Jefe = enVivo.Jefe<Carrera, Suceso>;
export type Invitado = enVivo.Invitado<Carrera, Suceso>;
export type DatosDeCorrida = enVivo.DatosDeCorrida<Carrera>;
export type { Huella } from '../../online/enVivo/corrida';

export const crearJefe = (
  datos: DatosDeCorrida,
  enviar: (persona: number, datos: Uint8Array<ArrayBuffer>) => void,
): Jefe => enVivo.crearJefe(CARRERA, datos, enviar);

export const crearInvitado = (
  datos: DatosDeCorrida & { yo: number },
  enviar: (datos: Uint8Array<ArrayBuffer>) => void,
): Invitado => enVivo.crearInvitado(CARRERA, datos, enviar);
