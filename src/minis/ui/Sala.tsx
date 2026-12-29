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
import { CPU, RONDAS, impedimento, jefeDe, nombreDe, useMinis } from '../estado';
import type { Cual } from '../estado';
import { MINIS } from '../juegos/registro';
import { nombreDeCpu } from '../vistas';
import { Qr } from './Qr';

const CUALES: readonly (readonly [Cual, string])[] = [
  ['mezcla', 'Todos mezclados'],
  ...MINIS.map((m) => [m.id as Cual, m.nombre] as const),
];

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
  const volver = () => (musica ? setMusica(false) : useJuego.getState().salir());
  useFlechas(volver);
  const abriendo = useMinis((s) => s.fase === 'abriendo');
  return (
    <div className="menu-arcade garage minis-sala">
      <Logo chico={musica} />
      {musica ? (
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
  const { cual, rondas, cpu, conTeclado, elegir, empezar, renovar } = useMinis();
  const jugadores = useMinis((s) => s.jugadores);
  const falta = impedimento({ jugadores, cual });
  /** Tocaron Empezar y no se puede: el porqué va grande, no solo en el renglón. */
  const [negado, setNegado] = useState(false);
  const solos = jefeDe(jugadores) === null;
  return (
    <nav className="menu-lista" aria-label="Mini juegos">
      <Opcion
        foco
        detalle={falta ?? (solos ? 'Con el teclado, contra la CPU' : '¡Vamos!')}
        onClick={() => {
          sonarEfecto(falta ? 'menu_negado' : 'menu_elegir');
          setNegado(!!falta);
          empezar();
        }}
      >
        Empezar
      </Opcion>
      {negado && falta && (
        <p className="online-aviso" role="alert">
          {falta}
        </p>
      )}
      <Fila nombre="Jugar" valor={cual} opciones={CUALES} alElegir={(v) => elegir({ cual: v })} />
      <Fila
        nombre="Rondas"
        valor={String(rondas)}
        opciones={RONDAS.map((n) => [String(n), String(n)] as const)}
        alElegir={(v) => elegir({ rondas: Number(v) })}
      />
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
