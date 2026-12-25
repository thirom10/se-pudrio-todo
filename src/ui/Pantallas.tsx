/**
 * Pantallas 2D sobre el Canvas: intro (subtítulos) y pausa. El menú está en `MenuPrincipal.tsx`, el
 * selector en `Selector.tsx` y la victoria en `Victoria.tsx`.
 */
import { useEffect, useMemo, useState } from 'react';
import type { Ficha } from '../characters/ficha';
import { Ayuda, AyudaDeADos } from './Ayuda';
import { NOMBRE_DIFICULTAD } from './flujo';
import { PanelMovimientos } from './PanelMovimientos';
import { NOMBRE_MUNECO } from './practica';
import { armarGuion, lineaEn } from './intro';
import { nombreElegir } from './mandos';
import { useMandos } from './useMandos';
import { useGameStore } from './store';
import { Radio } from './Radio';

/** Subtítulos de la cinemática; termina sola o con Enter / Espacio / Esc. */
export function Intro({ p1, p2 }: { p1: Ficha; p2: Ficha }) {
  const despachar = useGameStore((s) => s.despachar);
  const desde = useGameStore((s) => s.introDesde);
  const guion = useMemo(() => armarGuion(p1, p2), [p1, p2]);
  const [t, setT] = useState(0);
  const mando = useMandos((s) => s.lista[0]);
  useEffect(() => {
    let frame = requestAnimationFrame(function cuadro(ahora) {
      const s = (ahora - desde) / 1000;
      if (s >= guion.duracion) {
        despachar({ tipo: 'introTerminada' });
        return;
      }
      setT(s);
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
  }, [desde, guion, despachar]);
  const linea = lineaEn(guion, t);
  const quien = linea?.hablante === 1 ? p1 : linea?.hablante === 2 ? p2 : null;
  return (
    <div className="intro">
      {linea && linea.hablante === 0 && <div className="cartel">{linea.texto}</div>}
      {linea && quien && (
        <div className="subtitulo">
          <strong style={{ color: quien.colores.acento }}>{quien.nombre}:</strong> {linea.texto}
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
  return (
    <div className="panel pausa">
      <h2>Pausa</h2>
      <p className="bajada">
        {practica
          ? 'Práctica'
          : flujo.modo === 'dos'
            ? '2 jugadores'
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
        Volver al menú
      </button>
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
