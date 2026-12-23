/**
 * Selector de personajes estilo arcade: la grilla en el medio y la placa de cada lado. Los
 * luchadores parados los dibuja `scenes/EscenaSeleccion.tsx` con el mismo estado.
 */
import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { anunciar } from '../audio/blips';
import type { Ficha } from '../characters/ficha';
import { obtenerPersonaje, personajesJugables } from '../characters/registro';
import { etiquetaDe } from './controles';
import { NOMBRE_DIFICULTAD } from './flujo';
import type { Modo } from './flujo';
import { useFotos } from './fotos';
import { ladoDe, mostrado, pelea } from './seleccion';
import type { Casilla, Seleccion } from './seleccion';
import { useGameStore } from './store';
import { useControlesSeleccion, useSeleccion } from './useSeleccion';

/** Lo que tarda "al azar" en decidirse, y cuánto se festeja antes de ir a la pelea (ms). */
const SORTEO = 1200;
const FESTEJO = 1300;

const fichaDe = (c: Casilla): Ficha | undefined =>
  c.tipo === 'personaje' ? obtenerPersonaje(c.id) : undefined;

const TITULOS: Readonly<Record<Modo, string>> = {
  versus: 'Elegí tu luchador',
  dos: 'Elijan su luchador',
  practica: 'Elegí tu luchador',
};

export function Selector() {
  const s = useSeleccion((e) => e.s);
  const modo = useGameStore((e) => e.flujo.modo);
  const dificultad = useGameStore((e) => e.flujo.dificultad);
  const despachar = useGameStore((e) => e.despachar);

  const volver = useCallback(() => {
    if (!useSeleccion.getState().deshacer()) despachar({ tipo: 'volver' });
  }, [despachar]);
  useControlesSeleccion(modo, volver);

  // "Al azar" da unas vueltas y frena.
  const [gira1, gira2] = s.girando;
  useEffect(() => frenarDespues(0, gira1), [gira1]);
  useEffect(() => frenarDespues(1, gira2), [gira2]);

  // El locutor dice a quién elegiste.
  const listo1 = gira1 ? null : s.elegido[0];
  const listo2 = gira2 ? null : s.elegido[1];
  useEffect(() => decirNombre(listo1), [listo1]);
  useEffect(() => decirNombre(listo2), [listo2]);

  const final = pelea(s);
  const p1 = final?.p1;
  const p2 = final?.p2;
  useEffect(() => {
    if (!p1 || !p2) return;
    const espera = setTimeout(() => despachar({ tipo: 'elegir', p1, p2 }), FESTEJO);
    return () => clearTimeout(espera);
  }, [p1, p2, despachar]);

  const eligeMuneco = modo === 'practica' && !!s.elegido[0];
  return (
    <div className={`selector ${final ? 'listo' : ''}`}>
      <h2 className="selector-titulo">
        {final ? '¡A pelear!' : eligeMuneco ? 'Elegí el muñeco' : TITULOS[modo]}
      </h2>
      <Grilla s={s} modo={modo} />
      {([0, 1] as const).map((lado) => (
        <Placa
          key={lado}
          s={s}
          lado={lado}
          etiqueta={etiquetaDe(modo, lado ? 2 : 1, NOMBRE_DIFICULTAD[dificultad])}
        />
      ))}
      <footer className="selector-pie">
        <button className="secundario" onClick={volver}>
          Volver <kbd>Esc</kbd>
        </button>
        {modo === 'dos' ? (
          <p>
            J1: <kbd>W A S D</kbd> y <kbd>F</kbd> · J2: <kbd>← ↑ ↓ →</kbd> y <kbd>J</kbd> o{' '}
            <kbd>Enter</kbd>
          </p>
        ) : (
          <p>
            <kbd>W A S D</kbd> o flechas para moverte · <kbd>Enter</kbd> o <kbd>Espacio</kbd> para
            elegir
          </p>
        )}
      </footer>
    </div>
  );
}

function frenarDespues(lado: 0 | 1, girando: boolean): (() => void) | undefined {
  if (!girando) return;
  const espera = setTimeout(() => useSeleccion.getState().frenar(lado), SORTEO);
  return () => clearTimeout(espera);
}

function decirNombre(id: string | null): void {
  const ficha = id ? obtenerPersonaje(id) : undefined;
  if (ficha) anunciar(ficha.nombre);
}

/** Mientras sortea, el cursor salta de personaje en personaje. */
function useSalto(activo: boolean): string | null {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!activo) return;
    const reloj = setInterval(() => setI((n) => n + 1), 95);
    return () => clearInterval(reloj);
  }, [activo]);
  return activo ? (personajesJugables[i % personajesJugables.length]?.id ?? null) : null;
}

