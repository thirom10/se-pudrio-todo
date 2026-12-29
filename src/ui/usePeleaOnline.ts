/**
 * El loop de la pelea online: como `usePelea.ts`, pero los botones del rival llegan por la red y no se
 * frena a esperarlos (ver `online/sesion.ts`). También es el de "Probar el lag", donde el rival es la
 * CPU del otro lado de una red de mentira.
 */
import { useEffect } from 'react';
import type { Ficha } from '../characters/ficha';
import { crearDuelo } from '../online/duelo';
import type { Duelo } from '../online/duelo';
import { aBits } from '../online/entradas';
import { crearRedSimulada } from '../online/redSimulada';
import { partidaDe } from '../online/registro';
import {
  anotarHuellas,
  enviar,
  enviarPaquete,
  escucharPelea,
  useOnline,
} from '../online/useOnline';
import { engancharControles, sonarCuadro } from './controlesDePelea';
import type { Dificultad, Estilo } from './flujo';
import type { OpcionesDePelea } from './opciones';
import { crearRival } from './rival';
import { useGameStore } from './store';

/** Segundos sin noticias del rival antes de avisar que se lo está esperando. */
const PACIENCIA = 0.4;

/** La otra compu cuando no hay: juega la CPU y todo va y viene con demora. */
function rivalDePrueba(
  ping: number,
  p2: Ficha,
  dificultad: Dificultad,
  nueva: () => Duelo['partida'],
) {
  const red = crearRedSimulada({ ida: ping / 2, variacion: ping / 12, perdida: 0.02 }, Math.random);
  const cpu = crearRival(dificultad, undefined, p2);
  const duelo = crearDuelo({ yo: 2, partida: nueva(), pelea: 0, enviar: (d) => red.enviar(0, d) });
  return {
    enviar: (d: Uint8Array<ArrayBuffer>) => red.enviar(1, d),
    cuadro: (ahora: number, dt: number, mio: Duelo) => {
      red.entregar(ahora, (lado, d) => (lado === 0 ? mio : duelo).recibir(d));
      duelo.cuadro(dt, () => aBits(cpu(duelo.partida.match, 2)));
      duelo.sacarHuellas();
    },
  };
}

export function usePeleaOnline(
  p1: Ficha,
  p2: Ficha,
  escenario: string,
  dificultad: Dificultad,
  estilo: Estilo,
  opciones: OpcionesDePelea,
): void {
  useEffect(() => {
    const store = useGameStore.getState;
    const online = useOnline.getState;
    const { lag, pelea } = online();
    const yo = lag === null ? store().flujo.yo : 1;
    const nueva = () => partidaDe(p1.id, p2.id, escenario, estilo, opciones);
    const prueba = lag === null ? null : rivalDePrueba(lag, p2, dificultad, nueva);
    const duelo = crearDuelo({
      yo,
      partida: nueva(),
      pelea,
      enviar: prueba?.enviar ?? enviarPaquete,
    });
    store().publicar(duelo.partida, []);
    const controles = engancharControles(prueba ? 'versus' : 'online');
    const dejarDeEscuchar = escucharPelea({
      alPaquete: duelo.recibir,
      alFin: duelo.completar,
      botones: () => {
        const { mias, suyas } = duelo.sesion;
        return yo === 1 ? [mias, suyas] : [suyas, mias];
      },
    });
    if (!prueba) enviar({ t: 'listo', n: pelea });
    const avisarFreno = (frenada: boolean) => {
      if (online().frenada !== frenada) useOnline.setState({ frenada });
    };

    let antes = performance.now();
    let avisado = false;
    let frame = requestAnimationFrame(function cuadro(ahora) {
      frame = requestAnimationFrame(cuadro);
      const dt = Math.max(0, (ahora - antes) / 1000);
      antes = ahora;
      controles.leer();
      // La prueba de lag se puede pausar; contra alguien, la pausa es solo un menú encima.
      if (prueba && store().pausado) return;
      if (!prueba && online().rivalListo < pelea) return avisarFreno(true);
      if (online().desfase) return;
      prueba?.cuadro(ahora, dt, duelo);
      const previa = duelo.partida;
      const nuevos = duelo.cuadro(dt, () =>
        store().pausado ? 0 : aBits(controles.teclado.input()),
      );
      const { partida } = duelo;
      avisarFreno(duelo.esperando > PACIENCIA);
      const huellas = duelo.sacarHuellas();
      if (!prueba) anotarHuellas(huellas);
      if (partida !== previa || nuevos.length > 0) {
        sonarCuadro(previa, partida, nuevos);
        store().publicar(partida, nuevos);
      }
      if (duelo.terminado && !avisado) {
        avisado = true;
        avisarFreno(false);
        // Por si al rival le falta algún botón mío para llegar al final.
        if (!prueba) enviar({ t: 'fin', n: pelea, ...duelo.pendientes() });
        store().despachar({
          tipo: 'finPartida',
          ganador: duelo.sesion.seguro.partida.match.winner ?? 0,
        });
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      controles.soltar();
      dejarDeEscuchar();
      avisarFreno(false);
    };
  }, [p1, p2, escenario, dificultad, estilo, opciones]);
}
