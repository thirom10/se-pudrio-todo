/**
 * Escena de la fase `victoria` (issue #31): arranca de cómo terminó la pelea, con el perdedor
 * en el piso, y reproduce el `final.guion` del ganador. En empate quedan los dos donde cayeron.
 */
import { useMemo } from 'react';
import type { Ficha, Guion } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import { Fondo, Frente } from '../stages/Decorado';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { useGameStore } from '../ui/store';
import { faseVictoria } from '../ui/faseVictoria';
import { flatten } from '../engine/depth';
import { evaluarGuion } from './guion/evaluar';
import { Precarga } from './guion/Precarga';
import { ReproductorGuion } from './guion/ReproductorGuion';
import { LuzDeCine } from './Luces';
import { Sacudido } from './Sacudido';
import type { OrigenGuion } from './guion/ReproductorGuion';
import type { InicioGuion } from './guion/evaluar';

/** Sin guion (personaje nuevo) el ganador festeja y nada más. */
const FESTEJO: Guion = { duracion: 1, pasos: [{ desde: 0, pose: 'win' }] };
/** Dónde queda cada uno al empezar la escena del ganador. */
const ARMADO: InicioGuion = {
  yo: { pose: 'win' },
  // S12: el perdedor queda en el piso, atrás de todo lo que pase.
  rival: { x: 1.15, z: -0.4, pose: 'ko' },
};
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

  // El empate muestra a los dos donde cayeron. Con ganador la escena se arma siempre igual, en el
  // medio de la oficina y con el perdedor a la derecha: así cada toma está compuesta de antemano.
  const { origen, inicio } = useMemo((): { origen: OrigenGuion; inicio: InicioGuion } => {
    if (ganador !== 0) return { origen: { x: 0, lado: 1 }, inicio: ARMADO };
    const partida = useGameStore.getState().partida?.match;
    const m = partida && flatten(partida);
    // De la 3D se trae la distancia, no el lugar: la escena mira siempre de frente.
    const medio = m?.depth ? (m.p1.x + m.p2.x) / 2 : 0;
    const xa = (m?.p1.x ?? -0.8) - medio;
    const xb = (m?.p2.x ?? 0.8) - medio;
    const lado: 1 | -1 = xb === xa ? ((m?.p1.facing ?? 1) >= 0 ? 1 : -1) : xb > xa ? 1 : -1;
    const distancia = Math.min(3, Math.max(1.1, Math.abs(xb - xa)));
    return {
      origen: { x: xa, lado },
      inicio: {
        yo: { pose: m?.p1.state === 'ko' ? 'ko' : 'stand' },
        rival: { x: distancia, pose: m?.p2.state === 'ko' ? 'ko' : 'stand' },
      },
    };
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
      <Sacudido>
        <Fondo ficha={escenario} escritoriosEnPie={false} produccionCaida />
        <Frente
          id={escenario.id}
          puerta={() => evaluarGuion(guion, tick(), inicio, origen.lado).puerta}
        />
      </Sacudido>
      <LuzDeCine />
      <Precarga guiones={[guion]} />
      <ReproductorGuion
        guion={guion}
        actores={actores}
        origen={origen}
        cordon={escenario.cordon}
        inicio={inicio}
        tick={tick}
      />
    </>
  );
}
