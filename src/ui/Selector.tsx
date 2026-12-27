/**
 * Selector de personajes estilo arcade: la grilla en el medio y la placa de cada lado. Los
 * luchadores parados los dibuja `scenes/EscenaSeleccion.tsx` con el mismo estado.
 */
import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { anunciar } from '../audio/blips';
import type { Ficha } from '../characters/ficha';
import { obtenerPersonaje, personajesJugables } from '../characters/registro';
import { personajesElegidos, rivalDeEnfrente, useEquipos } from '../online/useEquipos';
import { Candado } from './Candado';
import { aparatoDe, etiquetaDe } from './controles';
import { NOMBRE_DIFICULTAD } from './flujo';
import type { Modo } from './flujo';
import { useFotos } from './fotos';
import { nombreElegir } from './mandos';
import { ladoDe, mostrado, pelea } from './seleccion';
import type { Casilla, Seleccion } from './seleccion';
import { useGameStore } from './store';
import { useMandos } from './useMandos';
import { esOnline, ladoMio, useControlesSeleccion, useSeleccion } from './useSeleccion';

/** Lo que tarda "al azar" en decidirse, y cuánto se festeja antes de ir al mapa (ms). */
const SORTEO = 1200;
const FESTEJO = 1300;

const fichaDe = (c: Casilla): Ficha | undefined =>
  c.tipo === 'personaje' ? obtenerPersonaje(c.id) : undefined;

const TITULOS: Readonly<Record<Modo, string>> = {
  versus: 'Elegí tu luchador',
  dos: 'Elijan su luchador',
  online: 'Elegí tu luchador',
  equipos: 'Elegí tu luchador',
  practica: 'Elegí tu luchador',
};

export function Selector() {
  const s = useSeleccion((e) => e.s);
  const modo = useGameStore((e) => e.flujo.modo);
  const dificultad = useGameStore((e) => e.flujo.dificultad);
  const yo = useGameStore((e) => e.flujo.yo);
  const despachar = useGameStore((e) => e.despachar);

  const volver = useCallback(() => {
    // Online cada uno deshace lo suyo; sin nada que deshacer, sale de la sala.
    const lado = esOnline(modo) ? ladoMio() : undefined;
    if (!useSeleccion.getState().deshacer(lado)) despachar({ tipo: 'volver' });
  }, [despachar, modo]);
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

  // Por equipos hacen falta los de todos; quién pasa al mapa lo decide el que armó la sala.
  const puestos = useEquipos((e) => e.puestos);
  const jugadores = useEquipos((e) => e.jugadores);
  const numero = useEquipos((e) => e.yo);
  const porEquipos = modo === 'equipos';
  const deTodos = porEquipos ? personajesElegidos(puestos, jugadores) : null;
  const final = porEquipos ? deTodos && { p1: deTodos[0].join(), p2: deTodos[1].join() } : pelea(s);
  const p1 = final?.p1;
  const p2 = final?.p2;
  useEffect(() => {
    if (!p1 || !p2) return;
    const espera = setTimeout(() => despachar({ tipo: 'verMapas', p1, p2 }), FESTEJO);
    return () => clearTimeout(espera);
  }, [p1, p2, despachar]);

  const mandos = useMandos((e) => e.lista);
  const cambiado = useMandos((e) => e.cambiado);
  /** De a dos con joystick se dice con qué juega cada uno. */
  const etiqueta = (jugador: 1 | 2) => {
    if (porEquipos)
      return jugador === yo
        ? 'VOS'
        : (rivalDeEnfrente(puestos, jugadores, numero)?.nombre.toUpperCase() ?? 'RIVAL');
    const base = etiquetaDe(modo, jugador, NOMBRE_DIFICULTAD[dificultad], yo);
    if (modo !== 'dos' || mandos.length === 0) return base;
    const con = aparatoDe(modo, jugador, mandos.length, cambiado);
    return `${base} · ${con === 'mando' ? 'JOYSTICK' : 'TECLADO'}`;
  };

  const eligeMuneco = modo === 'practica' && !!s.elegido[0];
  return (
    <div className={`selector ${final ? 'listo' : ''}`}>
      <h2 className="selector-titulo">
        {final
          ? '¡Listos!'
          : eligeMuneco
            ? 'Elegí el muñeco'
            : porEquipos && s.elegido[ladoMio()]
              ? 'Esperando a los demás'
              : TITULOS[modo]}
      </h2>
      <Grilla s={s} modo={modo} />
      {([0, 1] as const).map((lado) => (
        <Placa key={lado} s={s} lado={lado} etiqueta={etiqueta(lado ? 2 : 1)}>
          {porEquipos && <Equipo lado={lado} />}
        </Placa>
      ))}
      <footer className="selector-pie">
        <button className="secundario" onClick={volver}>
          Volver <kbd>Esc</kbd>
        </button>
        <Teclas modo={modo} />
      </footer>
    </div>
  );
}

