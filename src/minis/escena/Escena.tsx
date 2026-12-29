/** La escena de la sala y la de cada mini juego. Se bajan todas juntas: son chicas. */
import type { ComponentType } from 'react';
import { obtenerPersonaje } from '../../characters/registro';
import { Luchador } from '../../scenes/Luchador';
import { poseEscena } from '../../scenes/poses';
import { vestir } from '../../ui/flujo';
import type { Obra } from '../../carreras/escena/obra';
import { EscenaDelBug } from '../juegos/bug/Escena';
import { EscenaDeDibujo } from '../juegos/dibujo/Escena';
import { EscenaDeFutbol } from '../juegos/futbol/Escena';
import { EscenaDelJefe } from '../juegos/jefe/Escena';
import { EscenaDelPiso } from '../juegos/piso/Escena';
import { EscenaDeReflejos } from '../juegos/reflejos/Escena';
import { EscenaDeSumo } from '../juegos/sumo/Escena';
import { EscenaDeTrampas } from '../juegos/trampas/Escena';
import type { IdMini } from '../juegos/registro';
import { nombreDe, useMinis } from '../estado';
import { Camara, Decorado, Luces, Nombre } from './comunes';
import { cuarto } from './ayudas';

const ESCENAS: Readonly<Record<IdMini, ComponentType>> = {
  sumo: EscenaDeSumo,
  bug: EscenaDelBug,
  jefe: EscenaDelJefe,
  piso: EscenaDelPiso,
  futbol: EscenaDeFutbol,
  trampas: EscenaDeTrampas,
  reflejos: EscenaDeReflejos,
  dibujo: EscenaDeDibujo,
};

export function Escena() {
  const mini = useMinis((s) => s.mini);
  const numero = useMinis((s) => s.numero);
  const enSala = useMinis((s) => s.fase === 'sala' || s.fase === 'abriendo' || s.fase === 'podio');
  const Una = mini && !enSala ? ESCENAS[mini] : null;
  return (
    <>
      <color attach="background" args={['#1b2032']} />
      <Luces />
      {Una ? <Una key={numero} /> : <EscenaDeSala />}
    </>
  );
}

const sala = (o: Obra) => cuarto(o, 7, -3.4, '#6d5b4b');

/** Los que ya entraron, saludando. */
function EscenaDeSala() {
  const jugadores = useMinis((s) => s.jugadores);
  const fichas = vestir([jugadores.map((j) => obtenerPersonaje(j.personaje)!), []])[0];
  const n = jugadores.length;
  return (
    <>
      <Decorado armar={sala} />
      {jugadores.map((j, i) => {
        // En dos filas si son muchos, los de atrás en los huecos.
        const atras = n > 4 && i % 2 === 1;
        const x = (i - (n - 1) / 2) * (n > 4 ? 0.72 : 1.2);
        const z = atras ? -1.5 : -0.3;
        return (
          <group key={j.id}>
            <Luchador
              ficha={fichas[i]!}
              clave={`mini-${i}`}
              leer={(t) => ({
                x,
                y: 0,
                z,
                facing: 0,
                pose: poseEscena(
                  j.conectado ? (Math.floor(t / 3 + i) % 4 ? 'stand' : 'wave') : 'sit',
                  t + i,
                ),
                tizne: j.conectado ? 0 : 0.6,
              })}
            />
            <group position={[x, 2.25, z]}>
              <Nombre texto={nombreDe(j)} color={j.color} />
            </group>
          </group>
        );
      })}
      <Camara centro={[0, 1.7, -0.6]} medioX={6.4} medioZ={1.2} grados={9} />
    </>
  );
}
