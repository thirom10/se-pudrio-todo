/** Lo que se ve de una sala online: crearla o entrar, los avisos durante el juego y el ping. */
import { useEffect, useState } from 'react';
import { sonarEfecto } from '../audio/blips';
import { SERVIDOR } from '../online/config';
import type { Registro } from '../online/registro';
import { codigoDe, salaDeUrl } from '../online/sala';
import { MAX_POR_EQUIPO, type RegistroDeEquipos } from '../online/equipos';
import { JEFE } from '../online/grupo';
import { useEquipos } from '../online/useEquipos';
import { useOnline } from '../online/useOnline';
import { SalaDeEquipos } from './SalaDeEquipos';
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
  const avisoDeDos = useOnline((s) => s.aviso);
  const porEquipos = useEquipos((s) => s.estado !== 'libre');
  const avisoDeEquipos = useEquipos((s) => s.aviso);
  const aviso = avisoDeEquipos ?? avisoDeDos;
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
      {porEquipos ? (
        <SalaDeEquipos linkDe={linkDe} />
      ) : estado === 'libre' ? (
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
  const { crear: crearPorEquipos, ponerNombre } = useEquipos.getState();
  const nombre = useEquipos((s) => s.nombre);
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
          useEquipos.setState({ aviso: null });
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
          useEquipos.setState({ aviso: null });
          void crear();
        }}
      >
        Crear una sala para dos
      </button>
      <button
        className="secundario"
        onClick={() => {
          sonarEfecto('menu_elegir');
          useOnline.setState({ aviso: null });
          void crearPorEquipos();
        }}
      >
        Crear una sala por equipos{' '}
        <small>
          hasta {MAX_POR_EQUIPO} contra {MAX_POR_EQUIPO}
        </small>
      </button>
      <div className="online-entrar online-nombre">
        <label htmlFor="nombre">Tu nombre, para que te vean tus amigos</label>
        <input
          id="nombre"
          type="text"
          defaultValue={nombre}
          onChange={(e) => ponerNombre(e.target.value)}
          placeholder="Jugador"
          autoComplete="off"
          spellCheck={false}
          maxLength={12}
        />
      </div>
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

const guardarRegistro = (r: Registro | RegistroDeEquipos) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(r)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  const quienes = 'p1' in r ? `${r.p1}-${r.p2}` : 'equipos';
  link.download = `desfase-${quienes}-J${r.yo}.json`;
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

  if (modo === 'equipos') return <AvisosDeEquipos />;
  if (lag !== null && pantalla === 'pelea')
    return <div className="online-ping">Lag de prueba: {lag} ms</div>;
  if (modo !== 'online') return null;

  if (desfase) return <Desfasados registro={desfase} salir={salir} />;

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

function Desfasados({
  registro,
  salir,
}: {
  registro: Registro | RegistroDeEquipos;
  salir: () => void;
}) {
  return (
    <div className="panel online-desfase" role="alertdialog" aria-label="Se desfasaron">
      <h2>Se desfasaron las pantallas</h2>
      <p>
        Cada uno estaba viendo una pelea distinta. Es un error del juego: guarden el registro todos
        y pásenselo a quien lo programa.
      </p>
      <button autoFocus onClick={() => guardarRegistro(registro)}>
        Guardar el registro
      </button>
      <button className="secundario" onClick={() => salir()}>
        Salir de la sala
      </button>
    </div>
  );
}

/** Lo mismo que `AvisosOnline`, para las salas por equipos. */
function AvisosDeEquipos() {
  const { yo, jugadores, puestos, ping, cortado, esperando, desfase } = useEquipos();
  const { salir, seguirSin } = useEquipos.getState();
  const pantalla = useGameStore((s) => s.flujo.pantalla);
  if (desfase) return <Desfasados registro={desfase} salir={salir} />;
  const nombre = (numero: number) =>
    puestos?.flat().find((p) => p.numero === numero)?.nombre ?? 'alguien';
  const yaVote = !!jugadores.find((j) => j.numero === yo)?.voto;
  const faltan = jugadores.filter(
    (j) => !j.voto && j.numero !== yo && puestos?.flat().some((p) => p.numero === j.numero),
  );
  const texto = cortado
    ? 'Se te cortó la conexión. Reconectando…'
    : pantalla === 'pelea' && esperando !== null
      ? `Esperando a ${nombre(esperando)}…`
      : pantalla === 'victoria' && yaVote
        ? `Falta que elija: ${faltan.map((j) => j.nombre).join(', ')}`
        : null;
  return (
    <>
      {ping !== null && <div className="online-ping">{ping} ms</div>}
      {texto && (
        <div className="online-cartel" role="status">
          {texto}
          {pantalla === 'pelea' && esperando !== null && yo === JEFE && !cortado && (
            <button className="secundario" onClick={() => seguirSin(esperando)}>
              Seguir sin {nombre(esperando)}
            </button>
          )}
          {(cortado || pantalla === 'victoria') && (
            <button className="secundario" onClick={() => salir()}>
              Salir de la sala
            </button>
          )}
        </div>
      )}
    </>
  );
}