/** Con qué se elige, según lo que haya enchufado. */
function Teclas({ modo }: { modo: Modo }) {
  const mandos = useMandos((s) => s.lista);
  const cambiarLados = useMandos((s) => s.cambiarLados);
  const elegir = <kbd>{nombreElegir(mandos[0])}</kbd>;
  if (modo === 'dos' && mandos.length > 0)
    return (
      <>
        <p>
          Joystick: cruceta y {elegir}
          {mandos.length === 1 && (
            <>
              {' '}
              · Teclado: <kbd>W A S D</kbd> y <kbd>Enter</kbd>
            </>
          )}
        </p>
        <button className="secundario" onClick={cambiarLados}>
          Cambiar de lado <kbd>Tab</kbd>
        </button>
      </>
    );
  if (modo === 'dos')
    return (
      <p>
        J1: <kbd>W A S D</kbd> y <kbd>F</kbd> · J2: <kbd>← ↑ ↓ →</kbd> y <kbd>J</kbd> o{' '}
        <kbd>Enter</kbd> · Con joystick: apretale un botón
      </p>
    );
  return (
    <p>
      <kbd>W A S D</kbd> o flechas para moverte · <kbd>Enter</kbd> o <kbd>Espacio</kbd> para elegir
      {mandos.length > 0 && <> · Joystick: {elegir}</>}
    </p>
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
  const jugador = esOnline(modo) ? ladoMio() : ladoDe(s, 0) === null && modo === 'dos' ? 1 : 0;
  const puestos = useEquipos((e) => e.puestos);
  const jugadores = useEquipos((e) => e.jugadores);
  const numero = useEquipos((e) => e.yo);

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
    modo === 'online'
      ? n - 1 === ladoMio()
        ? 'VOS'
        : 'RIVAL'
      : modo === 'dos'
        ? `J${n}`
        : n === 1
          ? 'VOS'
          : modo === 'versus'
            ? 'CPU'
            : 'MUÑECO';

  /** Los carteles de una casilla: de qué lado es cada uno y qué dice. */
  const carteles = (f: number, c: number, casilla: Casilla): { n: 1 | 2; dice: string }[] =>
    modo !== 'equipos'
      ? cursores(f, c, casilla).map((n) => ({ n, dice: corta(n) }))
      : ([0, 1] as const).flatMap((lado) =>
          (puestos?.[lado] ?? []).flatMap((p) => {
            const soyYo = p.numero === numero;
            const lugar = soyYo
              ? s.cursor[lado]
              : jugadores.find((j) => j.numero === p.numero)?.lugar;
            return lugar?.[0] === f && lugar[1] === c
              ? [{ n: lado === 0 ? (1 as const) : (2 as const), dice: soyYo ? 'VOS' : p.nombre }]
              : [];
          }),
        );

  return (
    <div className="grilla">
      {s.grilla.map((fila, f) => (
        <div key={f} className="grilla-fila">
          {fila.map((casilla, c) => {
            const ficha = fichaDe(casilla);
            const estan = carteles(f, c, casilla);
            const rechazada = casilla.tipo === 'bloqueado' && estan.length > 0 && s.rechazos > 0;
            return (
              <button
                key={`${c}${rechazada ? s.rechazos : ''}`}
                type="button"
                tabIndex={-1}
                className={[
                  'casilla',
                  casilla.tipo,
                  ...estan.map(({ n }) => `cursor-${n}`),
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
                {estan.map(({ n, dice }, i) => (
                  <span
                    key={i}
                    className={`ficha-cursor ficha-${n}`}
                    // Varios del mismo equipo en la misma casilla: uno abajo del otro.
                    style={{
                      marginTop: `${1.2 * estan.slice(0, i).filter((x) => x.n === n).length}rem`,
                    }}
                  >
                    {dice}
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

const STATS = [
  ['velocidad', 'Velocidad'],
  ['fuerza', 'Fuerza'],
  ['aguante', 'Aguante'],
] as const;

/** Por equipos, quiénes son de ese lado y qué eligió cada uno, en el orden en que entran. */
function Equipo({ lado }: { lado: 0 | 1 }) {
  const puestos = useEquipos((e) => e.puestos);
  const jugadores = useEquipos((e) => e.jugadores);
  const yo = useEquipos((e) => e.yo);
  return (
    <ol className="placa-equipo">
      {puestos?.[lado].map(({ numero, nombre }) => {
        const j = jugadores.find((x) => x.numero === numero);
        const ficha = j?.elegido && !j.girando ? obtenerPersonaje(j.elegido) : undefined;
        return (
          <li key={numero}>
            {numero === yo ? 'Vos' : nombre}:{' '}
            <b style={{ color: ficha?.colores.acento }}>{ficha?.nombre ?? 'eligiendo…'}</b>
          </li>
        );
      })}
    </ol>
  );
}

/** Nombre, números y movimientos del que está parado de ese lado. */
function Placa({
  s,
  lado,
  etiqueta,
  children,
}: {
  s: Seleccion;
  lado: 0 | 1;
  etiqueta: string;
  children?: ReactNode;
}) {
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
      {children}
    </section>
  );
}
