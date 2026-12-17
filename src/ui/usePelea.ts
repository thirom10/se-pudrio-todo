/**
 * El loop de la pelea: requestAnimationFrame acumula tiempo y avanza la partida a 60 Hz fijos.
 * Jugador 1 = teclado, jugador 2 = `crearRival`. Publica cada frame en el store y avisa al
 * terminar la partida.
 */
import { useEffect } from 'react';
import { createMatch } from '../engine/match';
import type { EngineEvent } from '../engine/types';
import type { Ficha } from '../characters/ficha';
import { fichaAFighter } from '../characters/ficha';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { sonarEvento } from '../audio/blips';
import { avanzar } from './loop';
import { crearPartida, tickPartida } from './partida';
import { crearRival } from './rival';
import { useGameStore } from './store';
import { crearTeclado, escucharTeclado } from './teclado';

export function usePelea(p1: Ficha, p2: Ficha, escenario: FichaEscenario): void {
  useEffect(() => {
    const store = useGameStore.getState;
    const { xMin, xMax } = escenario.limites;
    let partida = crearPartida(
      createMatch(
        { p1: fichaAFighter(p1), p2: fichaAFighter(p2) },
        {
          stageHalfWidth: (xMax - xMin) / 2,
          startDistance: escenario.spawnP2.x - escenario.spawnP1.x,
        },
      ),
    );
    store().publicar(partida, []);
    const teclado = crearTeclado();
    const soltar = escucharTeclado(teclado);
    const rival = crearRival('normal');
    let acumulado = 0;
    let antes = performance.now();
    let avisado = false;
    let frame = requestAnimationFrame(function cuadro(ahora) {
      frame = requestAnimationFrame(cuadro);
      const dt = (ahora - antes) / 1000;
      antes = ahora;
      if (store().pausado) {
        acumulado = 0;
        return;
      }
      const avance = avanzar(acumulado, dt);
      acumulado = avance.acumulado;
      if (avance.ticks === 0) return;
      const nuevos: EngineEvent[] = [];
      for (let i = 0; i < avance.ticks; i++) {
        partida = tickPartida(partida, teclado.input(), rival(partida.match, 2));
        nuevos.push(...partida.eventos);
      }
      nuevos.forEach(sonarEvento);
      store().publicar(partida, nuevos);
      if (partida.terminada && !avisado) {
        avisado = true;
        store().despachar({ tipo: 'finPartida', ganador: partida.match.winner ?? 0 });
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      soltar();
    };
  }, [p1, p2, escenario]);
}
