/**
 * Las escenas 3D de cada pantalla: menú, entradas y pelea (la victoria está en
 * `EscenaVictoria.tsx`).
 */
import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group } from 'three';
import type { Ficha } from '../characters/ficha';
import { flatten, slide } from '../engine/depth';
import { Extras3d } from '../stages/comun/Extras3d';
import { Fondo, Frente } from '../stages/Decorado';
import type { FichaEscenario } from '../stages/fichaEscenario';
import type { FighterSnapshot, MatchState } from '../engine/types';
import { useAdentro } from '../ui/fichas';
import type { EquiposDeFichas } from '../ui/fichas';
import { vueloKO } from '../ui/impacto';
import { entradaDe, faseIntro, inicioDe } from '../ui/intro';
import { useGameStore } from '../ui/store';
import { Camara } from './Camara';
import type { Pivote } from './Camara';
import { Chispas } from './Chispas';
import { sonarEfecto } from '../audio/blips';
import { evaluarGuion, pasosEntre } from './guion/evaluar';
import type { InicioGuion } from './guion/evaluar';
import { Precarga } from './guion/Precarga';
import { ReproductorGuion } from './guion/ReproductorGuion';
import type { OrigenGuion } from './guion/ReproductorGuion';
import { tickGuionXray } from './guion/xray';
import { encuadrePelea, encuadrePelea3d } from './encuadres';
import type { Encuadre } from './encuadres';
import { giroDe, pisoEn, rumboDe } from './marco';
import { Luchador } from './Luchador';
import { Objetos, PorTirar } from './ObjetosTirables';
import type { Lectura } from './LuchadorBloques';
import { LuzDeCine } from './Luces';
import { poseDe, poseEscena, tiroDe } from './poses';
import { ALTO_AFUERA, ALTO_CONTRA_EL_BORDE, ALTO_RECORTE, Recorte } from './Recorte';
import { Rompibles } from './Rompibles';
import type { Corte } from './Recorte';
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

/**
 * Las entradas (`ficha.entrada`): primero la del jugador 1, después la del 2, espejada, y los dos en
 * su lugar para el cartel. El escenario ya está como en la pelea.
 */
