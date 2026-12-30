/** En qué parte de la pantalla está dibujado algo del tablero: la 0 si es una sola. */
import { createContext, useContext } from 'react';

export const Vista = createContext(0);
export const useVista = (): number => useContext(Vista);
