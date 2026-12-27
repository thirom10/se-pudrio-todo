/** Antes de correr: quién, en qué pista y contra qué rivales. */
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { obtenerPersonaje, personajesJugables } from '../../characters/registro';
import { useJuego } from '../../juegos/estado';
import { NOMBRE_DIFICULTAD } from '../../ui/flujo';
import { Opcion } from '../../ui/Opcion';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { VUELTAS, useCarreras } from '../estado';
import { marcaDe } from '../marcas';
import { formatoTiempo } from '../motor/carrera';
import type { Dificultad } from '../motor/tipos';
import { obtenerPista, pistas, trazadoDe } from '../pistas/registro';
import { AyudaDeManejo } from './AyudaDeManejo';
import { dibujoDe } from './dibujoDePista';
import { Fila } from './Fila';

const CORREDORES = personajesJugables.map((f) => [f.id, f.nombre] as const);
const PISTAS = pistas.map((p) => [p.id, p.nombre] as const);
const RIVALES = Object.entries(NOMBRE_DIFICULTAD) as [Dificultad, string][];

/** Lo que cada número de la ficha cambia en el kart. */
const STATS = [
  ['velocidad', 'Punta'],
  ['fuerza', 'Arranque'],
  ['aguante', 'Aguante'],
] as const;

type Vista = 'inicio' | 'ayuda' | 'musica';

export function Garage() {
  const [vista, setVista] = useState<Vista>('inicio');
  const volver = () => {
    if (vista === 'inicio') useJuego.getState().salir();
    else setVista('inicio');
  };
  useFlechas(volver);
  return (
    <div className="menu-arcade garage">
      <h1 className={vista === 'inicio' ? 'logo mediano' : 'logo chico'}>
        <span>Se pudrió</span> <span>la carrera</span>
      </h1>
      {vista === 'inicio' ? (
        <Inicio ver={setVista} />
      ) : (
        <section className="menu-hoja" aria-label={vista === 'ayuda' ? 'Cómo se maneja' : 'Música'}>
          <h2>{vista === 'ayuda' ? 'Cómo se maneja' : 'Música'}</h2>
          {vista === 'ayuda' ? <AyudaDeManejo /> : <Radio />}
          <Volver onClick={volver} />
        </section>
      )}
    </div>
  );
}

/** Toma el foco sin arrastrar la hoja: se abre desde el título. */
function Volver({ onClick }: { onClick: () => void }) {
  const boton = useRef<HTMLButtonElement>(null);
  useEffect(() => boton.current?.focus({ preventScroll: true }), []);
  return (
    <button ref={boton} className="secundario" onClick={onClick}>
      Volver <kbd>Esc</kbd>
    </button>
  );
}

function Inicio({ ver }: { ver: (v: Vista) => void }) {
  const { corredor, pista, dificultad, elegir, largar } = useCarreras();
  const ir = (v: Vista) => () => {
    sonarEfecto('menu_elegir');
    ver(v);
  };
  return (
    <>
      <nav className="menu-lista" aria-label="Carrera">
        <Fila
          foco
          nombre="Corredor"
          valor={corredor}
          opciones={CORREDORES}
          alElegir={(v) => elegir({ corredor: v })}
        />
        <Fila
          nombre="Pista"
          valor={pista}
          opciones={PISTAS}
          alElegir={(v) => elegir({ pista: v })}
        />
        <Fila
          nombre="Rivales"
          valor={dificultad}
          opciones={RIVALES}
          alElegir={(v) => elegir({ dificultad: v })}
        />
        <Opcion
          detalle={`${VUELTAS} vueltas`}
          onClick={() => {
            sonarEfecto('menu_elegir');
            largar();
          }}
        >
          ¡A correr!
        </Opcion>
        <Opcion detalle="Teclado, joystick y poderes" onClick={ir('ayuda')}>
          Cómo se maneja
        </Opcion>
        <Opcion detalle="Radio y volumen" onClick={ir('musica')}>
          Música
        </Opcion>
        <Opcion detalle="Volver a elegir a qué jugar" onClick={() => useJuego.getState().salir()}>
          Cambiar de juego
        </Opcion>
      </nav>
      <PlacaDePista id={pista} />
      <PlacaDeCorredor id={corredor} />
    </>
  );
}

function PlacaDeCorredor({ id }: { id: string }) {
  const ficha = obtenerPersonaje(id);
  if (!ficha) return null;
  return (
    <section
      className="placa placa-2 garage-corredor"
      style={{ '--acento': ficha.colores.acento ?? '#ffc83a' } as CSSProperties}
    >
      <strong className="placa-nombre" key={id}>
        {ficha.nombre}
      </strong>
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
    </section>
  );
}

function PlacaDePista({ id }: { id: string }) {
  const ficha = obtenerPista(id);
  if (!ficha) return null;
  const { camino } = dibujoDe(trazadoDe(ficha));
  const marca = marcaDe(id);
  return (
    <section className="garage-pista" aria-live="polite">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d={camino} className="mapita-borde" />
        <path d={camino} className="mapita-pista" />
      </svg>
      <p>
        {ficha.descripcion}
        <br />
        <small>
          {marca.carrera
            ? `Tu mejor carrera: ${formatoTiempo(marca.carrera)}`
            : 'Todavía no la corriste'}
          {marca.vuelta ? ` · mejor vuelta: ${formatoTiempo(marca.vuelta)}` : ''}
        </small>
      </p>
    </section>
  );
}
