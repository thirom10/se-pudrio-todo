/** Antes de correr: quién, en qué pista y contra qué rivales. */
import { useEffect, useRef, useState } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { OpcionDeCelular } from '../../celulares/PanelDeCelulares';
import { personajesJugables } from '../../characters/registro';
import { useJuego } from '../../juegos/estado';
import { NOMBRE_DIFICULTAD } from '../../ui/flujo';
import { Opcion } from '../../ui/Opcion';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { Armado } from '../../local/Armado';
import { TeclasDeCadaUno } from '../../local/EnLaPausa';
import { useLocal } from '../../local/estado';
import { TECLAS_PARA_DOS } from '../controles';
import { REGLAS, VUELTAS, modoLocal, useCarreras } from '../estado';
import { useSala, vaDirectoAOnline } from '../online/useSala';
import type { Dificultad, Modo } from '../motor/tipos';
import { obtenerPista, pistas } from '../pistas/registro';
import { MODOS } from './modos';
import { AyudaDeManejo } from './AyudaDeManejo';
import { Fila } from '../../ui/Fila';
import { PuertaOnline } from './Online';
import { PlacaDeCorredor, PlacaDePista } from './Placas';

const CORREDORES = personajesJugables.map((f) => [f.id, f.nombre] as const);
const PISTAS = pistas.map((p) => [p.id, p.nombre] as const);
const DETALLES: Readonly<Record<Modo, string>> = {
  carrera: `${VUELTAS} vueltas`,
  eliminacion: 'En cada vuelta queda afuera el último',
  contrarreloj: 'Sin rivales, contra tu mejor vuelta',
};
const RIVALES = Object.entries(NOMBRE_DIFICULTAD) as [Dificultad, string][];

type Vista = 'inicio' | 'local' | 'online' | 'ayuda' | 'musica';
const nada = () => {};

export function Garage() {
  const [vista, setVista] = useState<Vista>(() =>
    vaDirectoAOnline() ? 'online' : useLocal.getState().armando ? 'local' : 'inicio',
  );
  const volver = () => {
    if (vista === 'inicio') useJuego.getState().salir();
    else {
      if (vista === 'online') useSala.setState({ aviso: null });
      if (vista === 'local') useLocal.setState({ armando: false });
      setVista('inicio');
    }
  };
  // La puerta del online escucha Esc por su cuenta.
  useFlechas(vista === 'online' ? nada : volver);
  if (vista === 'online') return <PuertaOnline volver={volver} />;
  if (vista === 'local')
    return (
      <div className="menu-arcade garage">
        <h1 className="logo chico">
          <span>Se pudrió</span> <span>la carrera</span>
        </h1>
        <VariosEnElGarage volver={volver} />
      </div>
    );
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

/** Quién juega con qué, para correr con la pantalla dividida en la pista elegida. */
function VariosEnElGarage({ volver }: { volver: () => void }) {
  const { pista, modo, largarLocal } = useCarreras();
  return (
    <Armado
      reglas={REGLAS}
      detalle={`${obtenerPista(pista)?.nombre} · ${MODOS.find(([id]) => id === modoLocal(modo))![1].toLowerCase()}`}
      alEmpezar={() => largarLocal()}
      volver={volver}
    >
      <TeclasDeCadaUno filas={TECLAS_PARA_DOS} />
    </Armado>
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
  const { corredor, pista, dificultad, modo, elegir, largar } = useCarreras();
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
        <Fila nombre="Modo" valor={modo} opciones={MODOS} alElegir={(v) => elegir({ modo: v })} />
        {modo !== 'contrarreloj' && (
          <Fila
            nombre="Rivales"
            valor={dificultad}
            opciones={RIVALES}
            alElegir={(v) => elegir({ dificultad: v })}
          />
        )}
        <Opcion
          detalle={DETALLES[modo]}
          onClick={() => {
            sonarEfecto('menu_elegir');
            largar();
          }}
        >
          ¡A correr!
        </Opcion>
        <Opcion
          detalle="Pantalla dividida: hasta cuatro, con joystick, teclado o celular"
          onClick={() => {
            useLocal.getState().preparar(REGLAS);
            ir('local')();
          }}
        >
          Varios en esta compu
        </Opcion>
        <Opcion detalle="Con amigos, cada uno en su compu" onClick={ir('online')}>
          Online
        </Opcion>
        <Opcion detalle="Teclado, joystick y poderes" onClick={ir('ayuda')}>
          Cómo se maneja
        </Opcion>
        <OpcionDeCelular />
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
