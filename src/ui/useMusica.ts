/**
 * Elige la música según la pantalla y cómo va la pelea. Se calla en pausa, en las cinemáticas de
 * X-ray y cuando la pestaña queda en segundo plano.
 */
import { useEffect } from 'react';
import { callarMusica, ponerMusica, temaDePelea } from '../audio/musica';
import type { Tema } from '../audio/musica';
import { porcentajeVida, segundosRestantes } from './hud';
import { useGameStore } from './store';

type Estado = ReturnType<typeof useGameStore.getState>;

/** Tema que corresponde al estado del juego; `null` es silencio. */
export function temaPara(s: Pick<Estado, 'flujo' | 'pausado' | 'partida'>): Tema | null {
  if (s.flujo.pantalla !== 'pelea') return 'menu';
  const m = s.partida?.match;
  if (s.pausado || m?.cinematic) return null;
  if (!m || s.flujo.modo === 'practica') return 'pelea';
  return temaDePelea(segundosRestantes(m), porcentajeVida(m.p1), porcentajeVida(m.p2));
}

export function useMusica(): void {
  useEffect(() => {
    let tocado = false;
    let puesto: Tema | null = null;
    const aplicar = () => {
      const tema = tocado && !document.hidden ? temaPara(useGameStore.getState()) : null;
      if (tema === puesto) return;
      puesto = tema;
      if (tema) ponerMusica(tema);
      else callarMusica();
    };
    // El navegador recién deja sonar después de que el jugador toca algo.
    const primerToque = () => {
      tocado = true;
      aplicar();
    };
    window.addEventListener('pointerdown', primerToque);
    window.addEventListener('keydown', primerToque);
    document.addEventListener('visibilitychange', aplicar);
    const soltar = useGameStore.subscribe(aplicar);
    return () => {
      window.removeEventListener('pointerdown', primerToque);
      window.removeEventListener('keydown', primerToque);
      document.removeEventListener('visibilitychange', aplicar);
      soltar();
      callarMusica();
    };
  }, []);
}
