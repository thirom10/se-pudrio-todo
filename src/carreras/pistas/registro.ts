/** Las pistas: cada carpeta con su `ficha.ts` aparece sola, como los personajes y los escenarios. */
import { crearPista } from '../motor/pista';
import type { Pista } from '../motor/tipos';
import type { FichaPista } from './fichaPista';

const modulos = import.meta.glob('./*/ficha.ts', { eager: true, import: 'default' }) as Record<
  string,
  FichaPista
>;

export const pistas: readonly FichaPista[] = Object.entries(modulos)
  .map(([clave, ficha]) => {
    const carpeta = clave.split('/')[1];
    if (ficha?.id !== carpeta)
      throw new Error(`pistas/${carpeta}/ficha.ts tiene que exportar por defecto una con ese id`);
    return ficha;
  })
  .sort((a, b) => a.orden - b.orden);

export const obtenerPista = (id: string): FichaPista | undefined => pistas.find((p) => p.id === id);

const trazados = new Map<string, Pista>();
/** El trazado ya calculado; se hace una sola vez. */
export function trazadoDe(ficha: FichaPista): Pista {
  let p = trazados.get(ficha.id);
  if (!p) trazados.set(ficha.id, (p = crearPista(ficha.datos)));
  return p;
}
