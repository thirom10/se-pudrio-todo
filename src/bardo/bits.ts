/**
 * Los botones de un tick, los 13 de siempre (`online/entradas.ts`). Dos cambian de nombre: `sideIn` es
 * saltar y `sideOut`, correr, porque acá las cuatro direcciones son para caminar.
 */
import { TODOS } from '../online/entradas';

export const SUELTO = 0;
/** No hay noticias de esa persona: la maneja la CPU. */
export const CPU = 0x8000;

/** Lo que llega de afuera se recorta a algo que exista. */
export const limpiar = (bits: number): number => (bits === CPU ? CPU : bits & TODOS);
