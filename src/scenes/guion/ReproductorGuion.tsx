/**
 * Reproduce un `Guion` en la escena 3D: dibuja a los actores (luchadores de bloques, Esmeralda
 * incluida), la utilería y mueve la cámara según `evaluarGuion`. No lleva reloj propio: lee el
 * tick con `tick()` (la victoria lo saca del store; el X-ray puede sacarlo del motor).
 *
 * El guion está en coordenadas locales (+x hacia el rival); `origen` lo ubica en la pelea.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { ActorGuion, AgarreGuion, Ficha, Guion, UtileriaGuion } from '../../characters/ficha';
import type { FichaEscenario } from '../../stages/fichaEscenario';
import { Camara } from '../Camara';
import type { Encuadre } from '../encuadres';
import { Luchador } from '../Luchador';
import type { Lectura } from '../LuchadorBloques';
import { caidaDeGuion, poseDeGuion, rapidezDeGuion } from '../poses';
import { Edad } from './aparicion';
import { evaluarGuion, ritmoDeGuion } from './evaluar';
import type { EstadoGuion, EstadoUtileria, InicioGuion } from './evaluar';
import { leerSismo, ponerSismo, sismoDe } from '../sismo';
import type { Sismo } from '../sismo';
import { Impactos } from './Impactos';
import { Onda } from './Onda';
import { ModeloUtileria } from './utileria';
import { rayosDe, tickVisual } from './xray';

export interface OrigenGuion {
  /** X del mundo donde está `yo` al empezar. */
  x: number;
  /** 1 si el rival está a la derecha de `yo` (+X del mundo), -1 si está a la izquierda. */
  lado: 1 | -1;
  /**
   * Con `lado` -1, espeja también los giros (izquierda por derecha). Sin esto la escena se da vuelta
   * entera, que es lo que quieren los X-ray (`lat`); las entradas usan la puerta, que está fija.
   */
  espejo?: boolean;
}

interface Props {
  guion: Guion;
  /** Ficha de cada actor: `yo`, `rival` y los invitados por id. */
  actores: Readonly<Record<ActorGuion, Ficha | undefined>>;
  origen: OrigenGuion;
  inicio?: InicioGuion;
  /** Tick actual del guion (60/s). */
  tick: () => number;
  /** Escalón del piso, si el escenario tiene uno (`FichaEscenario.cordon`). */
  cordon?: FichaEscenario['cordon'];
}

/** Cómo puede tener un actor un objeto: en el puño, colgando de él, entre las dos manos... */
type Agarre = 'puno' | 'cuelga' | Exclude<AgarreGuion, 'derecha'>;
const agarreDe = (u: Pick<UtileriaGuion, 'agarre' | 'cuelga'>): Agarre =>
  u.agarre && u.agarre !== 'derecha' ? u.agarre : u.cuelga ? 'cuelga' : 'puno';

/** Los que se dibujan con los dedos alrededor: el puño del luchador se esconde. */
const CON_DEDOS: readonly string[] = ['botella', 'lata'];

interface Objeto {
  id: string;
  tipo: string;
  /** Quiénes lo llegan a tener y cómo (sólo ahí hace falta dibujarlo). */
  manos: readonly (readonly [ActorGuion, Agarre])[];
}

/** Utilería del guion con su tipo (el del primer paso que lo nombra) y quién la agarra. */
function utileriaDe(guion: Guion): Objeto[] {
  const vistos = new Map<string, { tipo: string; manos: Map<string, [ActorGuion, Agarre]> }>();
  for (const p of guion.pasos) {
    const u = p.utileria;
    if (!u) continue;
    const o = vistos.get(u.id) ?? { tipo: 'caja', manos: new Map() };
    if (u.tipo && o.tipo === 'caja') o.tipo = u.tipo;
    vistos.set(u.id, o);
    if (u.accion !== 'mano' && (u.accion !== 'aparecer' || u.en)) continue;
    const agarre = agarreDe(u);
    const quien = u.de ?? p.actor ?? 'yo';
    o.manos.set(`${quien}|${agarre}`, [quien, agarre]);
  }
  return [...vistos].map(([id, { tipo, manos }]) => ({ id, tipo, manos: [...manos.values()] }));
}

