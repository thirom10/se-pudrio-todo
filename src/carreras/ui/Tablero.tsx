/** Lo que se lee mientras se corre: puesto, vuelta, tiempo, poder, barra del derrape y el mapita. */
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { obtenerPersonaje } from '../../characters/registro';
import { useVista } from '../../local/vista';
import { miKart, useCarreras } from '../estado';
import { formatoTiempo, relojDe } from '../motor/carrera';
import { MAX_CADENA, MAX_EMPANADAS, NIVEL_MAXIMO, ZONA_ROJA } from '../motor/constantes';
import { finDe } from '../motor/kart';
import { PODERES } from '../motor/poderes';
import type { Carrera, Kart, Poder } from '../motor/tipos';
import { AFUERA, avisoDe, cartelDe, peligra, puestoDe, tablaDe, vueltaTexto } from './avisos';
import { dibujoDe } from './dibujoDePista';
import { IconoDePoder } from './IconoDePoder';

/** Lee algo de la carrera; solo vuelve a dibujar si cambió. */
function useDe<T extends string | number | boolean | null>(
  leer: (c: Carrera, yo: Kart) => T,
  si: T,
): T {
  const vista = useVista();
  return useCarreras((s) => {
    const yo = miKart(s.carrera, vista);
    return s.carrera && yo ? leer(s.carrera, yo) : si;
  });
}

const acentoDe = (id: string): string => obtenerPersonaje(id)?.colores.acento ?? '#ffffff';

export function Tablero() {
  return (
    <div className="tablero">
      <Puesto />
      <Reloj />
      <Posiciones />
      <Mapita />
      <CajaDePoder />
      <Nivel />
      <Derrape />
      <Carteles />
    </div>
  );
}

function Puesto() {
  const puesto = useDe((_, yo) => yo.puesto, 1);
  const vuelta = useDe(vueltaTexto, '');
  const empanadas = useDe((_, yo) => yo.empanadas, 0);
  return (
    <div className="tablero-puesto">
      <strong key={puesto} className={puesto === 1 ? 'primero' : ''}>
        {puestoDe(puesto)}
      </strong>
      <span>
        Vuelta <b>{vuelta}</b>
      </span>
      <span className={empanadas === MAX_EMPANADAS ? 'lleno' : ''}>
        Empanadas <b>{empanadas}</b>
      </span>
    </div>
  );
}

function Reloj() {
  // De a décimas: no hace falta dibujar el texto en cada tick.
  const decimas = useDe((c, yo) => {
    const fin = finDe(yo) ?? c.tick;
    return Math.floor(relojDe({ tick: fin }) / 6);
  }, 0);
  const fantasma = useCarreras((s) => s.fantasma?.ticks ?? null);
  const mejor = useDe((_, yo) => yo.mejorVuelta, null);
  return (
    <div className="tablero-reloj">
      <b>{formatoTiempo(decimas * 6).slice(0, -1)}</b>
      {mejor !== null && <small>Mejor vuelta {formatoTiempo(mejor)}</small>}
      {fantasma !== null && <small>Fantasma {formatoTiempo(fantasma)}</small>}
    </div>
  );
}

function Posiciones() {
  const tabla = useDe(tablaDe, '');
  const mio = useDe((_, yo) => yo.id, '');
  return (
    <ol className="tablero-posiciones" aria-label="Posiciones">
      {tabla
        .split(' ')
        .filter(Boolean)
        .map((texto) => {
          const id = texto.replace(AFUERA, '');
          return (
            <li
              key={id}
              className={`${id === mio ? 'yo' : ''} ${id === texto ? '' : 'afuera'}`}
              style={{ '--acento': acentoDe(id) } as CSSProperties}
            >
              {obtenerPersonaje(id)?.nombre}
            </li>
          );
        })}
    </ol>
  );
}

function Mapita() {
  const carrera = useCarreras((s) => s.carrera);
  const vista = useVista();
  const yo = useCarreras((s) => s.vistas[vista] ?? s.yo);
  const puntos = useRef<(SVGCircleElement | null)[]>([]);
  // Los puntos se mueven a mano, sin pasar por React en cada cuadro.
  useEffect(
    () =>
      useCarreras.subscribe(({ carrera: c }) => {
        if (!c) return;
        const { en } = dibujoDe(c.pista);
        c.karts.forEach((k, i) => {
          const [x, y] = en(k.x, k.z);
          puntos.current[i]?.setAttribute('visibility', k.fuera === null ? 'visible' : 'hidden');
          puntos.current[i]?.setAttribute('cx', x.toFixed(2));
          puntos.current[i]?.setAttribute('cy', y.toFixed(2));
        });
      }),
    [],
  );
  if (!carrera) return null;
  const { camino } = dibujoDe(carrera.pista);
  // El propio se dibuja último, arriba de los demás.
  const orden = [...carrera.karts].sort((a, b) => Number(a.n === yo) - Number(b.n === yo));
  return (
    <svg className="tablero-mapita" viewBox="0 0 100 100" aria-hidden="true">
      <path d={camino} className="mapita-borde" />
      <path d={camino} className="mapita-pista" />
      {orden.map((k) => (
        <circle
          key={k.n}
          ref={(g) => {
            puntos.current[k.n] = g;
          }}
          r={k.n === yo ? 4.2 : 3}
          fill={acentoDe(k.id)}
          stroke={k.n === yo ? '#fff' : '#0b0d14'}
          strokeWidth={k.n === yo ? 1.6 : 0.8}
        />
      ))}
    </svg>
  );
}

