/** Menú principal estilo arcade: la lista de opciones y las pantallas de Música, Opciones y Controles. */
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { sonarEfecto } from '../audio/blips';
import { useRadio, APAGADA, dialDe } from '../audio/radio';
import { Ayuda, AyudaDeADos } from './Ayuda';
import { NOMBRE_DIFICULTAD } from './flujo';
import type { Accion, Dificultad } from './flujo';
import { Joystick } from './Joystick';
import { useOnline } from '../online/useOnline';
import { salaDeUrl } from '../online/sala';
import { Online } from './PantallaOnline';
import { Radio } from './Radio';
import { useMandos } from './useMandos';
import { useGameStore } from './store';
import { moverFoco } from './useMandoMenu';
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
    useOnline.getState().aviso || salaDeUrl(window.location.search) ? 'online' : 'inicio',
  );
  /** De dónde se vino, para dejar el foco en la misma opción al volver. */
  const [ultima, setUltima] = useState<Vista>('inicio');
  const ir = (v: Vista) => {
    sonarEfecto('menu_elegir');
    setUltima(vista);
    setVista(v);
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // Escribiendo el código, W y S son letras.
      const escribe = e.target instanceof HTMLInputElement && e.target.type === 'text';
      if (escribe && e.code.startsWith('Key')) return;
      const paso = ['ArrowDown', 'KeyS'].includes(e.code)
        ? 1
        : ['ArrowUp', 'KeyW'].includes(e.code)
          ? -1
          : 0;
      if (paso) {
        e.preventDefault();
        moverFoco(paso);
      } else if (e.code === 'Escape' && vista !== 'inicio') {
        setUltima(vista);
        setVista('inicio');
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [vista]);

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
            autoFocus={vista !== 'online'}
            className="secundario"
            onClick={() => {
              setUltima(vista);
              setVista('inicio');
            }}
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
        detalle="Con un amigo, cada uno en su compu"
        foco={foco === 'online'}
        onClick={() => ir('online')}
      >
        Online
      </Opcion>
      <Opcion detalle="Contra un muñeco, sin reloj" onClick={jugar({ tipo: 'practicar' })}>
        Práctica
      </Opcion>
      <Opcion detalle={tema} foco={foco === 'musica'} onClick={() => ir('musica')}>
        Música
      </Opcion>
      <Opcion
        detalle="Dificultad, volumen y pantalla"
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
    </nav>
  );
}

function Opcion({
  children,
  detalle,
  foco = false,
  onClick,
}: {
  children: ReactNode;
  detalle: string;
  foco?: boolean;
  onClick: () => void;
}) {
  // El foco inicial no hace ruido; los que vienen después, sí.
  const callado = useRef(foco);
  return (
    <button
      className="opcion"
      autoFocus={foco}
      onClick={onClick}
      onMouseEnter={(e) => e.currentTarget.focus()}
      onFocus={() => {
        if (callado.current) callado.current = false;
        else sonarEfecto('menu_mover');
      }}
    >
      <span className="opcion-nombre">{children}</span>
      <small>{detalle}</small>
    </button>
  );
}

function Opciones() {
  const despachar = useGameStore((s) => s.despachar);
  const dificultad = useGameStore((s) => s.flujo.dificultad);
  const [completa, setCompleta] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    const cambio = () => setCompleta(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', cambio);
    return () => document.removeEventListener('fullscreenchange', cambio);
  }, []);
  return (
    <div className="ajustes">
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
}: {
  nombre: string;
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
          className={o === valor ? '' : 'secundario'}
          onClick={() => alElegir(o)}
        >
          {opciones[o]}
        </button>
      ))}
    </div>
  );
}
