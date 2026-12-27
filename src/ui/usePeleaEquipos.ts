/**
 * El loop de una pelea por equipos. La pelea ya existe cuando se llega acá (la arma la sala, para no
 * perder botones que lleguen durante las entradas): esto la avanza, la muestra y avisa cómo terminó.
 */
import { useEffect } from 'react';
import { aBits } from '../online/entradas';
import { anotarHuellas, avisarListo, dueloActual, useEquipos } from '../online/useEquipos';
import { engancharControles, sonarCuadro } from './controlesDePelea';
import { useGameStore } from './store';

/** Segundos sin noticias de alguien antes de avisar que se lo está esperando. */
const PACIENCIA = 0.4;

export function usePeleaEquipos(): void {
  const pelea = useEquipos((s) => s.pelea);
  useEffect(() => {
    const duelo = dueloActual();
    if (!duelo) return;
    const store = useGameStore.getState;
    const equipos = useEquipos.getState;
    const numeros =
      equipos()
        .puestos?.flat()
        .map((p) => p.numero) ?? [];
    store().publicar(duelo.partida, []);
    const controles = engancharControles('equipos');
    avisarListo();
    const avisarEspera = (numero: number | null) => {
      if (equipos().esperando !== numero) useEquipos.setState({ esperando: numero });
    };
    let antes = performance.now();
    let avisado = false;
    let frame = requestAnimationFrame(function cuadro(ahora) {
      frame = requestAnimationFrame(cuadro);
      const dt = Math.max(0, (ahora - antes) / 1000);
      antes = ahora;
      controles.leer();
      if (equipos().desfase) return;
      const previa = duelo.partida;
      // La pausa es solo un menú encima: la pelea sigue.
      const nuevos = duelo.cuadro(dt, () =>
        store().pausado ? 0 : aBits(controles.teclado.input()),
      );
      const { partida } = duelo;
      const { esperado } = duelo.sesion;
      avisarEspera(
        duelo.esperando > PACIENCIA && esperado !== null ? (numeros[esperado] ?? null) : null,
      );
      anotarHuellas(duelo.sacarHuellas());
      if (partida !== previa || nuevos.length > 0) {
        sonarCuadro(previa, partida, nuevos);
        store().publicar(partida, nuevos);
      }
      if (duelo.terminado && !avisado) {
        avisado = true;
        avisarEspera(null);
        const final = duelo.sesion.seguro.partida.match;
        store().despachar({
          tipo: 'finPartida',
          ganador: final.winner ?? 0,
          adentro: [final.teams?.[0].active ?? 0, final.teams?.[1].active ?? 0],
        });
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      controles.soltar();
      avisarEspera(null);
    };
  }, [pelea]);
}
