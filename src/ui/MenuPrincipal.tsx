/** Menú de las peleas, estilo arcade: la lista de opciones y las pantallas de Música, Opciones y Controles. */
import { useCallback, useEffect, useState } from 'react';
import { sonarEfecto } from '../audio/blips';
import { useRadio, APAGADA, dialDe } from '../audio/radio';
import { OpcionDeCelular } from '../celulares/PanelDeCelulares';
import { useJuego } from '../juegos/estado';
import { Ayuda, AyudaDeADos } from './Ayuda';
import { DETALLE_ESTILO, NOMBRE_DIFICULTAD, NOMBRE_ESTILO, otroEstilo } from './flujo';
import type { Accion, Dificultad } from './flujo';
import { Joystick } from './Joystick';
import { useEquipos } from '../online/useEquipos';
import { useOnline } from '../online/useOnline';
import { salaDeUrl } from '../online/sala';
import { Online } from './PantallaOnline';
import { Radio } from './Radio';
import {
  detalleRounds,
  detalleTiempo,
  NOMBRE_ROUNDS,
  NOMBRE_TIEMPO,
  segundosDeRound,
} from './opciones';
import { useMandos } from './useMandos';
import { useGameStore } from './store';
import { Opcion } from './Opcion';
import { useFlechas } from './useFlechas';
import { Volumen } from './Volumen';

type Vista = 'inicio' | 'online' | 'musica' | 'opciones' | 'controles';

const TITULO: Readonly<Record<Exclude<Vista, 'inicio'>, string>> = {
  online: 'Online',
  musica: 'Música',
  opciones: 'Opciones',
  controles: 'Controles',
};

export function Menu() {
  // Con un link de invitación, o si se cortó una sala, se abre directo en Online.
  const [vista, setVista] = useState<Vista>(() =>
    useOnline.getState().aviso ||
    useEquipos.getState().aviso ||
    // De una pelea por equipos se vuelve a la sala, que sigue abierta.
    useEquipos.getState().estado !== 'libre' ||
    salaDeUrl(window.location.search)
      ? 'online'
      : 'inicio',
  );
  /** De dónde se vino, para dejar el foco en la misma opción al volver. */
  const [ultima, setUltima] = useState<Vista>('inicio');
  const ir = (v: Vista) => {
    sonarEfecto('menu_elegir');
    setUltima(vista);
    setVista(v);
  };

  const volver = useCallback(() => {
    if (vista === 'inicio') return useJuego.getState().salir();
    if (vista === 'online') useEquipos.getState().salir();
    setUltima(vista);
    setVista('inicio');
  }, [vista]);
  useFlechas(volver);

  return (
    <div className="menu-arcade">
      <h1 className={vista === 'inicio' ? 'logo' : 'logo chico'}>
        <span>Se pudrió</span> <span>todo</span>
      </h1>
      {vista === 'inicio' ? (
        <Inicio ir={ir} foco={ultima} />
      ) : (
        <section className="menu-hoja" aria-label={TITULO[vista]}>
          <h2>{TITULO[vista]}</h2>
          {vista === 'online' && <Online />}
          {vista === 'musica' && <Radio />}
          {vista === 'opciones' && <Opciones />}
          {vista === 'controles' && <Controles />}
          <button
            autoFocus={vista !== 'online' && vista !== 'opciones'}
            className="secundario"
            onClick={volver}
          >
            Volver <kbd>Esc</kbd>
          </button>
        </section>
      )}
    </div>
  );
}

/** Cómo se juega de a dos según cuántos joysticks haya. */
const DE_A_DOS = ['En el mismo teclado', 'Joystick y teclado', 'Un joystick cada uno'];

function Inicio({ ir, foco }: { ir: (v: Vista) => void; foco: Vista }) {
  const despachar = useGameStore((s) => s.despachar);
  const dificultad = useGameStore((s) => s.flujo.dificultad);
  const estilo = useGameStore((s) => s.flujo.estilo);
  const mandos = useMandos((s) => s.lista.length);
  const id = useRadio((s) => s.id);
  const propias = useRadio((s) => s.propias);
  const tema =
    id === APAGADA ? 'Apagada' : (dialDe(propias).find((s) => s.id === id)?.nombre ?? '');
  const jugar = (accion: Accion) => () => {
    sonarEfecto('menu_elegir');
    despachar(accion);
  };
  return (
    <nav className="menu-lista" aria-label="Menú principal">
      <Opcion
        detalle={`Contra la CPU · ${NOMBRE_DIFICULTAD[dificultad]}`}
        foco={foco === 'inicio'}
        onClick={jugar({ tipo: 'jugar' })}
      >
        Jugar
      </Opcion>
      <Opcion detalle={DE_A_DOS[Math.min(2, mandos)]!} onClick={jugar({ tipo: 'dosJugadores' })}>
        2 jugadores
      </Opcion>
      <Opcion
        detalle="Uno contra uno o por equipos, cada uno en su compu"
        foco={foco === 'online'}
        onClick={() => ir('online')}
      >
        Online
      </Opcion>
      <Opcion detalle="Contra un muñeco, sin reloj" onClick={jugar({ tipo: 'practicar' })}>
        Práctica
      </Opcion>
      <Opcion
        detalle={DETALLE_ESTILO[estilo]}
        onClick={jugar({ tipo: 'estilo', valor: otroEstilo(estilo) })}
      >
        Pelea: {NOMBRE_ESTILO[estilo]}
      </Opcion>
      <Opcion detalle={tema} foco={foco === 'musica'} onClick={() => ir('musica')}>
        Música
      </Opcion>
      <Opcion
        detalle="Rounds, tiempo, dificultad y volumen"
        foco={foco === 'opciones'}
        onClick={() => ir('opciones')}
      >
        Opciones
      </Opcion>
      <Opcion
        detalle="Teclado y joystick"
        foco={foco === 'controles'}
        onClick={() => ir('controles')}
      >
        Controles
      </Opcion>
      <OpcionDeCelular />
      <Opcion
        detalle="Volver a elegir a qué jugar"
        onClick={() => {
          sonarEfecto('menu_elegir');
          useJuego.getState().salir();
        }}
      >
        Cambiar de juego
      </Opcion>
    </nav>
  );
}