export function ReproductorGuion({ guion, actores, origen, inicio, tick, cordon }: Props) {
  const cache = useRef<{ tick: number; estado: EstadoGuion } | null>(null);
  const estado = (): EstadoGuion => {
    const t = tick();
    if (cache.current?.tick !== t) {
      cache.current = { tick: t, estado: evaluarGuion(guion, t, inicio, origen.lado) };
    }
    return cache.current.estado;
  };
  const objetos = useMemo(() => utileriaDe(guion), [guion]);
  const agarrables = useMemo(
    () => new Set(objetos.filter((o) => CON_DEDOS.includes(o.tipo)).map((o) => o.id)),
    [objetos],
  );
  /** Segundos de escena, frenados por la cámara lenta: mueven las poses. */
  const reloj = useRef(0);
  const mundoX = (x: number) => origen.x + origen.lado * x;
  const reves = origen.espejo ? origen.lado : 1;
  /** Altura del piso en `z`: sube o baja el cordón en un paso. */
  const piso = (z: number) =>
    cordon ? cordon.alto * Math.min(1, Math.max(0, (z - cordon.z) / 0.3 + 0.5)) : 0;

  const leer = (id: ActorGuion) => (): Lectura => {
    const e = estado();
    const a = e.actores[id];
    if (!a)
      return { x: 0, y: 0, facing: 0, pose: poseDeGuion('stand', reloj.current), visible: false };
    // S3: el que recibe un `golpe` se ve en rayos X con el hueso golpeado en rojo.
    const hueso = rayosDe(e, id);
    const ritmo = ritmoDeGuion(guion, e.tick);
    return {
      x: mundoX(a.x),
      y: a.y,
      z: a.z,
      facing: a.mira * origen.lado,
      giro: a.giro * reves,
      vuelco: a.vuelco,
      tizne: a.tizne,
      pose: poseDeGuion(a.pose, reloj.current),
      agarra: e.utileria.some((u) => agarrables.has(u.id) && u.visible && u.mano === id),
      rapidez: rapidezDeGuion(a.pose) * ritmo,
      caida: caidaDeGuion(a.pose) * ritmo,
      visible: a.visible,
      ...(hueso ? { rayos: true, hueso } : {}),
    };
  };

  // Onda expansiva: manda el golpe que más está sacudiendo ahora.
  useFrame(() => {
    const e = estado();
    const ahora = tickVisual(guion, e.tick);
    let mayor: Sismo | null = null;
    for (const i of e.impactos) {
      const [x, y, z] = i.pos;
      const s = sismoDe(i.onda, [mundoX(x), y, z], ahora - tickVisual(guion, i.desde));
      if (s && (!mayor || s.fuerza >= mayor.fuerza)) mayor = s;
    }
    ponerSismo(mayor);
  });
  useEffect(() => () => ponerSismo(null), []);

  // En cámara lenta también caminan y respiran más lento.
  useFrame((_, dt) => {
    reloj.current += Math.min(dt, 0.1) * ritmoDeGuion(guion, estado().tick);
  });

  const encuadre = (): Encuadre => {
    const e = estado();
    const c = e.camara;
    const pedido = e.efectos.find((x) => x.tipo === 'temblor');
    const temblor = Math.max(
      pedido ? 0.35 * (1 - pedido.progreso) : 0,
      Math.min(0.55, leerSismo().fuerza * 0.42),
    );
    return {
      pos: [mundoX(c.pos[0]), c.pos[1], c.pos[2]],
      mira: [mundoX(c.mira[0]), c.mira[1], c.mira[2]],
      k: c.rapidez,
      ...(c.fov ? { fov: c.fov } : {}),
      ...(c.inclina ? { inclina: c.inclina } : {}),
      ...(temblor > 0.01 ? { temblor } : {}),
    };
  };

  /** Los objetos que este actor llega a tener agarrados así; `undefined` si ninguno. */
  const agarrados = (id: ActorGuion, como: Agarre) => {
    const suyos = objetos.filter((o) => o.manos.some(([q, a]) => q === id && a === como));
    if (!suyos.length) return undefined;
    return suyos.map((o) => (
      <PiezaUtileria
        key={o.id}
        objeto={o}
        estado={estado}
        guion={guion}
        colores={actores.yo?.colores}
        mostrar={(u) => u.visible && u.mano === id && agarreDe(u) === como}
        enMano={como === 'puno'}
        ubicar={(u, g) => g.rotation.set(u.giro, 0, 0)}
      />
    ));
  };

  return (
    <>
      {Object.entries(actores).map(([id, ficha]) =>
        ficha ? (
          <Parado key={id} altura={() => piso(estado().actores[id]?.z ?? 0)}>
            <Luchador
              ficha={ficha}
              clave={`guion-${id}`}
              leer={leer(id)}
              enMano={agarrados(id, 'puno')}
              entreManos={agarrados(id, 'ambas')}
              colgando={agarrados(id, 'cuelga')}
              enBoca={agarrados(id, 'boca')}
              enCabeza={agarrados(id, 'cabeza')}
              montura={agarrados(id, 'montura')}
            />
          </Parado>
        ) : null,
      )}
      {objetos.map((o) => (
        <PiezaUtileria
          key={o.id}
          objeto={o}
          suelta
          estado={estado}
          guion={guion}
          colores={actores.yo?.colores}
          mostrar={(u) => u.visible && !u.mano}
          ubicar={(u, g) => {
            g.position.set(mundoX(u.x), u.y + piso(u.z), u.z);
            // De frente a donde mira `yo`; roto, los pedazos arrancan derechos.
            const rumbo = (origen.lado * Math.PI) / 2 + u.rumbo * reves;
            g.rotation.set(u.roto ? 0 : u.giro, rumbo, 0, 'YXZ');
          }}
        />
      ))}
      <Impactos
        leer={() => {
          const e = estado();
          const ahora = tickVisual(guion, e.tick);
          return { impactos: e.impactos, hace: (desde) => ahora - tickVisual(guion, desde) };
        }}
        aMundo={([x, y, z]) => [mundoX(x), y, z]}
      />
      <Onda />
      <Camara encuadre={encuadre} />
    </>
  );
}

