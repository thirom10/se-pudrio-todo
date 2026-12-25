/**
 * Decorado de cada escenario: al lado de su `ficha.ts`, un `Fondo.tsx` (lo que se ve en la pelea) y
 * un `Frente.tsx` (lo que queda a espaldas de la cámara y sólo se ve en los X-ray y los finales). Los
 * dos exportan el componente por defecto y aparecen solos, igual que las fichas.
 */
import type { ComponentType } from 'react';
import type { FichaEscenario } from './fichaEscenario';

export interface PropsFondo {
  ficha: FichaEscenario;
  /** En el menú los dos asientos del medio están en su lugar; en las entradas y la pelea ya volaron. */
  escritoriosEnPie: boolean;
  /** Pantallas con "BUILD FAILED" (después de que se cae producción). */
  produccionCaida: boolean;
}

export interface PropsFrente {
  /** Cuánto está abierta la puerta, de 0 a 1, en los que tienen (`puerta: true` en la ficha). */
  puerta?: () => number;
}

type Modulos<P> = Record<string, ComponentType<P>>;

const fondos = import.meta.glob('./*/Fondo.tsx', {
  eager: true,
  import: 'default',
}) as Modulos<PropsFondo>;
const frentes = import.meta.glob('./*/Frente.tsx', {
  eager: true,
  import: 'default',
}) as Modulos<PropsFrente>;

function buscar<P>(modulos: Modulos<P>, id: string, archivo: string): ComponentType<P> {
  const componente = modulos[`./${id}/${archivo}`];
  if (!componente) throw new Error(`Al escenario «${id}» le falta ${archivo}`);
  return componente;
}

export const fondoDe = (id: string) => buscar(fondos, id, 'Fondo.tsx');
export const frenteDe = (id: string) => buscar(frentes, id, 'Frente.tsx');