function Opciones() {
  const despachar = useGameStore((s) => s.despachar);
  const dificultad = useGameStore((s) => s.flujo.dificultad);
  const opciones = useGameStore((s) => s.flujo.opciones);
  const [completa, setCompleta] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    const cambio = () => setCompleta(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', cambio);
    return () => document.removeEventListener('fullscreenchange', cambio);
  }, []);
  return (
    <div className="ajustes">
      <h3>Rounds</h3>
      <Eleccion
        nombre="Rounds"
        foco
        valor={opciones.rounds}
        opciones={NOMBRE_ROUNDS}
        alElegir={(rounds) => despachar({ tipo: 'opciones', valor: { ...opciones, rounds } })}
      />
      <p className="nota">{detalleRounds(opciones.rounds)}.</p>
      <h3>Tiempo del round</h3>
      <Eleccion
        nombre="Tiempo del round"
        valor={opciones.tiempo}
        opciones={NOMBRE_TIEMPO}
        alElegir={(tiempo) => despachar({ tipo: 'opciones', valor: { ...opciones, tiempo } })}
      />
      <p className="nota">
        {detalleTiempo(opciones.tiempo)}
        {segundosDeRound(opciones.tiempo) !== null && ', y más por equipos'}.
      </p>
      <h3>Dificultad de la CPU</h3>
      <Eleccion
        nombre="Dificultad de la CPU"
        valor={dificultad}
        opciones={NOMBRE_DIFICULTAD}
        alElegir={(valor: Dificultad) => despachar({ tipo: 'dificultad', valor })}
      />
      <h3>Volumen</h3>
      <Volumen />
      {document.fullscreenEnabled && (
        <>
          <h3>Pantalla</h3>
          <button
            className="secundario"
            onClick={() =>
              void (
                completa ? document.exitFullscreen() : document.documentElement.requestFullscreen()
              ).catch(() => undefined)
            }
          >
            {completa ? 'Salir de pantalla completa' : 'Pantalla completa'}
          </button>
        </>
      )}
    </div>
  );
}

const CUANTOS = { uno: '1 jugador', dos: '2 jugadores', mando: 'Joystick' } as const;

function Controles() {
  const [cuantos, setCuantos] = useState<keyof typeof CUANTOS>('uno');
  const mandos = useMandos((s) => s.lista.length);
  return (
    <>
      <Eleccion nombre="Qué controles" valor={cuantos} opciones={CUANTOS} alElegir={setCuantos} />
      {cuantos === 'uno' && <Ayuda />}
      {cuantos === 'dos' && (
        <>
          <AyudaDeADos />
          {mandos === 0 && (
            <p className="nota">
              Con un joystick conectado, uno lo usa y el otro juega con todo el teclado.
            </p>
          )}
        </>
      )}
      {cuantos === 'mando' && <Joystick salir={() => setCuantos('uno')} />}
    </>
  );
}

function Eleccion<T extends string>({
  nombre,
  valor,
  opciones,
  alElegir,
  foco = false,
}: {
  nombre: string;
  /** Al abrir la hoja se arranca parado en lo elegido. */
  foco?: boolean;
  valor: T;
  opciones: Readonly<Record<T, string>>;
  alElegir: (v: T) => void;
}) {
  return (
    <div className="eleccion" role="radiogroup" aria-label={nombre}>
      {(Object.keys(opciones) as T[]).map((o) => (
        <button
          key={o}
          role="radio"
          aria-checked={o === valor}
          autoFocus={foco && o === valor}
          className={o === valor ? '' : 'secundario'}
          onClick={() => alElegir(o)}
        >
          {opciones[o]}
        </button>
      ))}
    </div>
  );
}
