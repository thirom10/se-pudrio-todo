/** Los mini juegos, en el orden en que se ofrecen. Para sumar uno: su motor acá y su escena en `escenas.ts`. */
import type { Mini } from '../motor/tipos';
import { bug } from './bug/motor';
import { cafe } from './cafe/motor';
import { carrera } from './carrera/motor';
import { color } from './color/motor';
import { dibujo } from './dibujo/motor';
import { futbol } from './futbol/motor';
import { impostor } from './impostor/motor';
import { jefe } from './jefe/motor';
import { lanzamiento } from './lanzamiento/motor';
import { lata } from './lata/motor';
import { piso } from './piso/motor';
import { reflejos } from './reflejos/motor';
import { sumo } from './sumo/motor';
import { trampas } from './trampas/motor';

export const MINIS = [
  sumo,
  bug,
  jefe,
  piso,
  futbol,
  trampas,
  reflejos,
  dibujo,
  cafe,
  lata,
  lanzamiento,
  color,
  carrera,
  impostor,
] as const;
export type IdMini =
  | 'sumo'
  | 'bug'
  | 'jefe'
  | 'piso'
  | 'futbol'
  | 'trampas'
  | 'reflejos'
  | 'dibujo'
  | 'cafe'
  | 'lata'
  | 'lanzamiento'
  | 'color'
  | 'carrera'
  | 'impostor';

/** Sin el tipo de cada estado: el que lo usa lo pasa de vuelta tal cual lo recibió. */
export const miniDe = (id: IdMini): Mini =>
  (MINIS as readonly unknown[] as readonly Mini[]).find((m) => m.id === id)!;
export const TODOS: readonly IdMini[] = MINIS.map((m) => m.id as IdMini);