export function EscenaIntro({
  p1,
  p2,
  escenario,
}: {
  p1: Ficha;
  p2: Ficha;
  escenario: FichaEscenario;
}) {
  const en3d = useGameStore((s) => s.flujo.estilo === '3d');
  const turno = useGameStore((s) => faseIntro(p1, p2, s.tickIntro).turno);
  const fase = () => faseIntro(p1, p2, useGameStore.getState().tickIntro);
  const { guion } = fase();
  const inicio = useMemo(() => inicioDe(turno), [turno]);
  const actores = useMemo(
    () => (turno === 2 ? { yo: p2, rival: p1 } : { yo: p1, rival: p2 }),
    [turno, p1, p2],
  );
  const origen = useMemo(
    (): OrigenGuion => ({ x: 0, lado: turno === 2 ? -1 : 1, espejo: true }),
    [turno],
  );
  const tick = () => {
    const f = fase();
    // El store ya pasó al siguiente y esta escena todavía no: se queda en el final.
    return f.turno === turno ? f.tick : guion.duracion;
  };
  return (
    <>
      <Sacudido>
        <Fondo ficha={escenario} escritoriosEnPie={false} produccionCaida />
        {/* En el cartel la cámara ya está donde va en la pelea: del otro lado del frente. */}
        <Mostrar si={turno !== 0}>
          <Frente
            id={escenario.id}
            puerta={() => evaluarGuion(guion, tick(), inicio, origen.lado).puerta}
          />
        </Mostrar>
        {en3d && (
          <Mostrar si={turno === 0} calentar>
            <Extras3d ficha={escenario} />
          </Mostrar>
        )}
      </Sacudido>
      <LuzDeCine />
      <Precarga guiones={[entradaDe(p1), entradaDe(p2)]} />
      <ReproductorGuion
        key={turno}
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

/** ¿El que está en ese lugar del equipo es el que pelea? */
const peleando = (m: MatchState, jugador: 1 | 2, lugar: number): boolean =>
  (m.teams?.[jugador - 1]?.active ?? 0) === lugar;

/** Ticks que tarda en irse de cuadro el que salió por un relevo. */
const TICKS_SALIDA = 34;

/** El modelo mira hacia +Z. */
const giroHacia = (v: { x: number; z: number }): number => Math.atan2(v.x, v.z);

/** Por equipos, el que no está peleando no se ve, salvo mientras se va: de un salto para atrás. */
function enElBanco(m: MatchState, jugador: 1 | 2, lugar: number, ficha: Ficha, t: number): Lectura {
  const sale = m.teams?.[jugador - 1]?.leaving;
  if (sale?.member !== lugar || sale.ticks > TICKS_SALIDA)
    return { ...quieto(0, 1, 'stand', t), visible: false };
  const s = jugador === 1 ? m.p1 : m.p2;
  const salto: FighterSnapshot = { ...s, state: 'jump', attackSlot: null, dash: null };
  const { depth } = sale;
  const atras = sale.ticks * 0.05;
  return {
    x: sale.x - (depth?.look.x ?? sale.facing) * atras,
    y: sale.ticks * 0.17,
    ...(depth ? { z: depth.z - depth.look.z * atras, rumbo: giroHacia(depth.look) } : {}),
    facing: sale.facing,
    pose: poseDe(salto, ficha, t),
    rapidez: 20,
    // En la cinemática del X-ray solo están los dos que la actúan.
    visible: !m.cinematic,
  };
}

/** Lo que tiran los especiales de un personaje, en su mano hasta que lo suelta. */
function porTirar(jugador: 1 | 2, ficha: Ficha, lugar = 0): ReactNode {
  const tipos = [ficha.especial, ...(ficha.especiales ?? [])].flatMap(
    (e) => e.proyectil?.tipo ?? [],
  );
  if (!tipos.length) return undefined;
  const cual = () => {
    const m = useGameStore.getState().partida?.match;
    const s = m && (jugador === 1 ? m.p1 : m.p2);
    if (!s || s.state !== 'attack' || !peleando(m, jugador, lugar)) return null;
    const tiro = tiroDe(s, ficha);
    return tiro && s.attackTick < tiro.datos.frames.startup ? tiro.tipo : null;
  };
  return <PorTirar tipos={tipos} cual={cual} />;
}

/** Con qué pega cada ranura, para la estela; `null` fuera de la fase activa. */
function extremidad(s: FighterSnapshot, ficha: Ficha): Lectura['estela'] {
  const slot = s.state === 'attack' ? s.attackSlot : null;
  if (!slot || slot === 'grab' || tiroDe(s, ficha)) return null;
  const { startup, active } = ficha.ataques[slot].frames;
  if (s.attackTick < startup - 2 || s.attackTick > startup + active + 2) return null;
  if (slot === 'punch_heavy') return 'lE';
  if (slot === 'punch_light' || slot === 'crouch_punch') return 'rE';
  if (slot === 'special' && ficha.especial.pose === 'embestida') return null;
  if (slot === 'special' && ficha.especial.pose === 'panzazo') return null;
  if (slot === 'special' && ficha.especial.pose === 'palma') return 'rE';
  return 'rK';
}

export function EscenaPelea({
  equipos,
  escenario,
}: {
  /** De cada lado, el que pelea o todo el equipo; uno contra uno son listas de uno. */
  equipos: EquiposDeFichas;
  escenario: FichaEscenario;
}) {
  const [a, b] = useAdentro();
  const p1 = equipos[0][a]!;
  const p2 = equipos[1][b]!;
  // S1: con `xray.guion`, mientras dura la cinemática la escena la actúa con el reproductor.
  const atacante = useGameStore((s) => s.partida?.match.cinematic?.attacker ?? 0);
  const fichaAtacante = atacante === 1 ? p1 : atacante === 2 ? p2 : null;
  const guionXray = fichaAtacante?.xray.guion;
  /** Desde cuándo está K.O. cada uno (reloj de la escena). */
  const caida = useRef<[number | null, number | null]>([null, null]);
  const en3d = useGameStore((s) => !!s.partida?.match.depth);
  const escena = useThree((s) => s.get);
  /** Alto del piso bajo cada uno: sube los escalones de a poco. */
  const suelo = useRef<[number, number]>([0, 0]);
  const leer =
    (jugador: 1 | 2, ficha: Ficha, lugar = 0) =>
    (t: number): Lectura => {
      const partida = useGameStore.getState().partida;
      const m = partida?.match;
      if (!partida || !m) return quieto(jugador === 1 ? -2 : 2, jugador === 1 ? 1 : -1, 'stand', t);
      if (!peleando(m, jugador, lugar)) return enElBanco(m, jugador, lugar, ficha, t);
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
        inicioCaida != null && !partida.koDeXray
          ? vueloKO(flatten(m), jugador, t - inicioCaida)
          : null;
      // Mientras dura la pausa, el que recibe tiembla (menos si bloqueó).
      const temblor = recibe
        ? Math.sin(t * 110) * (partida.impacto?.bloqueado ? 0.012 : 0.035) * (0.4 + pausa / 12)
        : 0;
      let donde: Pick<Lectura, 'x' | 'y' | 'z' | 'rumbo'> = {
        x: s.x + temblor + (vuelo?.dx ?? 0),
        y: s.y + (vuelo?.dy ?? 0),
      };
      if (m.depth && s.depth) {
        const { arena, axis } = m.depth;
        // El que sale volando se frena contra lo que haya.
        const p = { x: s.x, z: s.depth.z };
        if (vuelo) slide(arena, p, vuelo.dx * axis.x, vuelo.dx * axis.z);
        const i = jugador - 1;
        suelo.current[i]! += (pisoEn(escenario, p.x, p.z) - suelo.current[i]!) * 0.22;
        donde = {
          x: p.x + temblor * axis.x,
          y: donde.y + suelo.current[i]!,
          z: p.z + temblor * axis.z,
          rumbo: rumboDe(s),
        };
      }
      return {
        ...donde,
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
  /** Qué tan encima está el límite del lado de la cámara, de 0 a 1. */
  const borde = useRef(0);
  const pivote = (): Pivote | null => {
    const m = useGameStore.getState().partida?.match;
    if (!m?.depth) return null;
    const [z1, z2] = [m.p1.depth?.z ?? 0, m.p2.depth?.z ?? 0];
    return {
      x: (m.p1.x + m.p2.x) / 2,
      y: (pisoEn(escenario, m.p1.x, z1) + pisoEn(escenario, m.p2.x, z2)) / 2,
      z: (z1 + z2) / 2,
      giro: giroDe(m.depth.axis),
    };
  };
  const cortado = useRef<Corte | null>(null);
  const corte = (): Corte | null => {
    cortado.current = null;
    const m = useGameStore.getState().partida?.match;
    const p = pivote();
    if (!m?.depth || !p || (m.cinematic && guionXray)) return null;
    const { position } = escena().camera;
    const [dx, dz] = [position.x - p.x, position.z - p.z];
    const d = Math.hypot(dx, dz) || 1;
    const [nx, nz] = [dx / d, dz / d];
    const { xMin, xMax, zMin, zMax } = m.depth.arena;
    const hasta = (v: number, n: number, a: number, b: number) =>
      n > 1e-6 ? (b - v) / n : n < -1e-6 ? (a - v) / n : Infinity;
    const falta = Math.min(hasta(p.x, nx, xMin, xMax), hasta(p.z, nz, zMin, zMax));
    const cerca = Math.max(0, Math.min(1, (2.2 - falta) / 1.2));
    borde.current += (cerca - borde.current) * 0.1;
    // Con uno en el piso la cámara baja: lo de adelante, también.
    const bajo = m.phase === 'fighting' ? borde.current : 1;
    const alto = ALTO_RECORTE + (ALTO_CONTRA_EL_BORDE - ALTO_RECORTE) * bajo;
    cortado.current = { x: p.x, z: p.z, nx, nz, alto: p.y + alto };
    return cortado.current;
  };
  /** Se dibuja después de `corte`, así que lee el del mismo cuadro. */
  const corteDeAfuera = (): Corte | null =>
    cortado.current && { ...cortado.current, alto: ALTO_AFUERA };
  const encuadre = (): Encuadre => {
    const partida = useGameStore.getState().partida;
    const m = partida?.match;
    // Con el cartel del round la cámara ya está puesta en su lugar, sin barrido (issue #33).
    if (m?.depth) {
      const e = encuadrePelea3d(m, partida?.koDeXray, borde.current);
      return partida && partida.espera > 0 ? { ...e, k: 40 } : e;
    }
    if (partida && m && partida.espera > 0) return { ...encuadrePelea(m), k: 40 };
    return m ? encuadrePelea(m, partida?.koDeXray) : { pos: [0, 1.65, 6], mira: [0, 1.2, 0], k: 3 };
  };
  return (
    <>
      <Sacudido>
        {en3d ? (
          <Rompibles ficha={escenario}>
            <Recorte cual={corte}>
              <Fondo ficha={escenario} escritoriosEnPie={false} produccionCaida />
              <Mostrar si={!guionXray}>
                <Extras3d ficha={escenario} />
              </Mostrar>
            </Recorte>
            <Recorte cual={corteDeAfuera}>
              <Frente id={escenario.id} />
            </Recorte>
          </Rompibles>
        ) : (
          <>
            <Fondo ficha={escenario} escritoriosEnPie={false} produccionCaida />
            <Mostrar si={!!guionXray} calentar>
              <Frente id={escenario.id} />
            </Mostrar>
          </>
        )}
      </Sacudido>
      {([1, 2] as const).map((jugador) =>
        equipos[jugador - 1]!.map((ficha, i) => (
          <Luchador
            key={`p${jugador}-${i}`}
            ficha={ficha}
            // Cada uno con sus materiales: en un equipo se puede repetir el personaje.
            clave={i === 0 ? `p${jugador}` : `p${jugador}-${i}`}
            leer={leer(jugador, ficha, i)}
            enMano={porTirar(jugador, ficha, i)}
          />
        )),
      )}
      <Mostrar si={!guionXray}>
        <Objetos escenario={escenario} />
      </Mostrar>
      <Chispas escenario={escenario} />
      <Precarga guiones={equipos.flat().map((f) => f.xray.guion)} />
      {guionXray && fichaAtacante ? (
        <XrayActuado
          key={atacante}
          guion={guionXray}
          yo={fichaAtacante}
          rival={atacante === 1 ? p2 : p1}
          atacante={atacante as 1 | 2}
        />
      ) : (
        <Camara encuadre={encuadre} pivote={pivote} />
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
    const partida = useGameStore.getState().partida?.match;
    const m = partida && flatten(partida);
    const a = atacante === 1 ? m?.p1 : m?.p2;
    const b = atacante === 1 ? m?.p2 : m?.p1;
    // Desde la 3D la cinemática se arma en el medio y mirando de frente, donde está compuesta.
    const centro = m?.depth ? (m.p1.x + m.p2.x) / 2 : 0;
    const xa = (a?.x ?? 0) - centro;
    const xb = (b?.x ?? 1.2) - centro;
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
