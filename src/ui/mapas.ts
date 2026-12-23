/** La lista del selector de mapa, pura: los escenarios que hay y los que faltan, con candado. */
import type { FichaEscenario } from '../stages/fichaEscenario';
import { ESTADO_INICIAL } from './flujo';

/** Un escenario, o `null` si todavía está bloqueado. */
export type FilaMapa = FichaEscenario | null;

/** Filas que se muestran como mínimo, y candados que quedan siempre al final. */
const FILAS = 5;
const CANDADOS = 2;

/** El de siempre primero y los demás como vengan. */
export function ordenarMapas(escenarios: readonly FichaEscenario[]): FichaEscenario[] {
  const primero = (e: FichaEscenario) => (e.id === ESTADO_INICIAL.escenario ? 0 : 1);
  return [...escenarios].sort((a, b) => primero(a) - primero(b));
}

export function armarMapas(escenarios: readonly FichaEscenario[]): FilaMapa[] {
  const candados = Math.max(CANDADOS, FILAS - escenarios.length);
  return [...ordenarMapas(escenarios), ...Array.from({ length: candados }, () => null)];
}

/** Fila siguiente (o anterior), dando la vuelta. */
export const moverMapa = (total: number, i: number, paso: 1 | -1): number =>
  (i + paso + total) % total;
