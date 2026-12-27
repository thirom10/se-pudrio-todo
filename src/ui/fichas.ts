/** Las fichas de los que pelean por equipos, con la ropa ya cambiada para los que se repiten. */
import type { Ficha } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { vestir } from './flujo';
import type { EstadoFlujo } from './flujo';
import { useGameStore } from './store';

export type EquiposDeFichas = readonly [readonly Ficha[], readonly Ficha[]];

let ultimos: { clave: string; fichas: EquiposDeFichas } | null = null;

/** `null` si no es por equipos. Con los mismos personajes devuelve siempre lo mismo. */
export function fichasDeEquipos(equipos: EstadoFlujo['equipos']): EquiposDeFichas | null {
  if (!equipos) return null;
  const clave = equipos.map((l) => l.join()).join('|');
  if (ultimos?.clave !== clave) {
    const de = (ids: readonly string[]) => ids.flatMap((id) => obtenerPersonaje(id) ?? []);
    ultimos = { clave, fichas: vestir([de(equipos[0]), de(equipos[1])]) };
  }
  return ultimos.fichas;
}

/** Qué lugar de cada equipo está peleando ahora. */
export function useAdentro(): readonly [number, number] {
  const a = useGameStore((s) => s.partida?.match.teams?.[0].active ?? 0);
  const b = useGameStore((s) => s.partida?.match.teams?.[1].active ?? 0);
  return [a, b];
}
