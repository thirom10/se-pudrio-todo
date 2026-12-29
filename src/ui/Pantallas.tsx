/**
 * Pantallas 2D sobre el Canvas: intro (subtítulos) y pausa. El menú está en `MenuPrincipal.tsx`, el
 * selector en `Selector.tsx` y la victoria en `Victoria.tsx`.
 */
import { useEffect } from 'react';
import { sonarEfecto } from '../audio/blips';
import { reproducirVoz } from '../audio/voces';
import { BotonDeCelular } from '../celulares/PanelDeCelulares';
import type { Ficha } from '../characters/ficha';
import { evaluarGuion, pasosEntre, ritmoDeGuion } from '../scenes/guion/evaluar';
import { Ayuda, AyudaDeADos } from './Ayuda';
import { NOMBRE_DIFICULTAD } from './flujo';
import { PanelMovimientos } from './PanelMovimientos';
import { NOMBRE_MUNECO } from './practica';
import { faseIntro } from './intro';
import { nombreElegir } from './mandos';
import { useMandos } from './useMandos';
import { useGameStore } from './store';
import { esOnline } from './useSeleccion';
import { Radio } from './Radio';

/** Subtítulos, sonidos y reloj de las entradas; termina sola o con Enter / Espacio / Esc. */
export function Intro({
  p1,
  p2,
  hayPuerta = true,
}: {
  p1: Ficha;
  p2: Ficha;
  /** Si el escenario no tiene puerta, los pasos que la mueven no suenan. */
  hayPuerta?: boolean;
}) {
  const despachar = useGameStore((s) => s.despachar);
  const tick = useGameStore((s) => s.tickIntro);
  const mando = useMandos((s) => s.lista[0]);
  useEffect(() => {
    const store = useGameStore.getState;
    let t = store().tickIntro;
    let antes = performance.now();
    // El último paso que ya sonó, por turno.
    let sono = { turno: 1, tick: -1 };
    let frame = requestAnimationFrame(function cuadro(ahora) {
      // Si se traba (al cargar), la escena espera en vez de saltearse un pedazo.
      const dt = Math.min(0.1, Math.max(0, (ahora - antes) / 1000));
      antes = ahora;
      const { guion, tick: local, turno, fin } = faseIntro(p1, p2, Math.floor(t));
      if (fin) {
        despachar({ tipo: 'introTerminada' });
        return;
      }
      if (sono.turno !== turno) sono = { turno, tick: -1 };
      for (const p of pasosEntre(guion, sono.tick, local)) {
        if (p.sonido && (hayPuerta || p.puerta === undefined)) sonarEfecto(p.sonido);
        if (p.linea?.voz) reproducirVoz((turno === 2 ? p2 : p1).id, p.linea.voz);
      }
      sono.tick = local;
      const previo = t;
      t += dt * 60 * ritmoDeGuion(guion, local);
      if (Math.floor(t) !== Math.floor(previo)) store().fijarTickIntro(Math.floor(t));
      frame = requestAnimationFrame(cuadro);
    });
    const saltar = (e: KeyboardEvent) => {
      if (['Enter', 'Space', 'Escape'].includes(e.code)) despachar({ tipo: 'introTerminada' });
    };
    window.addEventListener('keydown', saltar);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', saltar);
    };
  }, [p1, p2, hayPuerta, despachar]);
  const { turno, guion, tick: local } = faseIntro(p1, p2, tick);
  const sub = turno ? evaluarGuion(guion, local).subtitulo : null;
  const quien = turno === 2 ? p2 : p1;
  return (
    <div className="intro">
      <div className="cine cine-arriba" />
      <div className="cine cine-abajo" />
      {!turno && <div className="cartel">¡A PELEAR!</div>}
      {sub && (
        <div className="subtitulo-cine">
          <strong style={{ color: quien.colores.acento }}>{quien.nombre}:</strong> {sub.texto}
        </div>
      )}
      <div className="saltar">
        Enter / Espacio{mando ? ` / ${nombreElegir(mando)}` : ''} para saltar
      </div>
    </div>
  );
}

export function Pausa({ ficha }: { ficha: Ficha }) {
  const alternar = useGameStore((s) => s.alternarPausa);
  const despachar = useGameStore((s) => s.despachar);
  const flujo = useGameStore((s) => s.flujo);
  const muneco = useGameStore((s) => s.muneco);
  const alternarMuneco = useGameStore((s) => s.alternarMuneco);
  const practica = flujo.modo === 'practica';
  const online = esOnline(flujo.modo);
  return (
    <div className="panel pausa">
      <h2>{online ? 'La pelea sigue' : 'Pausa'}</h2>
      <p className="bajada">
        {practica
          ? 'Práctica'
          : flujo.modo === 'dos'
            ? '2 jugadores'
            : online
              ? 'Online no hay pausa: apurate'
              : `CPU: ${NOMBRE_DIFICULTAD[flujo.dificultad]}`}
      </p>
      <button autoFocus onClick={alternar}>
        Seguir (Esc)
      </button>
      {practica && (
        <button className="secundario" onClick={alternarMuneco}>
          Muñeco: {NOMBRE_MUNECO[muneco]}
        </button>
      )}
      <button className="secundario" onClick={() => despachar({ tipo: 'volver' })}>
        {online ? 'Abandonar y salir de la sala' : 'Volver al menú'}
      </button>
      <BotonDeCelular />
      <Radio />
      {flujo.modo === 'dos' ? (
        <AyudaDeADos />
      ) : (
        <>
          <PanelMovimientos ficha={ficha} />
          <Ayuda />
        </>
      )}
    </div>
  );
}
