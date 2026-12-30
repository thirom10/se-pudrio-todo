/** Antes de pelear: quién, dónde y contra cuántos. */
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { OpcionDeCelular } from '../../celulares/PanelDeCelulares';
import { obtenerPersonaje } from '../../characters/registro';
import { useJuego } from '../../juegos/estado';
import { Fila } from '../../ui/Fila';
import { Opcion } from '../../ui/Opcion';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { Armado } from '../../local/Armado';
import { TeclasDeCadaUno } from '../../local/EnLaPausa';
import { useLocal } from '../../local/estado';
import { TECLAS_PARA_DOS } from '../controles';
import { REGLAS, useBardo } from '../estado';
import { useSala, vaDirectoAOnline } from '../online/useSala';
import { Ayuda } from './Ayuda';
import { PuertaOnline } from './Online';
import { CUANTOS, CUANTO_DURA, ESCENARIOS, PERSONAJES } from './opciones';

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
  const titulo = vista === 'ayuda' ? 'Cómo se pelea' : 'Música';
  return (
    <div className="menu-arcade garage">
      <Logo chico={vista !== 'inicio'} />
      {vista === 'inicio' ? (
        <Inicio ver={setVista} />
      ) : (
        <section className="menu-hoja bardo-hoja" aria-label={titulo}>
          <h2>{titulo}</h2>
          {vista === 'ayuda' ? <Ayuda /> : <Radio />}
          <Volver onClick={volver} />
        </section>
      )}
    </div>
  );
}

export const Logo = ({ chico = false }: { chico?: boolean }) => (
  <h1 className={`logo ${chico ? 'chico' : 'mediano'}`}>
    <span>Todos</span> <span>contra todos</span>
  </h1>
);

/** Quién juega con qué, para pelear con la pantalla dividida. */
function VariosEnEstaCompu({ volver }: { volver: () => void }) {
  const { escenario, tiempo, pelearLocal } = useBardo();
  const dura = CUANTO_DURA.find(([s]) => s === String(tiempo))?.[1].toLowerCase();
  return (
    <Armado
      reglas={REGLAS}
      detalle={`${ESCENARIOS.find(([id]) => id === escenario)?.[1]} · ${dura}`}
      alEmpezar={() => pelearLocal()}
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
  const { personaje, escenario, cuantos, tiempo, elegir, pelearSolo } = useBardo();
  const ir = (v: Vista) => () => {
    sonarEfecto('menu_elegir');
    ver(v);
  };
  return (
    <>
      <nav className="menu-lista" aria-label="Todos contra todos">
        <Opcion foco detalle="Hasta ocho, cada uno en su compu" onClick={ir('online')}>
          Online
        </Opcion>
        <Fila
          nombre="Peleador"
          valor={personaje}
          opciones={PERSONAJES}
          alElegir={(v) => elegir({ personaje: v })}
        />
        <Fila
          nombre="Lugar"
          valor={escenario}
          opciones={ESCENARIOS}
          alElegir={(v) => elegir({ escenario: v })}
        />
        <Fila
          nombre="Contra"
          valor={String(cuantos)}
          opciones={CUANTOS}
          alElegir={(v) => elegir({ cuantos: Number(v) })}
        />
        <Fila
          nombre="Tiempo"
          valor={String(tiempo)}
          opciones={CUANTO_DURA}
          alElegir={(v) => elegir({ tiempo: Number(v) })}
        />
        <Opcion
          detalle="Para practicar, contra la CPU"
          onClick={() => {
            sonarEfecto('menu_elegir');
            pelearSolo();
          }}
        >
          Pelear contra la CPU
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
        <Opcion detalle="Teclado, joystick y agarres" onClick={ir('ayuda')}>
          Cómo se pelea
        </Opcion>
        <OpcionDeCelular />
        <Opcion detalle="Radio y volumen" onClick={ir('musica')}>
          Música
        </Opcion>
        <Opcion detalle="Volver a elegir a qué jugar" onClick={() => useJuego.getState().salir()}>
          Cambiar de juego
        </Opcion>
      </nav>
      <PlacaDePeleador id={personaje} />
    </>
  );
}

const STATS = [
  ['velocidad', 'Velocidad'],
  ['fuerza', 'Fuerza'],
  ['aguante', 'Aguante'],
] as const;

export function PlacaDePeleador({ id }: { id: string }) {
  const ficha = obtenerPersonaje(id);
  if (!ficha) return null;
  return (
    <section
      className="placa placa-2 bardo-placa"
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
