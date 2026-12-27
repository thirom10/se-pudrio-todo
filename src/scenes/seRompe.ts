/** Lo que comparten `Rompibles`, `Rompible` y `Fundido`: dónde está dibujada cada cosa que se rompe. */
import { createContext, useContext } from 'react';
import type { Group } from 'three';

/** Por id de obstáculo, los grupos que lo dibujan. Solo existe en la pelea 3D. */
export type Registro = Map<string, Set<Group>>;
export const Registrados = createContext<Registro | null>(null);

/** ¿Lo que se dibuja acá se puede romper? Entonces `Fundido` deja cada cosa en su propia malla. */
export const useSeRompe = (): boolean => useContext(Registrados) !== null;
