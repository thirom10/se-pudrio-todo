/** El teclado y los joysticks durante una pelea, repartidos entre los jugadores de esta compu. */
import { sonarAire, sonarEvento } from '../audio/blips';
import type { EngineEvent } from '../engine/types';
import { mapaDe, repartirMandos } from './controles';
import type { Modo } from './flujo';
import { crearLectorDeMandos, mandosConectados } from './mandos';
import type { Partida } from './partida';
import { useGameStore } from './store';
import { crearTeclado, escucharTeclado } from './teclado';
import type { Teclado } from './teclado';
import { useMandos } from './useMandos';

export interface ControlesDePelea {
  readonly teclado: Teclado;
  /** El de J2, de a dos en la misma compu. */
  readonly teclado2: Teclado;
  /** Lee los joysticks; una vez por cuadro. */
  leer: () => void;
  soltar: () => void;
}

export function engancharControles(modo: Modo): ControlesDePelea {
  const store = useGameStore.getState;
  const teclado = crearTeclado();
  const teclado2 = crearTeclado();
  const teclados = modo === 'dos' ? [teclado, teclado2] : [teclado];
  const soltar = escucharTeclado(teclados, () => !store().pausado);
  const leerMandos = crearLectorDeMandos(teclados);
  /** Con cuántos joysticks y de qué lado se repartieron los controles. */
  let reparto = '';
  /** En el cuadro anterior no se estaba peleando: recién arranca o venía en pausa. */
  let quieto = true;
  return {
    teclado,
    teclado2,
    soltar,
    leer: () => {
      const { cambiado } = useMandos.getState();
      const mandos = mandosConectados();
      const nuevo = `${mandos.length} ${cambiado}`;
      if (nuevo !== reparto)
        teclados.forEach((t, i) => t.fijarMapa(mapaDe(modo, i ? 2 : 1, mandos.length, cambiado)));
      leerMandos(repartirMandos(modo, mandos, cambiado));
      // El botón que salteó la intro o sacó la pausa no tiene que salir como golpe.
      if (quieto || store().pausado) teclados.forEach((t) => t.soltarBotones());
      quieto = store().pausado;
      reparto = nuevo;
    },
  };
}

/** Hace sonar lo que pasó entre dos cuadros. */
export function sonarCuadro(antes: Partida, ahora: Partida, eventos: readonly EngineEvent[]): void {
  eventos.forEach(sonarEvento);
  // Silbido de cada ataque que arranca (los especiales ya tienen su sonido).
  for (const lado of ['p1', 'p2'] as const) {
    const slot = ahora.match[lado].attackSlot;
    if (slot && slot !== 'special' && slot !== antes.match[lado].attackSlot) sonarAire(slot);
  }
}
