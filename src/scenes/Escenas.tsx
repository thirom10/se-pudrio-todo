/**
 * Las escenas 3D de cada pantalla: menú, cinemática de la oficina, pelea y final.
 */
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Ficha } from '../characters/ficha';
import { obtenerPersonaje } from '../characters/registro';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { armarGuion, lineaEn } from '../ui/intro';
import { useGameStore } from '../ui/store';
import { Camara } from './Camara';
import { Chispas } from './Chispas';
import { encuadrePelea } from './encuadres';
import type { Encuadre } from './encuadres';
import { Luchador } from './Luchador';
import { Objetos } from './ObjetosTirables';
import type { Lectura } from './LuchadorBloques';
import { Oficina } from './Oficina';
import { poseDe, poseEscena } from './poses';
import type { PoseEscena } from './poses';

const quieto = (x: number, facing: number, pose: PoseEscena, t: number, z = 0): Lectura => ({
  x,
  y: 0,
  z,
  facing,
  pose: poseEscena(pose, t),
});

export function EscenaMenu({
  fichas,
  escenario,
}: {
  fichas: readonly Ficha[];
  escenario: FichaEscenario;
}) {
  return (
    <>
      <Oficina ficha={escenario} escritoriosEnPie produccionCaida={false} />
      {fichas.map((f, i) => {
        const x = (i - (fichas.length - 1) / 2) * 1.6;
        return (
          <Luchador
            key={f.id}
            ficha={f}
            leer={(t) => quieto(x, 0, i % 2 ? 'win' : 'stand', t, 1.35)}
          />
        );
      })}
      <Camara
        encuadre={(t) => ({ pos: [Math.sin(t * 0.2) * 0.8, 1.6, 4.6], mira: [0, 1.2, 1.35], k: 2 })}
      />
    </>
  );
}

/** Segundos desde que arrancó la intro (lo marca el store al elegir personaje). */
const segundosIntro = () => (performance.now() - useGameStore.getState().introDesde) / 1000;

export function EscenaIntro({
  p1,
  p2,
  escenario,
}: {
  p1: Ficha;
  p2: Ficha;
  escenario: FichaEscenario;
}) {
  const guion = useMemo(() => armarGuion(p1, p2), [p1, p2]);
  const vuelo = guion.lineas[Math.max(0, guion.lineas.length - 3)]?.desde ?? 0;
  const cierre = guion.lineas[guion.lineas.length - 1]?.desde ?? 0;

  const leer =
    (jugador: 1 | 2) =>
    (t: number): Lectura => {
      const s = segundosIntro();
      const lado = jugador === 1 ? -1 : 1;
      const spawn = jugador === 1 ? escenario.spawnP1.x : escenario.spawnP2.x;
      const linea = lineaEn(guion, s);
      const habló = guion.lineas.some((l) => l.hablante === jugador && l.desde <= s);
      const habla = linea?.hablante === jugador;
      const indice = linea ? guion.lineas.indexOf(linea) : -1;
      if (s >= cierre) {
        const k = Math.min(1, (s - cierre) / 0.8);
        const x = lado * 2.33 + (spawn - lado * 2.33) * k;
        return { x, y: 0, facing: -lado, pose: poseEscena(k < 1 ? 'stroll' : 'stand', t) };
      }
      const pose: PoseEscena = habla
        ? indice < 2
          ? 'sit'
          : indice % 2
            ? 'shout'
            : 'point'
        : habló
          ? 'stand'
          : 'sit';
      return { x: lado * 2.33, y: 0, facing: -lado, pose: poseEscena(pose, t), rapidez: 10 };
    };

  const encuadre = (): Encuadre => {
    const s = segundosIntro();
    if (s < guion.apertura) {
      const k = s / guion.apertura;
      return { pos: [0, 2.5 - k * 0.4, 5.6 - k * 1.3], mira: [0, 0.95, 0], k: 3 };
    }
    const linea = lineaEn(guion, s);
    if (!linea || linea.hablante === 0) return { pos: [0, 1.55, 4.4], mira: [0, 1.15, 0], k: 2 };
    const x = linea.hablante === 1 ? -2.33 : 2.33;
    return { pos: [x * 0.32, 1.45, 1.4], mira: [x, 1.25, 0], k: 3 };
  };

  return (
    <>
      <OficinaIntro escenario={escenario} vuelo={vuelo} apertura={guion.apertura} />
      <Luchador ficha={p1} leer={leer(1)} />
      <Luchador ficha={p2} leer={leer(2)} />
      <Camara encuadre={encuadre} />
    </>
  );
}

