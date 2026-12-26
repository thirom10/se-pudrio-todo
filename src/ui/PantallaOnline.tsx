/** Lo que se ve de una sala online: crearla o entrar, los avisos durante el juego y el ping. */
import { useEffect, useState } from 'react';
import { sonarEfecto } from '../audio/blips';
import { SERVIDOR } from '../online/config';
import type { Registro } from '../online/registro';
import { codigoDe, salaDeUrl } from '../online/sala';
import { useOnline } from '../online/useOnline';
import { useGameStore } from './store';

const linkDe = (codigo: string) => {
  const url = new URL(window.location.href);
  url.search = `?sala=${codigo}`;
  url.hash = '';
  return url.href;
};

/** Pantalla "Online" del menú. */
export function Online() {
  const estado = useOnline((s) => s.estado);
  const aviso = useOnline((s) => s.aviso);
  // Si se vuelve al menú sin haberse conectado, la sala se cierra.
  useEffect(
    () => () => {
      if (['creando', 'esperando', 'conectando'].includes(useOnline.getState().estado))
        useOnline.getState().salir();
    },
    [],
  );
  return (
    <div className="online">
      {aviso && (
        <p className="online-aviso" role="alert">
          {aviso}
        </p>
      )}
      {estado === 'libre' ? (
        <>
          {SERVIDOR ? (
            <Puerta />
          ) : (
            <p className="nota">Las salas todavía no están prendidas. Falta poco.</p>
          )}
          <PruebaDeLag />
        </>
      ) : estado === 'esperando' ? (
        <Invitacion />
      ) : (
        <p className="online-estado" role="status">
          {estado === 'creando' ? 'Abriendo la sala…' : 'Conectando con tu rival…'}
        </p>
      )}
    </div>
  );
}

/** Crear una sala o entrar a la de otro. */
function Puerta() {
  const { crear, entrar } = useOnline.getState();
  const [invitado] = useState(() => salaDeUrl(window.location.search));
  const [codigo, setCodigo] = useState(invitado);
  // El link sirve una sola vez: que al recargar no quiera entrar de nuevo.
  useEffect(() => {
    if (!invitado) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('sala');
    window.history.replaceState(null, '', url);
  }, [invitado]);
  return (
    <>
      <form
        className="online-entrar"
        onSubmit={(e) => {
          e.preventDefault();
          sonarEfecto('menu_elegir');
          void entrar(codigo);
        }}
      >
        <label htmlFor="codigo">
          {invitado ? 'Te invitaron a pelear' : '¿Te pasaron un código?'}
        </label>
        <div>
          <input
            id="codigo"
            type="text"
            value={codigo}
            onChange={(e) => setCodigo(codigoDe(e.target.value))}
            placeholder="CÓDIGO"
            autoComplete="off"
            spellCheck={false}
            // Un poco más que un código, para poder pegar el link entero.
            maxLength={200}
          />
          <button type="submit" autoFocus={!!invitado} className={invitado ? '' : 'secundario'}>
            Entrar
          </button>
        </div>
      </form>
      <button
        autoFocus={!invitado}
        className={invitado ? 'secundario' : ''}
        onClick={() => {
          sonarEfecto('menu_elegir');
          void crear();
        }}
      >
        Crear una sala
      </button>
    </>
  );
}

function Invitacion() {
  const codigo = useOnline((s) => s.codigo) ?? '';
  const [copiado, setCopiado] = useState(false);
  const link = linkDe(codigo);
  return (
    <>
      <p>Pasale el link (o el código) a tu amigo:</p>
      <strong className="online-codigo">{codigo}</strong>
      <button
        autoFocus
        onClick={() =>
          void navigator.clipboard.writeText(link).then(
            () => setCopiado(true),
            () => window.prompt('Copiá el link:', link),
          )
        }
      >
        {copiado ? '¡Copiado!' : 'Copiar el link'}
      </button>
      <p className="online-estado" role="status">
        Esperando a que entre…
      </p>
    </>
  );
}

const PINGS = [
  [40, 'Misma ciudad'],
  [90, 'Otra provincia'],
  [180, 'Otro país'],
] as const;

/** Para sentir cómo se juega con demora sin necesitar a nadie. */
function PruebaDeLag() {
  const { probarLag } = useOnline.getState();
  return (
    <div className="ajustes">
      <h3>Probar solo cómo se siente el lag</h3>
      <div className="eleccion">
        {PINGS.map(([ping, nombre]) => (
          <button
            key={ping}
            className="secundario"
            onClick={() => {
              sonarEfecto('menu_elegir');
              probarLag(ping);
            }}
          >
            {nombre} <small>{ping} ms</small>
          </button>
        ))}
      </div>
    </div>
  );
}

const guardarRegistro = (r: Registro) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(r)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `desfase-${r.p1}-${r.p2}-J${r.yo}.json`;
  link.click();
  URL.revokeObjectURL(url);
};

/** Ping y avisos encima del juego mientras se está en una sala. */
export function AvisosOnline() {
  const estado = useOnline((s) => s.estado);
  const ping = useOnline((s) => s.ping);
  const lag = useOnline((s) => s.lag);
  const frenada = useOnline((s) => s.frenada);
  const miVoto = useOnline((s) => s.miVoto);
  const suVoto = useOnline((s) => s.suVoto);
  const desfase = useOnline((s) => s.desfase);
  const { pantalla, modo } = useGameStore((s) => s.flujo);
  const { salir } = useOnline.getState();

  if (lag !== null && pantalla === 'pelea')
    return <div className="online-ping">Lag de prueba: {lag} ms</div>;
  if (modo !== 'online') return null;

  if (desfase)
    return (
      <div className="panel online-desfase" role="alertdialog" aria-label="Se desfasaron">
        <h2>Se desfasaron las pantallas</h2>
        <p>
          Cada uno estaba viendo una pelea distinta. Es un error del juego: guarden el registro los
          dos y pásenselo a quien lo programa.
        </p>
        <button autoFocus onClick={() => guardarRegistro(desfase)}>
          Guardar el registro
        </button>
        <button className="secundario" onClick={() => salir()}>
          Salir de la sala
        </button>
      </div>
    );

  const texto =
    estado === 'cortado'
      ? 'Se cortó la conexión. Reconectando…'
      : pantalla === 'pelea' && frenada
        ? 'Esperando a tu rival…'
        : pantalla === 'victoria' && miVoto
          ? 'Esperando a que decida tu rival…'
          : pantalla === 'victoria' && suVoto
            ? suVoto === 'revancha'
              ? 'Tu rival quiere la revancha'
              : 'Tu rival quiere cambiar de personaje'
            : null;
  return (
    <>
      {ping !== null && <div className="online-ping">{ping} ms</div>}
      {texto && (
        <div className="online-cartel" role="status">
          {texto}
          {(estado === 'cortado' || pantalla === 'victoria') && (
            <button className="secundario" onClick={() => salir()}>
              Salir de la sala
            </button>
          )}
        </div>
      )}
    </>
  );
}