const TODOS = Object.keys(PODERES) as Poder[];

function CajaDePoder() {
  const poder = useDe((_, yo) => yo.poder, null);
  // Mientras gira la ruleta pasan todos.
  const giro = useDe((_, yo) => (yo.ruleta > 0 ? Math.floor(yo.ruleta / 5) : -1), -1);
  const recargado = useDe((_, yo) => yo.empanadas === MAX_EMPANADAS, false);
  const cual = giro >= 0 ? TODOS[giro % TODOS.length]! : poder;
  return (
    <div
      className={`tablero-poder ${cual ? 'con' : ''} ${giro >= 0 ? 'girando' : ''} ${recargado ? 'recargado' : ''}`}
    >
      <div className="tablero-poder-caja">{cual && <IconoDePoder poder={cual} />}</div>
      {giro < 0 && poder && <span>{PODERES[poder].nombre}</span>}
    </div>
  );
}

/** El nivel del turbo: se prenden de a uno y se apagan todos juntos. */
function Nivel() {
  const nivel = useDe((_, yo) => yo.nivel, 0);
  return (
    <div className={`tablero-nivel nivel-${nivel}`} aria-hidden="true">
      {Array.from({ length: NIVEL_MAXIMO }, (_, i) => (
        <i key={i} className={i < nivel ? 'prendido' : ''} />
      ))}
      <span>Turbo ×{nivel}</span>
    </div>
  );
}

function Derrape() {
  const activo = useDe((_, yo) => yo.derrape !== 0, false);
  // De a 2%: alcanza para verla llenarse.
  const carga = useDe((_, yo) => Math.round(yo.carga * 50) * 2, 0);
  const cadena = useDe((_, yo) => yo.cadena, 0);
  const ahogado = useDe((_, yo) => yo.ahogado, false);
  const roja = carga >= ZONA_ROJA * 100;
  return (
    <div className={`tablero-derrape ${activo ? 'activo' : ''} ${roja ? 'roja' : ''}`}>
      <div className="tablero-barra">
        <i style={{ width: `${carga}%` }} />
        <em style={{ left: `${ZONA_ROJA * 100}%` }} />
      </div>
      <div className="tablero-cadena">
        {Array.from({ length: MAX_CADENA }, (_, i) => (
          <b key={i} className={i < cadena ? 'prendida' : ''} />
        ))}
        <span>{ahogado && cadena < MAX_CADENA ? 'Se ahogó' : roja ? '¡Turbo!' : 'Derrape'}</span>
      </div>
    </div>
  );
}

function Carteles() {
  const cartel = useDe(cartelDe, null);
  const bug = useDe((c, yo) => c.tiros.some((t) => t.tipo === 'bug' && t.blanco === yo.n), false);
  const lag = useDe((_, yo) => yo.lag > 0, false);
  const ultimo = useDe(peligra, false);
  const aviso = useAviso();
  return (
    <>
      {cartel && (
        <div key={cartel} className="cartel tablero-cartel" role="status">
          {cartel}
        </div>
      )}
      {!cartel && aviso && (
        <div key={aviso.id} className="tablero-aviso" role="status">
          {aviso.texto}
        </div>
      )}
      {bug && <div className="tablero-alerta">¡Te persigue un bug!</div>}
      {ultimo && !bug && <div className="tablero-alerta">¡Vas último: te quedás afuera!</div>}
      {lag && <div className="tablero-lag">Reconectando…</div>}
    </>
  );
}

/** El último aviso, un par de segundos. */
function useAviso(): { id: number; texto: string } | null {
  const vista = useVista();
  const [aviso, setAviso] = useState<{ id: number; texto: string } | null>(null);
  useEffect(() => {
    let visto = 0;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const soltar = useCarreras.subscribe(({ sucesos, carrera }) => {
      const yo = miKart(carrera, vista);
      const ultimo = sucesos.at(-1)?.id ?? 0;
      if (!carrera || !yo || ultimo <= visto) return;
      for (const { id, s } of sucesos) {
        if (id <= visto) continue;
        const texto = avisoDe(s, carrera, yo);
        if (!texto) continue;
        setAviso({ id, texto });
        clearTimeout(reloj);
        reloj = setTimeout(() => setAviso(null), 2300);
      }
      visto = ultimo;
    });
    return () => {
      soltar();
      clearTimeout(reloj);
    };
  }, [vista]);
  return aviso;
}
