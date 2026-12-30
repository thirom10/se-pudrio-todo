/** Antes de jugar: quién, contra cuántos y a cuántas rondas. */
import { useEffect, useRef, useState } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { OpcionDeCelular } from '../../celulares/PanelDeCelulares';
import { useJuego } from '../../juegos/estado';
import { Fila } from '../../ui/Fila';
import { Opcion } from '../../ui/Opcion';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { Armado } from '../../local/Armado';
import { TeclasDeCadaUno } from '../../local/EnLaPausa';
import { useLocal } from '../../local/estado';
import { TECLAS_PARA_DOS } from '../controles';
import { REGLAS, useTanques } from '../estado';
import { useSala, vaDirectoAOnline } from '../online/useSala';
import { Ayuda } from './Ayuda';
import { FilaDelMouse } from './FilaDelMouse';
import { PuertaOnline } from './Online';
import { CUANTOS, DIFICULTADES, PERSONAJES, RONDAS } from './opciones';

type Vista = 'inicio' | 'local' | 'online' | 'ayuda' | 'musica';
const nada = () => {};

export function Entrada() {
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
        <Logo chico />
        <VariosEnEstaCompu volver={volver} />
      </div>
    );
  const titulo = vista === 'ayuda' ? 'Cómo se juega' : 'Música';
  return (
    <div className="menu-arcade garage">
      <Logo chico={vista !== 'inicio'} />
      {vista === 'inicio' ? (
        <Inicio ver={setVista} />
      ) : (
        <section className="menu-hoja tanques-hoja" aria-label={titulo}>
          <h2>{titulo}</h2>
          {vista === 'ayuda' ? (
            <>
              <Ayuda />
              <FilaDelMouse />
            </>
          ) : (
            <Radio />
          )}
          <Volver onClick={volver} />
        </section>
      )}
    </div>
  );
}

export const Logo = ({ chico = false }: { chico?: boolean }) => (
  <h1 className={`logo ${chico ? 'chico' : 'mediano'}`}>
    <span>Tanques</span> <span>al laberinto</span>
  </h1>
);

/** Quién juega con qué, para jugar con la pantalla dividida. */
function VariosEnEstaCompu({ volver }: { volver: () => void }) {
  const { meta, jugarLocal } = useTanques();
  return (
    <Armado
      reglas={REGLAS}
      detalle={`Gana el primero que junta ${meta} rondas`}
      alEmpezar={() => jugarLocal()}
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
  const { personaje, cuantos, meta, dificultad, elegir, jugarSolo } = useTanques();
  const ir = (v: Vista) => () => {
    sonarEfecto('menu_elegir');
    ver(v);
  };
  return (
    <nav className="menu-lista" aria-label="Tanques">
      <Opcion foco detalle="Hasta ocho, cada uno en su compu" onClick={ir('online')}>
        Online
      </Opcion>
      <Fila
        nombre="Quién"
        valor={personaje}
        opciones={PERSONAJES}
        alElegir={(v) => elegir({ personaje: v })}
      />
      <Fila
        nombre="Contra"
        valor={String(cuantos)}
        opciones={CUANTOS}
        alElegir={(v) => elegir({ cuantos: Number(v) })}
      />
      <Fila
        nombre="CPU"
        valor={dificultad}
        opciones={DIFICULTADES}
        alElegir={(v) => elegir({ dificultad: v })}
      />
      <Fila
        nombre="Gana"
        valor={String(meta)}
        opciones={RONDAS}
        alElegir={(v) => elegir({ meta: Number(v) })}
      />
      <Opcion
        detalle="Para practicar, contra la CPU"
        onClick={() => {
          sonarEfecto('menu_elegir');
          jugarSolo();
        }}
      >
        Jugar contra la CPU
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
      <Opcion detalle="Teclado, joystick, radar y poderes" onClick={ir('ayuda')}>
        Cómo se juega
      </Opcion>
      <OpcionDeCelular />
      <Opcion detalle="Radio y volumen" onClick={ir('musica')}>
        Música
      </Opcion>
      <Opcion detalle="Volver a elegir a qué jugar" onClick={() => useJuego.getState().salir()}>
        Cambiar de juego
      </Opcion>
    </nav>
  );
}
