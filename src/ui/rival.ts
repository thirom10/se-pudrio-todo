/**
 * El rival de la CPU, detrás de un único módulo: usa la IA del motor (`src/engine/ai.ts`) y le
 * cuenta, a partir de la ficha, qué especiales tiene el personaje y desde dónde conviene usarlos.
 * En la pelea 3D le suma los costados (`src/engine/aiDepth.ts`).
 */
import type { Ficha } from '../characters/ficha';
import { ataqueDelEspecial } from '../characters/ficha';
import { createAi } from '../engine/ai';
import type { AiOptions, AiSpecial } from '../engine/ai';
import { withDepth } from '../engine/aiDepth';
import type { InputSource } from '../engine/types';

import type { Dificultad } from './flujo';

export type { Dificultad };

/** A qué distancia conviene tirar algo. */
const DE_LEJOS = { from: 2.2, to: 4.4 } as const;

/** Lo que la IA necesita saber del personaje que maneja. */
export function estiloDe(ficha: Ficha): Pick<AiOptions, 'specials' | 'speed' | 'zoner'> {
  const specials: AiSpecial[] = [];
  if (ficha.especial.entrada) {
    // Alcance: lo que avanza mientras sale más el largo de la hitbox.
    if (ficha.especial.proyectil) specials.push({ input: ficha.especial.entrada, ...DE_LEJOS });
    else {
      const a = ataqueDelEspecial(ficha);
      const avance = (a.advance ?? 0) * (a.frames.startup + a.frames.active);
      const largo = Math.max(...a.hitboxes.map((h) => h.box.x + h.box.w));
      specials.push({ input: ficha.especial.entrada, from: 1.15, to: largo + avance * 0.7 });
    }
  }
  for (const e of ficha.especiales ?? [])
    if (e.proyectil) specials.push({ input: e.entrada, ...DE_LEJOS });
  // Si lo suyo es tirar cosas, pelea de lejos.
  return { specials, speed: ficha.stats.velocidad, zoner: !!ficha.especial.proyectil };
}

/** Crea el rival. Sin semilla, cada pelea es distinta; con semilla, se repite igual. */
export function crearRival(
  dificultad: Dificultad = 'normal',
  semilla: number = Math.floor(Math.random() * 0x7fffffff),
  ficha?: Ficha,
): InputSource {
  const comun = { seed: semilla, difficulty: dificultad };
  // En la pelea clásica `withDepth` no toca nada.
  return withDepth(createAi({ ...comun, ...(ficha ? estiloDe(ficha) : {}) }), comun);
}