/** Sube o baja a un actor con el piso donde está parado. */
function Parado({ altura, children }: { altura: () => number; children: ReactNode }) {
  const g = useRef<Group>(null);
  useFrame(() => {
    if (g.current) g.current.position.y = altura();
  });
  return <group ref={g}>{children}</group>;
}

/** Un objeto de utilería: visible sólo donde corresponde (en una mano o suelto). */
function PiezaUtileria({
  objeto: { id, tipo },
  estado,
  guion,
  colores,
  mostrar,
  ubicar,
  suelta = false,
  enMano = false,
}: {
  objeto: Objeto;
  estado: () => EstadoGuion;
  guion: Guion;
  colores: Ficha['colores'] | undefined;
  mostrar: (u: EstadoUtileria) => boolean;
  ubicar: (u: EstadoUtileria, g: Group) => void;
  /** No la tiene nadie: es la única que se rompe. */
  suelta?: boolean;
  enMano?: boolean;
}) {
  const g = useRef<Group>(null);
  const [roto, setRoto] = useState(false);
  // Ticks visuales desde que se rompió: en cámara lenta los pedazos vuelan al 40%.
  const desdeQueSeRompio = () => {
    const e = estado();
    const u = e.utileria.find((x) => x.id === id);
    if (!u?.roto) return 0;
    return tickVisual(guion, e.tick) - tickVisual(guion, e.tick - u.rotoTicks);
  };
  const altura = () => g.current?.position.y ?? 0;
  const edad = () => {
    const e = estado();
    const u = e.utileria.find((x) => x.id === id);
    return u ? (tickVisual(guion, e.tick) - tickVisual(guion, u.desde)) / 60 : 0;
  };
  useFrame(() => {
    const u = estado().utileria.find((x) => x.id === id);
    if (!g.current) return;
    g.current.visible = !!u && mostrar(u);
    if (!u) return;
    ubicar(u, g.current);
    if (suelta && u.roto !== roto) setRoto(u.roto);
  });
  return (
    <group ref={g} visible={false}>
      <Edad.Provider value={edad}>
        <ModeloUtileria
          tipo={tipo}
          roto={roto}
          reloj={desdeQueSeRompio}
          altura={altura}
          colores={colores}
          enMano={enMano}
        />
      </Edad.Provider>
    </group>
  );
}
