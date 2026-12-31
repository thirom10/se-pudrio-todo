/** Lo que comparten la sala de esta compu y la de otro: el título, el QR y quiénes están. */
import { useEffect } from 'react';
import type { CSSProperties } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { obtenerPersonaje } from '../../characters/registro';
import { MAX_JUGADORES, linkDeMando } from '../conexion/mensajes';
import { COLORES, COMPU, enLinea, jefeDe, juegaElTeclado, nombreDe, useMinis } from '../estado';
import { Qr } from './Qr';

export const Logo = ({ chico = false }: { chico?: boolean }) => (
  <h1 className={`logo ${chico ? 'chico' : 'mediano'}`}>
    <span>Mini</span> <span>juegos</span>
  </h1>
);

/** Abierto así, un celular no llega a esta compu. */
const soloAca = (): boolean => ['localhost', '127.0.0.1'].includes(window.location.hostname);

/** El QR para entrar con el celular. Anda igual en la compu que armó la sala y en las que entraron. */
export function Entrada({ titulo = 'Escaneá con el celular' }: { titulo?: string }) {
  const codigo = useMinis((s) => s.codigo);
  const error = useMinis((s) => s.error);
  const pagina = typeof window === 'undefined' ? 'https://juego.test/' : window.location.href;
  return (
    <section className="minis-entrada" aria-label="Entrar con el celular">
      <h2>{titulo}</h2>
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

export function Gente() {
  const jugadores = useMinis((s) => s.jugadores);
  const miran = useMinis((s) => s.miran);
  const yo = useMinis((s) => s.yo);
  const compu = useMinis((s) => s.compu);
  /** Con otras compus, hay que ver que el que armó la sala también juega: en la sala no camina. */
  const conCompu = useMinis(
    (s) => enLinea(s) && juegaElTeclado(s) && s.jugadores.length < MAX_JUGADORES,
  );
  const jefe = jefeDe(jugadores);
  // Suena cuando entra alguien, aunque nadie esté mirando.
  const cuantos = jugadores.length;
  useEffect(() => {
    if (cuantos > 0) sonarEfecto('campanita');
  }, [cuantos]);
  const son = cuantos + (conCompu ? 1 : 0);
  return (
    <ul className="minis-gente" aria-label="Quiénes están">
      {conCompu && (
        <li style={{ '--acento': COLORES[7] } as CSSProperties}>
          <strong>{compu.nombre || (yo === COMPU ? 'Vos' : 'El que armó la sala')}</strong>
          <small>{yo === COMPU ? 'En esta compu' : 'Armó la sala'}</small>
        </li>
      )}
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
              : j.id === yo
                ? 'Vos'
                : j.id === jefe
                  ? 'Maneja el menú'
                  : `${obtenerPersonaje(j.personaje)?.nombre}${j.pantalla ? ', en su compu' : ''}`}
          </small>
        </li>
      ))}
      {miran.map((m) => (
        <li key={m.id} className={m.conectado ? 'libre' : 'libre cortado'}>
          <strong>{m.nombre || 'Otra pantalla'}</strong>
          <small>{m.conectado ? 'Mira, y juegan con celulares' : 'Se cortó: esperando…'}</small>
        </li>
      ))}
      {son < MAX_JUGADORES && (
        <li className="libre">
          <strong>
            {son} de {MAX_JUGADORES}
          </strong>
          <small>Pueden entrar en cualquier momento</small>
        </li>
      )}
    </ul>
  );
}
