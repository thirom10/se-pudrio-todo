/** Los menús con el teclado: W/S o las flechas pasan de botón en botón y Esc vuelve. */
import { useEffect } from 'react';
import { moverFoco } from './useMandoMenu';

/** `alVolver` tiene que ser estable (o de un `useCallback`). */
export function useFlechas(alVolver: () => void): void {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // Escribiendo el código, W y S son letras.
      const escribe = e.target instanceof HTMLInputElement && e.target.type === 'text';
      if (escribe && e.code.startsWith('Key')) return;
      const paso = ['ArrowDown', 'KeyS'].includes(e.code)
        ? 1
        : ['ArrowUp', 'KeyW'].includes(e.code)
          ? -1
          : 0;
      if (paso) {
        e.preventDefault();
        moverFoco(paso);
      } else if (e.code === 'Escape') alVolver();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [alVolver]);
}