function Grilla({ s, modo }: { s: Seleccion; modo: Modo }) {
  const fotos = useFotos((e) => e.fotos);
  const saltos = [useSalto(s.girando[0]), useSalto(s.girando[1])];
  const { apuntar, confirmar } = useSeleccion.getState();
  // El mouse maneja al primero que todavía no eligió.
  const jugador = ladoDe(s, 0) === null && modo === 'dos' ? 1 : 0;

  /** Quiénes están parados en una casilla: `1`, `2` o los dos. */
  const cursores = (f: number, c: number, casilla: Casilla): (1 | 2)[] =>
    ([0, 1] as const).flatMap((lado) => {
      const n = lado === 0 ? (1 as const) : (2 as const);
      const id = casilla.tipo === 'personaje' ? casilla.id : null;
      if (s.girando[lado]) return id === saltos[lado] && id ? [n] : [];
      if (lado === 1 && modo === 'versus') {
        const rival = mostrado(s, 1);
        return id && rival.tipo === 'personaje' && rival.id === id ? [n] : [];
      }
      // En práctica el muñeco se elige después.
      if (lado === 1 && modo === 'practica' && !s.elegido[0]) return [];
      return s.cursor[lado][0] === f && s.cursor[lado][1] === c ? [n] : [];
    });
  const corta = (n: 1 | 2) =>
    modo === 'dos' ? `J${n}` : n === 1 ? 'VOS' : modo === 'versus' ? 'CPU' : 'MUÑECO';

  return (
    <div className="grilla">
      {s.grilla.map((fila, f) => (
        <div key={f} className="grilla-fila">
          {fila.map((casilla, c) => {
            const ficha = fichaDe(casilla);
            const estan = cursores(f, c, casilla);
            const rechazada = casilla.tipo === 'bloqueado' && estan.length > 0 && s.rechazos > 0;
            return (
              <button
                key={`${c}${rechazada ? s.rechazos : ''}`}
                type="button"
                tabIndex={-1}
                className={[
                  'casilla',
                  casilla.tipo,
                  ...estan.map((n) => `cursor-${n}`),
                  rechazada ? 'rechazada' : '',
                ].join(' ')}
                style={{ '--acento': ficha?.colores.acento ?? '#ffc83a' } as CSSProperties}
                aria-label={
                  ficha?.nombre ?? (casilla.tipo === 'azar' ? 'Al azar' : 'Bloqueado, próximamente')
                }
                onMouseEnter={() => apuntar(jugador, [f, c])}
                onClick={() => {
                  apuntar(jugador, [f, c]);
                  confirmar(jugador);
                }}
              >
                <span className="casilla-dibujo">
                  {ficha &&
                    (fotos[ficha.id] ? (
                      <img src={fotos[ficha.id]} alt="" draggable={false} />
                    ) : (
                      ficha.nombre[0]
                    ))}
                  {casilla.tipo === 'azar' && '?'}
                  {casilla.tipo === 'bloqueado' && <Candado />}
                </span>
                {estan.map((n) => (
                  <span key={n} className={`ficha-cursor ficha-${n}`}>
                    {corta(n)}
                  </span>
                ))}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Candado() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7.5 11V7.6a4.5 4.5 0 0 1 9 0V11"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
      />
      <path d="M4.5 10.5h15v10.5h-15z" fill="currentColor" />
      <path d="M12 13.6a1.7 1.7 0 0 1 .9 3.1v1.9h-1.8v-1.9a1.7 1.7 0 0 1 .9-3.1z" fill="#0b0c12" />
    </svg>
  );
}

const STATS = [
  ['velocidad', 'Velocidad'],
  ['fuerza', 'Fuerza'],
  ['aguante', 'Aguante'],
] as const;

/** Nombre, números y movimientos del que está parado de ese lado. */
function Placa({ s, lado, etiqueta }: { s: Seleccion; lado: 0 | 1; etiqueta: string }) {
  const que = mostrado(s, lado);
  const ficha = fichaDe(que);
  const color = ficha?.colores.acento ?? (que.tipo === 'azar' ? '#ffc83a' : '#8b93a8');
  const listo = !!s.elegido[lado] && !s.girando[lado];
  return (
    <section
      className={`placa placa-${lado + 1}`}
      style={{ '--acento': color } as CSSProperties}
      aria-live="polite"
    >
      <span className="placa-quien">{listo ? `${etiqueta} · LISTO` : etiqueta}</span>
      <strong className="placa-nombre" key={ficha?.id ?? que.tipo}>
        {ficha?.nombre ?? (que.tipo === 'azar' ? '¿Quién?' : '???')}
      </strong>
      {ficha ? (
        <>
          <dl className="placa-stats">
            {STATS.map(([clave, nombre]) => (
              <div key={clave}>
                <dt>{nombre}</dt>
                <dd aria-label={`${ficha.stats[clave]} de 10`}>
                  <i style={{ width: `${ficha.stats[clave] * 10}%` }} />
                </dd>
              </div>
            ))}
          </dl>
          <p className="placa-detalle">
            {[ficha.especial, ...(ficha.especiales ?? [])].map((e) => e.nombre).join(' · ')}
          </p>
        </>
      ) : (
        <p className="placa-detalle">
          {que.tipo === 'azar' ? 'Que decida la suerte' : 'Bloqueado · Próximamente'}
        </p>
      )}
    </section>
  );
}
