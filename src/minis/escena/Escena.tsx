/** La escena de la sala y la de cada mini juego. Se bajan todas juntas: son chicas. */
import type { ComponentType } from 'react';
import { EscenaDelBug } from '../juegos/bug/Escena';
import { EscenaDeCafe } from '../juegos/cafe/Escena';
import { EscenaDeCarrera } from '../juegos/carrera/Escena';
import { EscenaDeColor } from '../juegos/color/Escena';
import { EscenaDeDibujo } from '../juegos/dibujo/Escena';
import { EscenaDeFutbol } from '../juegos/futbol/Escena';
import { EscenaDelImpostor } from '../juegos/impostor/Escena';
import { EscenaDelJefe } from '../juegos/jefe/Escena';
import { EscenaDeLanzamiento } from '../juegos/lanzamiento/Escena';
import { EscenaDeLata } from '../juegos/lata/Escena';
import { EscenaDelPiso } from '../juegos/piso/Escena';
import { EscenaDeReflejos } from '../juegos/reflejos/Escena';
import { EscenaDeSumo } from '../juegos/sumo/Escena';
import { EscenaDeTrampas } from '../juegos/trampas/Escena';
import type { IdMini } from '../juegos/registro';
import { useMinis } from '../estado';
import { Luces } from './comunes';
import { EscenaDePodio, EscenaDeSala } from './Patio';

const ESCENAS: Readonly<Record<IdMini, ComponentType>> = {
  sumo: EscenaDeSumo,
  bug: EscenaDelBug,
  jefe: EscenaDelJefe,
  piso: EscenaDelPiso,
  futbol: EscenaDeFutbol,
  trampas: EscenaDeTrampas,
  reflejos: EscenaDeReflejos,
  dibujo: EscenaDeDibujo,
  cafe: EscenaDeCafe,
  lata: EscenaDeLata,
  lanzamiento: EscenaDeLanzamiento,
  color: EscenaDeColor,
  carrera: EscenaDeCarrera,
  impostor: EscenaDelImpostor,
};

export function Escena() {
  const mini = useMinis((s) => s.mini);
  const numero = useMinis((s) => s.numero);
  const donde = useMinis(({ fase }) =>
    fase === 'sala' || fase === 'abriendo'
      ? 'sala'
      : fase === 'previa' || fase === 'juego' || fase === 'puntos'
        ? 'mini'
        : 'podio',
  );
  const Una = mini ? ESCENAS[mini] : null;
  return (
    <>
      <color attach="background" args={['#1b2032']} />
      <Luces />
      {donde === 'podio' ? (
        <EscenaDePodio key={numero} />
      ) : donde === 'mini' && Una ? (
        <Una key={numero} />
      ) : (
        <EscenaDeSala />
      )}
    </>
  );
}
