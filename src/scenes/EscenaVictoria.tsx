/**
 * Escena de la fase `victoria` (issue #31): arranca de cómo terminó la pelea, con el perdedor
 * en el piso, y reproduce el `final.guion` del ganador. En empate quedan los dos donde cayeron.
 */
import { useMemo } from 'react';
import type { Ficha, Guion } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { useGameStore } from '../ui/store';
import { faseVictoria } from '../ui/faseVictoria';
import { vueloKO } from '../ui/impacto';
import { ReproductorGuion } from './guion/ReproductorGuion';
import type { OrigenGuion } from './guion/ReproductorGuion';
import type { InicioGuion } from './guion/evaluar';
import { Oficina } from './Oficina';

/** Sin guion (personaje nuevo) el ganador festeja y nada más. */
const FESTEJO: Guion = { duracion: 1, pasos: [{ desde: 0, pose: 'win' }] };
/** Empate: nadie festeja; plano general de los dos. */
const QUIETOS: Guion = { duracion: 1, pasos: [{ desde: 0, camara: { encuadre: 'general' } }] };

export function EscenaVictoria({
  p1,
  p2,
  ganador,
  escenario,
}: {
  p1: Ficha;
  p2: Ficha;
  /** 1 o 2; 0 empate. */
  ganador: 0 | 1 | 2;
  escenario: FichaEscenario;
}) {
  const yo = ganador === 2 ? p2 : p1;
  const rival = ganador === 2 ? p1 : p2;
  const guion = ganador === 0 ? QUIETOS : (yo.final.guion ?? FESTEJO);

  // La partida queda congelada en el store durante la victoria: se lee una vez.
  const { origen, inicio } = useMemo(() => {
    const partida = useGameStore.getState().partida;
    const m = partida?.match;
    const a = ganador === 2 ? m?.p2 : m?.p1;
    const b = ganador === 2 ? m?.p1 : m?.p2;
    const xa = a?.x ?? -0.8;
    // El que perdió por K.O. está donde lo dejó el vuelo.
    const xb =
      (b?.x ?? 0.8) +
      (m && ganador && !partida?.koDeXray ? vueloKO(m, ganador === 1 ? 2 : 1, 9).dx : 0);
    const lado: 1 | -1 = xb === xa ? ((a?.facing ?? 1) >= 0 ? 1 : -1) : xb > xa ? 1 : -1;
    const distancia = Math.min(3, Math.max(1.1, Math.abs(xb - xa)));
    const o: OrigenGuion = { x: xa, lado };
    const i: InicioGuion = {
      yo: { pose: ganador !== 0 ? 'win' : a?.state === 'ko' ? 'ko' : 'stand' },
      // S12: el perdedor queda en el piso.
      rival: { x: distancia, pose: ganador !== 0 || b?.state === 'ko' ? 'ko' : 'stand' },
    };
    return { origen: o, inicio: i };
  }, [ganador]);

  const actores = useMemo(() => {
    const lista: Record<string, Ficha | undefined> = { yo, rival };
    for (const id of guion.invitados ?? []) lista[id] = obtenerPersonaje(id);
    return lista;
  }, [yo, rival, guion]);

  const tick = () => {
    const s = useGameStore.getState();
    const f = faseVictoria(s.tickVictoria, guion, s.flujo.escenaTerminada);
    return ganador === 0 || f.cartel ? -1 : f.tickGuion;
  };

  return (
    <>
      <Oficina ficha={escenario} escritoriosEnPie={false} produccionCaida />
      <ReproductorGuion
        guion={guion}
        actores={actores}
        origen={origen}
        inicio={inicio}
        tick={tick}
      />
    </>
  );
}
