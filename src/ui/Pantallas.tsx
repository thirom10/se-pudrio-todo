/** Pantallas 2D sobre el Canvas: menú, selección, intro (subtítulos), pausa y resultado. */
import { useEffect, useMemo, useState } from 'react';
import type { Ficha } from '../characters/ficha';
import { personajesJugables } from '../characters/registro';
import { Ayuda } from './Ayuda';
import { NOMBRE_DIFICULTAD, elegirRival } from './flujo';
import type { Dificultad } from './flujo';
import { PanelMovimientos } from './PanelMovimientos';
import { NOMBRE_MUNECO } from './practica';
import { armarGuion, lineaEn } from './intro';
import { useGameStore } from './store';

export function Menu() {
  const despachar = useGameStore((s) => s.despachar);
  const dificultad = useGameStore((s) => s.flujo.dificultad);
  return (
    <div className="panel menu">
      <h1 className="titulo">Se Pudrió Todo</h1>
      <p className="bajada">Club de peleas de la oficina</p>
      <button autoFocus onClick={() => despachar({ tipo: 'jugar' })}>
        Jugar contra la CPU
      </button>
      <div className="dificultad" role="radiogroup" aria-label="Dificultad de la CPU">
        {(Object.keys(NOMBRE_DIFICULTAD) as Dificultad[]).map((d) => (
          <button
            key={d}
            role="radio"
            aria-checked={d === dificultad}
            className={d === dificultad ? 'elegida' : 'secundario'}
            onClick={() => despachar({ tipo: 'dificultad', valor: d })}
          >
            {NOMBRE_DIFICULTAD[d]}
          </button>
        ))}
      </div>
      <button className="secundario" onClick={() => despachar({ tipo: 'practicar' })}>
        Práctica
      </button>
      <h2>Controles</h2>
      <Ayuda />
    </div>
  );
}

export function Seleccion() {
  const despachar = useGameStore((s) => s.despachar);
  const practica = useGameStore((s) => s.flujo.modo === 'practica');
  // En práctica se elige primero el jugador y después el muñeco.
  const [jugador, setJugador] = useState<string | null>(null);
  const ids = personajesJugables.map((f) => f.id);
  const elegir = (f: Ficha) => {
    if (!practica) return despachar({ tipo: 'elegir', p1: f.id, p2: elegirRival(ids, f.id) });
    if (!jugador) return setJugador(f.id);
    despachar({ tipo: 'elegir', p1: jugador, p2: f.id });
  };
  return (
    <div className="panel seleccion">
      <h2>{practica && jugador ? 'Elegí el muñeco de práctica' : 'Elegí tu luchador'}</h2>
      <div className="tarjetas" key={jugador ?? ''}>
        {personajesJugables.map((f, i) => (
          <button
            key={f.id}
            autoFocus={i === 0}
            className="tarjeta"
            style={{ borderColor: f.colores.acento }}
            onClick={() => elegir(f)}
          >
            <strong style={{ color: f.colores.acento }}>{f.nombre}</strong>
            <span>{f.rol}</span>
            <small>
              Especial: {f.especial.nombre} · X-ray: {f.xray.nombre}
            </small>
          </button>
        ))}
      </div>
      <button className="secundario" onClick={() => despachar({ tipo: 'volver' })}>
        Volver
      </button>
    </div>
  );
}

/** Subtítulos de la cinemática; termina sola o con Enter / Espacio / Esc. */
export function Intro({ p1, p2 }: { p1: Ficha; p2: Ficha }) {
  const despachar = useGameStore((s) => s.despachar);
  const desde = useGameStore((s) => s.introDesde);
  const guion = useMemo(() => armarGuion(p1, p2), [p1, p2]);
  const [t, setT] = useState(0);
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
      <div className="saltar">Enter / Espacio para saltar</div>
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
        {practica ? 'Práctica' : `CPU: ${NOMBRE_DIFICULTAD[flujo.dificultad]}`}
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
      <PanelMovimientos ficha={ficha} />
      <Ayuda />
    </div>
  );
}

export function Resultado({
  ganador,
  perdedor,
  empate,
}: {
  ganador: Ficha;
  perdedor: Ficha;
  empate: boolean;
}) {
  const despachar = useGameStore((s) => s.despachar);
  return (
    <div className="panel resultado">
      {empate ? (
        <h2>EMPATE</h2>
      ) : (
        <>
          <h2 style={{ color: ganador.colores.acento }}>¡GANA {ganador.nombre.toUpperCase()}!</h2>
          <p className="frase">«{ganador.frases.victoria[0]}»</p>
          <p className="final">{ganador.final.texto}</p>
          <p className="frase perdedor">
            {perdedor.nombre}: «{perdedor.frases.derrota[0]}»
          </p>
        </>
      )}
      <button autoFocus onClick={() => despachar({ tipo: 'volver' })}>
        Volver al menú
      </button>
    </div>
  );
}
