/**
 * Reproduce un `Guion` en la escena 3D: dibuja a los actores (luchadores de bloques, Esmeralda
 * incluida), la utilería y mueve la cámara según `evaluarGuion`. No lleva reloj propio: lee el
 * tick con `tick()` (la victoria lo saca del store; el X-ray puede sacarlo del motor).
 *
 * El guion está en coordenadas locales (+x hacia el rival); `origen` lo ubica en la pelea.
 */
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { ActorGuion, Ficha, Guion } from '../../characters/ficha';
import { Camara } from '../Camara';
import type { Encuadre } from '../encuadres';
import { Luchador } from '../Luchador';
import type { Lectura } from '../LuchadorBloques';
import { poseDeGuion, rapidezDeGuion } from '../poses';
import { evaluarGuion, ritmoDeGuion } from './evaluar';
import type { EstadoGuion, EstadoUtileria, InicioGuion } from './evaluar';
import { ModeloUtileria } from './utileria';
import { rayosDe, tickVisual } from './xray';

export interface OrigenGuion {
  /** X del mundo donde está `yo` al empezar. */
  x: number;
  /** 1 si el rival está a la derecha de `yo` (+X del mundo), -1 si está a la izquierda. */
  lado: 1 | -1;
}

interface Props {
  guion: Guion;
  /** Ficha de cada actor: `yo`, `rival` y los invitados por id. */
  actores: Readonly<Record<ActorGuion, Ficha | undefined>>;
  origen: OrigenGuion;
  inicio?: InicioGuion;
  /** Tick actual del guion (60/s). */
  tick: () => number;
}

/** Ids de utilería del guion con su tipo (el del primer paso que lo nombra). */
function utileriaDe(guion: Guion): { id: string; tipo: string }[] {
  const vistos = new Map<string, string>();
  for (const p of guion.pasos) {
    const u = p.utileria;
    if (u && !vistos.has(u.id)) vistos.set(u.id, u.tipo ?? 'caja');
    else if (u?.tipo && vistos.get(u.id) === 'caja') vistos.set(u.id, u.tipo);
  }
  return [...vistos].map(([id, tipo]) => ({ id, tipo }));
}

export function ReproductorGuion({ guion, actores, origen, inicio, tick }: Props) {
  const cache = useRef<{ tick: number; estado: EstadoGuion } | null>(null);
  const estado = (): EstadoGuion => {
    const t = tick();
    if (cache.current?.tick !== t) {
      cache.current = { tick: t, estado: evaluarGuion(guion, t, inicio) };
    }
    return cache.current.estado;
  };
  const objetos = useMemo(() => utileriaDe(guion), [guion]);
  const mundoX = (x: number) => origen.x + origen.lado * x;

  const leer =
    (id: ActorGuion) =>
    (t: number): Lectura => {
      const e = estado();
      const a = e.actores[id];
      if (!a) return { x: 0, y: 0, facing: 0, pose: poseDeGuion('stand', t), visible: false };
      // S3: el que recibe un `golpe` se ve en rayos X con el hueso golpeado en rojo.
      const hueso = rayosDe(e, id);
      return {
        x: mundoX(a.x),
        y: 0,
        z: a.z,
        facing: a.mira * origen.lado,
        pose: poseDeGuion(a.pose, t),
        rapidez: rapidezDeGuion(a.pose) * ritmoDeGuion(guion, e.tick),
        visible: a.visible,
        ...(hueso ? { rayos: true, hueso } : {}),
      };
    };

  const encuadre = (): Encuadre => {
    const e = estado();
    const c = e.camara;
    const temblor = e.efectos.find((x) => x.tipo === 'temblor');
    return {
      pos: [mundoX(c.pos[0]), c.pos[1], c.pos[2]],
      mira: [mundoX(c.mira[0]), c.mira[1], c.mira[2]],
      k: c.rapidez,
      ...(temblor ? { temblor: 0.35 * (1 - temblor.progreso) } : {}),
    };
  };

  return (
    <>
      {Object.entries(actores).map(([id, ficha]) =>
        ficha ? (
          <Luchador
            key={id}
            ficha={ficha}
            clave={`guion-${id}`}
            leer={leer(id)}
            enMano={objetos.map((o) => (
              <PiezaUtileria
                key={o.id}
                {...o}
                estado={estado}
                guion={guion}
                mostrar={(u) => u.visible && u.mano === id}
              />
            ))}
          />
        ) : null,
      )}
      {objetos.map((o) => (
        <PiezaUtileria
          key={o.id}
          {...o}
          estado={estado}
          guion={guion}
          mostrar={(u) => u.visible && !u.mano}
          ubicar={(u, g) => g.position.set(mundoX(u.x), u.y, u.z)}
        />
      ))}
      <Camara encuadre={encuadre} />
    </>
  );
}

/** Un objeto de utilería: visible sólo donde corresponde (en una mano o suelto). */
function PiezaUtileria({
  id,
  tipo,
  estado,
  guion,
  mostrar,
  ubicar,
}: {
  id: string;
  tipo: string;
  estado: () => EstadoGuion;
  guion: Guion;
  mostrar: (u: EstadoUtileria) => boolean;
  ubicar?: (u: EstadoUtileria, g: Group) => void;
}) {
  const g = useRef<Group>(null);
  const [roto, setRoto] = useState(false);
  // Ticks visuales desde que se rompió: en cámara lenta los pedazos vuelan al 40%.
  const reloj = () => {
    const e = estado();
    const u = e.utileria.find((x) => x.id === id);
    if (!u?.roto) return 0;
    return tickVisual(guion, e.tick) - tickVisual(guion, e.tick - u.rotoTicks);
  };
  useFrame(() => {
    const u = estado().utileria.find((x) => x.id === id);
    if (!g.current) return;
    g.current.visible = !!u && mostrar(u);
    if (!u) return;
    if (ubicar) ubicar(u, g.current);
    if (u.roto !== roto) setRoto(u.roto);
  });
  return (
    <group ref={g} visible={false}>
      <ModeloUtileria tipo={tipo} roto={roto} rotoTicks={0} reloj={reloj} />
    </group>
  );
}
