/** Dónde está el servidor de salas y qué versión del juego es esta. */

/**
 * Dirección del servidor de salas (`servidor/`), con https y sin barra al final. Vacía, la pantalla
 * Online avisa que todavía no está prendido.
 */
const EN_EL_VPS = 'https://sepudriotodo.duckdns.org';

export const SERVIDOR: string =
  import.meta.env.VITE_SERVIDOR_ONLINE ??
  (import.meta.env.DEV ? 'http://localhost:8787' : EN_EL_VPS);

declare const __VERSION__: string;
/** Commit con que se publicó: los dos tienen que tener el mismo, o el balance puede no coincidir. */
export const VERSION = __VERSION__;
