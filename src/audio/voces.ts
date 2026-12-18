/**
 * Voces grabadas de los personajes (`src/characters/<id>/voces/<nombre>.mp3|ogg|wav`).
 * Todavía no hay ninguna: `reproducirVoz` devuelve `false` y la escena sólo muestra el subtítulo.
 */
const VOCES = import.meta.glob('../characters/*/voces/*.{mp3,ogg,wav}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Busca la voz `nombre` del personaje `id`; `undefined` si no está grabada. */
export function urlDeVoz(id: string, nombre: string): string | undefined {
  for (const ext of ['mp3', 'ogg', 'wav']) {
    const url = VOCES[`../characters/${id}/voces/${nombre}.${ext}`];
    if (url) return url;
  }
  return undefined;
}

/** Reproduce la voz si existe; devuelve si sonó algo. */
export function reproducirVoz(id: string, nombre: string): boolean {
  const url = urlDeVoz(id, nombre);
  if (!url || typeof Audio === 'undefined') return false;
  void new Audio(url).play().catch(() => undefined);
  return true;
}