/**
 * Oficina de la intro: primero el código en las pantallas, después "BUILD FAILED" y con las dos
 * últimas frases vuelan los escritorios del medio (como en el prototipo).
 */
function OficinaIntro({
  escenario,
  vuelo,
  apertura,
}: {
  escenario: FichaEscenario;
  vuelo: number;
  apertura: number;
}) {
  const [fase, setFase] = useState(0);
  useFrame(() => {
    const s = segundosIntro();
    const nueva = s < apertura ? 0 : s < vuelo ? 1 : 2;
    if (nueva !== fase) setFase(nueva);
  });
  return <Oficina ficha={escenario} escritoriosEnPie={fase < 2} produccionCaida={fase >= 1} />;
}

export function EscenaPelea({
  p1,
  p2,
  escenario,
}: {
  p1: Ficha;
  p2: Ficha;
  escenario: FichaEscenario;
}) {
  const leer =
    (jugador: 1 | 2, ficha: Ficha) =>
    (t: number): Lectura => {
      const m = useGameStore.getState().partida?.match;
      if (!m) return quieto(jugador === 1 ? -2 : 2, jugador === 1 ? 1 : -1, 'stand', t);
      const s = jugador === 1 ? m.p1 : m.p2;
      const cin = m.cinematic;
      const ganó = m.phase !== 'fighting' && m.winner === jugador && s.state !== 'ko';
      return {
        x: s.x,
        y: s.y,
        facing: s.facing,
        pose: ganó && m.phase === 'match_over' ? poseEscena('win', t) : poseDe(s, ficha, t),
        rapidez:
          s.state === 'attack' || s.getupKind === 'roll' || s.grabbed
            ? 30
            : s.state === 'ko' || s.state === 'knockdown'
              ? 7
              : 14,
        rayos: !!cin && cin.attacker !== jugador,
      };
    };
  const encuadre = (): Encuadre => {
    const m = useGameStore.getState().partida?.match;
    return m ? encuadrePelea(m) : { pos: [0, 1.65, 6], mira: [0, 1.2, 0], k: 3 };
  };
  return (
    <>
      <Oficina ficha={escenario} escritoriosEnPie={false} produccionCaida />
      <Luchador ficha={p1} leer={leer(1, p1)} />
      <Luchador ficha={p2} leer={leer(2, p2)} />
      <Objetos />
      <Chispas />
      <Camara encuadre={encuadre} />
    </>
  );
}

/** Final del ganador: festeja y, si su final trae a alguien (Esmeralda), llega y se abrazan. */
export function EscenaFinal({
  ganador,
  perdedor,
  escenario,
}: {
  ganador: Ficha;
  perdedor: Ficha | undefined;
  escenario: FichaEscenario;
}) {
  const desde = useRef<number | null>(null);
  const invitados = (ganador.final.personajes ?? [])
    .map((id) => obtenerPersonaje(id))
    .filter((f): f is Ficha => !!f);
  const reloj = (t: number) => {
    if (desde.current === null) desde.current = t;
    return t - desde.current;
  };
  return (
    <>
      <Oficina ficha={escenario} escritoriosEnPie={false} produccionCaida />
      <Luchador
        ficha={ganador}
        leer={(t) => {
          const s = reloj(t);
          if (invitados.length === 0 || s < 2.5)
            return quieto(0, s < 2.5 ? 0 : 1, s < 2.5 ? 'win' : 'stand', t);
          return quieto(0, -1, s > 5 ? 'hug' : 'stand', t);
        }}
      />
      {perdedor && <Luchador ficha={perdedor} leer={(t) => quieto(1.6, -1, 'ko', t)} />}
      {invitados.map((f, i) => (
        <Luchador
          key={f.id}
          ficha={f}
          leer={(t) => {
            const s = reloj(t);
            const llegada = -0.58 - i * 0.6;
            const x = s < 2.5 ? -6 : Math.min(llegada, -6 + (s - 2.5) * 2.2);
            const pose: PoseEscena = x < llegada ? 'stroll' : s > 5 ? 'hug' : 'wave';
            return { ...quieto(x, 1, pose, t), visible: s >= 2.5 };
          }}
        />
      ))}
      <Camara
        encuadre={(t) => {
          const s = reloj(t);
          return s < 2.5
            ? { pos: [1.2, 1.65, 2.6], mira: [0, 1.3, 0], k: 2.5 }
            : { pos: [-0.4, 1.6, 4.2], mira: [-0.6, 1.2, 0], k: 1.6 };
        }}
      />
    </>
  );
}
