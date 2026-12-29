/** La sala: el QR, quiénes entraron y a qué se va a jugar. */
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { obtenerPersonaje } from '../../characters/registro';
import { useJuego } from '../../juegos/estado';
import { Fila } from '../../ui/Fila';
import { Opcion } from '../../ui/Opcion';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { MAX_JUGADORES, linkDeMando } from '../conexion/mensajes';
import { CPU, jefeDe, nombreDe, useMinis } from '../estado';
import { nombreDeCpu } from '../vistas';
import { ElegirJuegos } from './ElegirJuegos';
import { Qr } from './Qr';

const TECLADO = [
  ['no', 'Solo celulares'],
  ['si', 'Juega uno acá'],
] as const;

export const Logo = ({ chico = false }: { chico?: boolean }) => (
  <h1 className={`logo ${chico ? 'chico' : 'mediano'}`}>
    <span>Mini</span> <span>juegos</span>
  </h1>
);

export function Sala() {
  const [musica, setMusica] = useState(false);
  const eligiendo = useMinis((s) => s.fase === 'sala' && s.eligiendo);
  const volver = () => {
    if (eligiendo) useMinis.getState().elegirJuegos(false);
    else if (musica) setMusica(false);
    else useJuego.getState().salir();
  };
  useFlechas(volver);
  const abriendo = useMinis((s) => s.fase === 'abriendo');
  return (
    <div className="menu-arcade garage minis-sala">
      <Logo chico={musica || eligiendo} />
      {eligiendo ? (
        <>
          <ElegirJuegos />
          <Gente />
        </>
      ) : musica ? (
        <section className="menu-hoja" aria-label="Música">
          <h2>Música</h2>
          <Radio />
          <button className="secundario" onClick={volver}>
            Volver <kbd>Esc</kbd>
          </button>
        </section>
      ) : abriendo ? (
        <Abriendo />
      ) : (
        <>
          <Menu verMusica={() => setMusica(true)} />
          <Entrada />
          <Gente />
        </>
      )}
    </div>
  );
}

function Abriendo() {
  const error = useMinis((s) => s.error);
  const { abrir } = useMinis.getState();
  return (
    <section className="menu-hoja">
      {error ? (
        <>
          <p className="online-aviso" role="alert">
            {error}
          </p>
          <button autoFocus onClick={() => void abrir()}>
            Probar de nuevo
          </button>
          <button className="secundario" onClick={() => useJuego.getState().salir()}>
            Volver <kbd>Esc</kbd>
          </button>
        </>
      ) : (
        <p className="online-estado" role="status">
          Abriendo la sala…
        </p>
      )}
    </section>
  );
}

function Menu({ verMusica }: { verMusica: () => void }) {
  const { cpu, conTeclado, elegir, elegirJuegos, renovar } = useMinis();
  const jugadores = useMinis((s) => s.jugadores);
  const solos = jefeDe(jugadores) === null;
  return (
    <nav className="menu-lista" aria-label="Mini juegos">
      <Opcion
        foco
        detalle={solos ? 'Con el teclado, contra la CPU' : 'Elegís los juegos y arranca'}
        onClick={() => {
          sonarEfecto('menu_elegir');
          elegirJuegos(true);
        }}
      >
        Empezar
      </Opcion>
      <Fila
        nombre="CPU"
        valor={String(cpu)}
        opciones={CPU.map((n) => [String(n), nombreDeCpu(n)] as const)}
        alElegir={(v) => elegir({ cpu: Number(v) })}
      />
      {!solos && (
        <Fila
          nombre="Teclado"
          valor={conTeclado ? 'si' : 'no'}
          opciones={TECLADO}
          alElegir={(v) => elegir({ conTeclado: v === 'si' })}
        />
      )}
      <Opcion detalle="Si el QR no anda más" onClick={() => void renovar()}>
        Cambiar el código
      </Opcion>
      <Opcion detalle="Radio y volumen" onClick={verMusica}>
        Música
      </Opcion>
      <Opcion detalle="Volver a elegir a qué jugar" onClick={() => useJuego.getState().salir()}>
        Cambiar de juego
      </Opcion>
    </nav>
  );
}

/** Abierto así, un celular no llega a esta compu. */
const soloAca = (): boolean => ['localhost', '127.0.0.1'].includes(window.location.hostname);

function Entrada() {
  const codigo = useMinis((s) => s.codigo);
  const error = useMinis((s) => s.error);
  const pagina = typeof window === 'undefined' ? 'https://juego.test/' : window.location.href;
  return (
    <section className="minis-entrada" aria-label="Entrar con el celular">
      <h2>Escaneá con el celular</h2>
      <Qr texto={linkDeMando(pagina, codigo)} />
      <p>
        O entrá a esta web desde el celular y poné{' '}
        <strong className="online-codigo">{codigo}</strong>
      </p>
      {error && <p role="alert">{error}</p>}
      {typeof window !== 'undefined' && soloAca() && (
        <p className="minis-aviso">
          Abriste el juego como localhost y los celulares no llegan ahí. Se prueba con{' '}
          <code>npm run celulares</code>.
        </p>
      )}
    </section>
  );
}

function Gente() {
  const jugadores = useMinis((s) => s.jugadores);
  const jefe = jefeDe(jugadores);
  // Suena cuando entra alguien, aunque nadie esté mirando.
  const cuantos = jugadores.length;
  useEffect(() => {
    if (cuantos > 0) sonarEfecto('campanita');
  }, [cuantos]);
  return (
    <ul className="minis-gente" aria-label="Quiénes están">
      {jugadores.map((j) => (
        <li
          key={j.id}
          className={j.conectado ? '' : 'cortado'}
          style={{ '--acento': j.color } as CSSProperties}
        >
          <strong>{nombreDe(j)}</strong>
          <small>
            {!j.conectado
              ? 'Se cortó: esperando…'
              : j.id === jefe
                ? 'Maneja el menú'
                : obtenerPersonaje(j.personaje)?.nombre}
          </small>
        </li>
      ))}
      {jugadores.length < MAX_JUGADORES && (
        <li className="libre">
          <strong>
            {jugadores.length} de {MAX_JUGADORES}
          </strong>
          <small>Pueden entrar en cualquier momento</small>
        </li>
      )}
    </ul>
  );
}
