/**
 * Decorado de cada escenario: al lado de su `ficha.ts`, un `Fondo.tsx` (lo que se ve en la pelea) y
 * un `Frente.tsx` (lo que queda a espaldas de la cámara y sólo se ve en los X-ray). Los dos exportan
 * el componente por defecto y aparecen solos, igual que las fichas.
 */
import type { ComponentType } from 'react';
import type { FichaEscenario } from './fichaEscenario';

export interface PropsFondo {
  ficha: FichaEscenario;
  /** En la intro los dos asientos del medio están en su lugar; en la pelea ya volaron. */
  escritoriosEnPie: boolean;
  /** Pantallas con "BUILD FAILED" (después de que se cae producción). */
  produccionCaida: boolean;
}

type Modulos<P> = Record<string, ComponentType<P>>;

const fondos = import.meta.glob('./*/Fondo.tsx', {
  eager: true,
  import: 'default',
}) as Modulos<PropsFondo>;
const frentes = import.meta.glob('./*/Frente.tsx', {
  eager: true,
  import: 'default',
}) as Modulos<object>;

function buscar<P>(modulos: Modulos<P>, id: string, archivo: string): ComponentType<P> {
  const componente = modulos[`./${id}/${archivo}`];
  if (!componente) throw new Error(`Al escenario «${id}» le falta ${archivo}`);
  return componente;
}

export const fondoDe = (id: string) => buscar(fondos, id, 'Fondo.tsx');
export const frenteDe = (id: string) => buscar(frentes, id, 'Frente.tsx');
