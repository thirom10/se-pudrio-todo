/** Mientras se juega, que no se apague la pantalla del celular. Donde no se puede, no pasa nada. */
import { useEffect } from 'react';

export function useDespierto(activo: boolean): void {
  useEffect(() => {
    if (!activo || !('wakeLock' in navigator)) return;
    let traba: WakeLockSentinel | null = null;
    let sigue = true;
    // El navegador la suelta al cambiar de app: se vuelve a pedir al volver.
    const pedir = () => {
      if (document.hidden) return;
      navigator.wakeLock
        .request('screen')
        .then((t) => {
          if (sigue) traba = t;
          else void t.release();
        })
        .catch(() => {});
    };
    pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => {
      sigue = false;
      document.removeEventListener('visibilitychange', pedir);
      void traba?.release().catch(() => {});
    };
  }, [activo]);
}
