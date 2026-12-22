/**
 * El loop de la pelea: requestAnimationFrame acumula tiempo y avanza la partida a 60 Hz fijos.
 * Jugador 1 = teclado o joystick; jugador 2 = `crearRival` con la dificultad elegida, la otra
 * persona en el modo de a dos, o el muñeco en práctica. Publica cada frame en el store y avisa al terminar la partida.
 */
import { useEffect } from 'react';
import { createMatch } from '../engine/match';
import { NEUTRAL_INPUT } from '../engine/types';
import type { EngineEvent, InputSource } from '../engine/types';
import type { Ficha } from '../characters/ficha';
import { fichaAFighter } from '../characters/ficha';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { sonarAire, sonarEvento } from '../audio/blips';
import type { Dificultad, Modo } from './flujo';
import { avanzar } from './loop';
import { crearPartida, tickPartida } from './partida';
import { crearMuneco, opcionesDePartida } from './practica';
import { crearRival } from './rival';
import { useGameStore } from './store';
import { mapaDe } from './controles';
import { crearLectorDeMandos } from './mandos';
import { crearTeclado, escucharTeclado } from './teclado';

export function usePelea(
  p1: Ficha,
  p2: Ficha,
  escenario: FichaEscenario,
  modo: Modo,
  dificultad: Dificultad,
): void {
  useEffect(() => {
    const store = useGameStore.getState;
    const practica = modo === 'practica';
    let partida = crearPartida(
      createMatch(
        { p1: fichaAFighter(p1), p2: fichaAFighter(p2) },
        opcionesDePartida(escenario, practica),
      ),
      practica,
    );
    store().publicar(partida, []);
    const teclado = crearTeclado(mapaDe(modo, 1));
    const teclado2 = crearTeclado(mapaDe(modo, 2));
    const teclados = modo === 'dos' ? [teclado, teclado2] : [teclado];
    const soltar = escucharTeclado(teclados, () => !store().pausado);
    const leerMandos = crearLectorDeMandos(teclados);
    const cpu = crearRival(dificultad, undefined, p2);
    // En práctica el muñeco se relee cada tick: se cambia desde la pausa.
    const rival: InputSource = practica
      ? (m, j) => crearMuneco(store().muneco)(m, j)
      : modo === 'dos'
        ? teclado2.fuente
        : cpu;
    let acumulado = 0;
    let antes = performance.now();
    let avisado = false;
    let frame = requestAnimationFrame(function cuadro(ahora) {
      frame = requestAnimationFrame(cuadro);
      const dt = (ahora - antes) / 1000;
      antes = ahora;
      leerMandos();
      if (store().pausado) {
        acumulado = 0;
        return;
      }
      const avance = avanzar(acumulado, dt);
      acumulado = avance.acumulado;
      if (avance.ticks === 0) return;
      const nuevos: EngineEvent[] = [];
      const pegaba = [partida.match.p1.attackSlot, partida.match.p2.attackSlot];
      for (let i = 0; i < avance.ticks; i++) {
        // En la pausa del golpe no se leen controles: lo que se apriete queda para el próximo tick.
        partida = partida.pausa
          ? tickPartida(partida, NEUTRAL_INPUT, NEUTRAL_INPUT)
          : tickPartida(partida, teclado.input(), rival(partida.match, 2));
        nuevos.push(...partida.eventos);
      }
      nuevos.forEach(sonarEvento);
      // Silbido de cada ataque que arranca (los especiales ya tienen su sonido).
      [partida.match.p1, partida.match.p2].forEach((f, i) => {
        if (f.attackSlot && f.attackSlot !== 'special' && f.attackSlot !== pegaba[i])
          sonarAire(f.attackSlot);
      });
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
  }, [p1, p2, escenario, modo, dificultad]);
}
