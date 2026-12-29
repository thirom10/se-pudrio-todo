/** Si esto es un celular, y si igual quiere el juego entero. */

/** Lo más ancho que es un celular, acostado o parado (px de CSS). Una tablet ya es una pantalla. */
const ANCHO = 600;

/** Se maneja con el dedo y tiene pantalla de celular. */
export const esTelefono = (): boolean =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(pointer: coarse)').matches &&
  Math.min(window.screen.width, window.screen.height) <= ANCHO;

/** `?completo`: abre todo igual, por ejemplo con un joystick enchufado al celular. */
export const quiereCompleto = (busqueda: string): boolean =>
  new URLSearchParams(busqueda).has('completo');

export function linkCompleto(pagina: string): string {
  const url = new URL(pagina);
  url.searchParams.delete('mando');
  url.searchParams.set('completo', '1');
  return url.href;
}
