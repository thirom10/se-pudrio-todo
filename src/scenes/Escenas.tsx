/**
 * Las escenas 3D de cada pantalla: menú, cinemática de la oficina y pelea (la victoria está en
 * `EscenaVictoria.tsx`).
 */
import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group } from 'three';
import type { Ficha } from '../characters/ficha';
import { Fondo, Frente } from '../stages/Decorado';
import type { FichaEscenario } from '../stages/fichaEscenario';
import type { FighterSnapshot } from '../engine/types';
import { vueloKO } from '../ui/impacto';
import { armarGuion, lineaEn } from '../ui/intro';
import { useGameStore } from '../ui/store';
import { Camara } from './Camara';
import { Chispas } from './Chispas';
import { sonarEfecto } from '../audio/blips';
import { pasosEntre } from './guion/evaluar';
import type { InicioGuion } from './guion/evaluar';
import { Precarga } from './guion/Precarga';
import { ReproductorGuion } from './guion/ReproductorGuion';
import type { OrigenGuion } from './guion/ReproductorGuion';
import { tickGuionXray } from './guion/xray';
import { encuadrePelea } from './encuadres';
import type { Encuadre } from './encuadres';
import { Luchador } from './Luchador';
import { Objetos } from './ObjetosTirables';
import type { Lectura } from './LuchadorBloques';
import { LuzDeCine } from './Luces';
import { poseDe, poseEscena } from './poses';
import { Sacudido } from './Sacudido';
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
  // En pantallas anchas el panel va a la izquierda (`app.css`) y los personajes a la derecha.
  const corrida = useThree((s) => (s.size.width >= 900 ? -0.95 : 0));
  return (
    <>
      <Fondo ficha={escenario} escritoriosEnPie produccionCaida={false} />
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
        encuadre={(t) => ({
          pos: [corrida + Math.sin(t * 0.2) * 0.5, 1.5, corrida ? 5.4 : 4.7],
          mira: [corrida, 1.15, 1.35],
          k: 2,
        })}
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
    // Cortes en vez de barridos: así la cámara nunca atraviesa los escritorios (#33, #34).
    if (!linea || linea.hablante === 0) return { pos: [0, 1.65, 5], mira: [0, 1.2, 0], k: 60 };
    const x = linea.hablante === 1 ? -2.33 : 2.33;
    const avance = (s - linea.desde) * 0.06;
    return {
      pos: [x * (0.36 + avance * 0.2), 1.62, 2.15 - avance],
      mira: [x * 0.96, 1.22, 0],
      k: 60,
    };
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
  return <Fondo ficha={escenario} escritoriosEnPie={fase < 2} produccionCaida={fase >= 1} />;
}

/** Con qué pega cada ranura, para la estela; `null` fuera de la fase activa. */
function extremidad(s: FighterSnapshot, ficha: Ficha): Lectura['estela'] {
  const slot = s.state === 'attack' ? s.attackSlot : null;
  if (!slot || slot === 'grab' || s.specialId === 'botella') return null;
  const { startup, active } = ficha.ataques[slot].frames;
  if (s.attackTick < startup - 2 || s.attackTick > startup + active + 2) return null;
  if (slot === 'punch_heavy') return 'lE';
  if (slot === 'punch_light' || slot === 'crouch_punch') return 'rE';
  if (slot === 'special' && ficha.especial.pose === 'embestida') return null;
  if (slot === 'special' && ficha.especial.pose === 'palma') return 'rE';
  return 'rK';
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
  // S1: con `xray.guion`, mientras dura la cinemática la escena la actúa con el reproductor.
  const atacante = useGameStore((s) => s.partida?.match.cinematic?.attacker ?? 0);
  const fichaAtacante = atacante === 1 ? p1 : atacante === 2 ? p2 : null;
  const guionXray = fichaAtacante?.xray.guion;
  /** Desde cuándo está K.O. cada uno (reloj de la escena). */
  const caida = useRef<[number | null, number | null]>([null, null]);
  const leer =
    (jugador: 1 | 2, ficha: Ficha) =>
    (t: number): Lectura => {
      const partida = useGameStore.getState().partida;
      const m = partida?.match;
      if (!partida || !m) return quieto(jugador === 1 ? -2 : 2, jugador === 1 ? 1 : -1, 'stand', t);
      const s = jugador === 1 ? m.p1 : m.p2;
      const cin = m.cinematic;
      const ganó = m.phase !== 'fighting' && m.winner === jugador && s.state !== 'ko';
      const impacto = partida.impactos?.[jugador - 1];
      const pausa = partida.pausa ?? 0;
      const recibe = pausa > 0 && partida.impacto?.blanco === jugador;
      // K.O.: sale volando recién cuando termina la pausa del golpe.
      const fuera = m.phase !== 'fighting' && (s.state === 'ko' || s.health <= 0);
      if (!fuera) caida.current[jugador - 1] = null;
      else if (pausa === 0) caida.current[jugador - 1] ??= t;
      const inicioCaida = caida.current[jugador - 1];
      // Si lo dejó K.O. un X-ray ya está tirado en el piso: no sale volando.
      const vuelo =
        inicioCaida != null && !partida.koDeXray ? vueloKO(m, jugador, t - inicioCaida) : null;
      // Mientras dura la pausa, el que recibe tiembla (menos si bloqueó).
      const temblor = recibe
        ? Math.sin(t * 110) * (partida.impacto?.bloqueado ? 0.012 : 0.035) * (0.4 + pausa / 12)
        : 0;
      return {
        x: s.x + temblor + (vuelo?.dx ?? 0),
        y: s.y + (vuelo?.dy ?? 0),
        facing: s.facing,
        pose:
          guionXray && cin && cin.attacker !== jugador
            ? // Oculto mientras lo actúa el guion: ya acostado para cuando vuelva.
              poseEscena('ko', t)
            : ganó && m.phase === 'match_over'
              ? poseEscena('win', t)
              : poseDe(s, ficha, t, impacto?.zona),
        destello: recibe && !partida.impacto?.bloqueado ? Math.min(1, pausa / 5) : 0,
        estela: extremidad(s, ficha),
        rapidez:
          s.state === 'attack' || s.getupKind === 'roll' || s.grabbed
            ? 40
            : s.state === 'ko' || s.state === 'knockdown'
              ? 9
              : s.state === 'hit'
                ? 38
                : 14,
        rayos: !!cin && cin.attacker !== jugador,
        visible: !guionXray,
      };
    };
  const encuadre = (): Encuadre => {
    const partida = useGameStore.getState().partida;
    const m = partida?.match;
    // Con el cartel del round la cámara ya está puesta en su lugar, sin barrido (issue #33).
    if (partida && m && partida.espera > 0) return { ...encuadrePelea(m), k: 40 };
    return m ? encuadrePelea(m, partida?.koDeXray) : { pos: [0, 1.65, 6], mira: [0, 1.2, 0], k: 3 };
  };
  return (
    <>
      <Sacudido>
        <Fondo ficha={escenario} escritoriosEnPie={false} produccionCaida />
        <Mostrar si={!!guionXray} calentar>
          <Frente id={escenario.id} />
        </Mostrar>
      </Sacudido>
      <Luchador ficha={p1} clave="p1" leer={leer(1, p1)} />
      <Luchador ficha={p2} clave="p2" leer={leer(2, p2)} />
      <Mostrar si={!guionXray}>
        <Objetos />
      </Mostrar>
      <Chispas />
      <Precarga guiones={[p1.xray.guion, p2.xray.guion]} />
      {guionXray && fichaAtacante ? (
        <XrayActuado
          key={atacante}
          guion={guionXray}
          yo={fichaAtacante}
          rival={atacante === 1 ? p2 : p1}
          atacante={atacante as 1 | 2}
        />
      ) : (
        <Camara encuadre={encuadre} />
      )}
    </>
  );
}

