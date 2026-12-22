/**
 * Conecta la radio con el juego: suena lo sintonizado desde el primer toque, se acelera con la
 * tensión, baja en la pausa y se calla en el X-ray y con la pestaña en segundo plano.
 */
import { useEffect } from 'react';
import { callarMusica, climaDePelea, ponerMusica } from '../audio/musica';
import type { Clima } from '../audio/musica';
import { resolver, useRadio } from '../audio/radio';
import { porcentajeVida, segundosRestantes } from './hud';
import { useGameStore } from './store';

type Estado = ReturnType<typeof useGameStore.getState>;

/** Cómo tiene que sonar la música en este momento; `null` es silencio. */
export function climaPara(s: Pick<Estado, 'flujo' | 'pausado' | 'partida'>): Clima | null {
  if (s.flujo.pantalla !== 'pelea') return 'normal';
  const m = s.partida?.match;
  if (m?.cinematic) return null;
  if (s.pausado) return 'bajo';
  if (!m || s.flujo.modo === 'practica') return 'normal';
  return climaDePelea(segundosRestantes(m), porcentajeVida(m.p1), porcentajeVida(m.p2));
}

export function useMusica(): void {
  useEffect(() => {
    let tocado = false;
    let antes = '';
    const aplicar = () => {
      const { id, propias, vuelta } = useRadio.getState();
      const clima = tocado && !document.hidden ? climaPara(useGameStore.getState()) : null;
      const tema = clima && resolver(id, propias, vuelta);
      const ahora = tema ? `${tema}|${clima}` : '';
      if (ahora === antes) return;
      antes = ahora;
      if (tema) ponerMusica(tema, clima);
      else callarMusica();
    };
    // El navegador recién deja sonar después de que el jugador toca algo.
    const primerToque = () => {
      if (tocado) return;
      tocado = true;
      aplicar();
    };
    void useRadio.getState().cargar();
    window.addEventListener('pointerdown', primerToque);
    window.addEventListener('keydown', primerToque);
    document.addEventListener('visibilitychange', aplicar);
    const soltarJuego = useGameStore.subscribe((s, previo) => {
      // "Al azar" cambia de tema en cada pelea.
      if (s.flujo.pantalla === 'pelea' && previo.flujo.pantalla !== 'pelea')
        useRadio.getState().otraVuelta();
      aplicar();
    });
    const soltarRadio = useRadio.subscribe(aplicar);
    return () => {
      window.removeEventListener('pointerdown', primerToque);
      window.removeEventListener('keydown', primerToque);
      document.removeEventListener('visibilitychange', aplicar);
      soltarJuego();
      soltarRadio();
      callarMusica();
    };
  }, []);
}
