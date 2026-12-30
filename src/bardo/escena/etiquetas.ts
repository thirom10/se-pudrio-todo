import { MAX_LOCALES } from '../../local/controles';

/**
 * Los nombres que flotan arriba de cada uno, por parte de la pantalla: son texto común, y la escena los va corriendo de
 * lugar.
 */
export const etiquetas: (HTMLElement | null)[][] = Array.from({ length: MAX_LOCALES }, () => []);