/** Muestra u oculta sin desmontar. `calentar` lo dibuja al principio, para que después no trabe. */
function Mostrar({
  si,
  calentar = false,
  children,
}: {
  si: boolean;
  calentar?: boolean;
  children: ReactNode;
}) {
  const g = useRef<Group>(null);
  const cuadros = useRef(0);
  useFrame(() => {
    if (cuadros.current < 4) cuadros.current++;
    if (g.current) g.current.visible = si || (calentar && cuadros.current < 4);
  });
  return <group ref={g}>{children}</group>;
}

/** Lo más lejos del medio que se arma la cinemática: que entren los dos y no choque con nada. */
const CENTRO_XRAY = 2.2;

/**
 * La cinemática de X-ray actuada (issue #30): el guion del atacante, con el reloj del motor
 * (`cinematic.tick`, 1 a 1 con el guion) y los dos luchadores donde quedaron congelados.
 */
function XrayActuado({
  guion,
  yo,
  rival,
  atacante,
}: {
  guion: NonNullable<Ficha['xray']['guion']>;
  yo: Ficha;
  rival: Ficha;
  atacante: 1 | 2;
}) {
  // La pelea queda congelada durante la cinemática: el origen se lee una sola vez.
  const [{ origen, inicio }] = useState(() => {
    const m = useGameStore.getState().partida?.match;
    const a = atacante === 1 ? m?.p1 : m?.p2;
    const b = atacante === 1 ? m?.p2 : m?.p1;
    const xa = a?.x ?? 0;
    const xb = b?.x ?? 1.2;
    const lado: 1 | -1 = xb === xa ? ((a?.facing ?? 1) >= 0 ? 1 : -1) : xb > xa ? 1 : -1;
    // La escena entra con un corte, así que se puede correr hacia el medio de la oficina.
    const medio = xa + lado * 0.8;
    const corrido = Math.max(-CENTRO_XRAY, Math.min(CENTRO_XRAY, medio)) - medio;
    const o: OrigenGuion = { x: xa + corrido, lado };
    const i: InicioGuion = {
      yo: { pose: 'stand' },
      rival: { x: Math.min(2.5, Math.max(0.8, Math.abs(xb - xa))), pose: 'stand', mira: -1 },
    };
    return { origen: o, inicio: i };
  });
  const actores = useMemo(() => ({ yo, rival }), [yo, rival]);
  const tick = () => {
    const c = useGameStore.getState().partida?.match.cinematic;
    return c ? tickGuionXray(c) : guion.duracion;
  };
  // Sonidos de los pasos, una sola vez cada uno.
  const visto = useRef(-1);
  useFrame(() => {
    const t = tick();
    if (t <= visto.current) return;
    for (const p of pasosEntre(guion, visto.current, t)) if (p.sonido) sonarEfecto(p.sonido);
    visto.current = t;
  });
  return (
    <>
      <LuzDeCine />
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
