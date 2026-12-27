/**
 * Conecta la radio con el juego: suena lo sintonizado desde el primer toque, se acelera con la
 * tensión, baja en la pausa y se calla en el X-ray y con la pestaña en segundo plano.
 */
import { useEffect } from 'react';
import { callarMusica, climaDePelea, ponerMusica } from '../audio/musica';
import type { Clima } from '../audio/musica';
import { resolver, useRadio } from '../audio/radio';
import { obtenerPersonaje } from '../characters/registro';
import { TICKS_CARTEL } from './faseVictoria';
import { porcentajeVida, segundosRestantes } from './hud';
import { useJuego } from '../juegos/estado';
import { useGameStore } from './store';

type Estado = ReturnType<typeof useGameStore.getState>;

/** Cómo tiene que sonar la música en este momento; `null` es silencio. */
export function climaPara(
  s: Pick<Estado, 'flujo' | 'pausado' | 'partida'> & Partial<Pick<Estado, 'tickVictoria'>>,
): Clima | null {
  // El final trae su propia música (el jazz de Mateo).
  if (s.flujo.pantalla === 'victoria' && !s.flujo.escenaTerminada) {
    const { ganador, p1, p2 } = s.flujo;
    const id = ganador === 1 ? p1 : ganador === 2 ? p2 : null;
    const desde = id ? obtenerPersonaje(id)?.final.guion?.callaMusicaDesde : undefined;
    if (desde !== undefined && (s.tickVictoria ?? 0) >= TICKS_CARTEL + desde) return null;
  }
  if (s.flujo.pantalla !== 'pelea') return 'normal';
  const m = s.partida?.match;
  if (m?.cinematic) return null;
  if (s.pausado) return 'bajo';
  if (!m || s.flujo.modo === 'practica') return 'normal';
  // Por equipos, uno en las últimas no alcanza: la tensión es cuando le queda poco a todo el equipo.
  const vida = (lado: 0 | 1) => {
    const equipo = m.teams?.[lado].members;
    if (!equipo) return porcentajeVida(lado === 0 ? m.p1 : m.p2);
    const suma = (que: 'health' | 'maxHealth') => equipo.reduce((n, x) => n + x[que], 0);
    return porcentajeVida({ health: suma('health'), maxHealth: suma('maxHealth') });
  };
  return climaDePelea(segundosRestantes(m), vida(0), vida(1));
}

export function useMusica(): void {
  useEffect(() => {
    let tocado = false;
    let antes = '';
    const aplicar = () => {
      const { id, propias, vuelta } = useRadio.getState();
      const { actual, clima: pedido } = useJuego.getState();
      const enPeleas = actual === null || actual === 'peleas';
      const quiere = enPeleas ? climaPara(useGameStore.getState()) : pedido;
      const clima = tocado && !document.hidden ? quiere : null;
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
    const soltarJuegos = useJuego.subscribe(aplicar);
    return () => {
      window.removeEventListener('pointerdown', primerToque);
      window.removeEventListener('keydown', primerToque);
      document.removeEventListener('visibilitychange', aplicar);
      soltarJuego();
      soltarRadio();
      soltarJuegos();
      callarMusica();
    };
  }, []);
}
