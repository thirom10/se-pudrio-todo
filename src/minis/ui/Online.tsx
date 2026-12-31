/** Jugar desde otra casa: invitar, entrar a la sala de otro y esperar ahí a que arranque. */
import { useEffect, useState } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { personajesJugables } from '../../characters/registro';
import { useJuego } from '../../juegos/estado';
import { codigoDe, salaDeUrl } from '../../online/sala';
import { Fila } from '../../ui/Fila';
import { useFlechas } from '../../ui/useFlechas';
import { emotesDe } from '../emotes';
import { MAX_JUGADORES, MAX_NOMBRE, limpiarNombre, linkDeSala } from '../conexion/mensajes';
import type { Pantalla } from '../conexion/mensajes';
import { useMinis } from '../estado';
import { miniDe, TODOS } from '../juegos/registro';
import { guardarNombre, useInvitado } from '../online/invitado';
import { Entrada, Gente, Logo } from './comunes';

const nada = () => {};
const pagina = () => (typeof window === 'undefined' ? 'https://juego.test/' : window.location.href);
const invitacion = (): string =>
  typeof window === 'undefined' ? '' : salaDeUrl(window.location?.search ?? '');

const PERSONAJES = [
  ['', 'El que quede'],
  ...personajesJugables.map((f) => [f.id, f.nombre] as const),
] as const;
const MODOS: readonly (readonly [Pantalla, string])[] = [
  ['juega', 'Con el teclado'],
  ['mira', 'Con celulares'],
];

function Nombre({ valor, alCambiar }: { valor: string; alCambiar: (v: string) => void }) {
  return (
    <div className="online-entrar online-nombre">
      <label htmlFor="nombre">Cómo te dicen (opcional)</label>
      <div>
        <input
          id="nombre"
          type="text"
          value={valor}
          onChange={(e) => alCambiar(limpiarNombre(e.target.value))}
          maxLength={MAX_NOMBRE}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
    </div>
  );
}

/** En la compu que armó la sala: el link para los de las otras casas, y pasarse a la sala de otro. */
export function Invitar({ volver }: { volver: () => void }) {
  const codigo = useMinis((s) => s.codigo);
  const compu = useMinis((s) => s.compu);
  const { elegir } = useMinis.getState();
  const [copiado, setCopiado] = useState(false);
  const link = linkDeSala(pagina(), codigo);
  return (
    <section className="menu-hoja minis-online" aria-label="Jugar online">
      <h2>Jugar online</h2>
      <div className="online">
        <p>Pasales este link: cada uno lo abre en su compu y ve el juego en su pantalla.</p>
        <div className="sala-codigo">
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
            {copiado ? '¡Link copiado!' : 'Copiar el link'}
          </button>
        </div>
        <p>
          Entre todas las casas juegan hasta {MAX_JUGADORES}, con teclado o con el celular. Vos
          elegís los juegos y arrancás.
        </p>
        <Nombre
          valor={compu.nombre}
          alCambiar={(nombre) => {
            guardarNombre(nombre);
            elegir({ compu: { ...compu, nombre } });
          }}
        />
        <Fila
          nombre="Sos"
          valor={compu.personaje}
          opciones={PERSONAJES}
          alElegir={(personaje) => elegir({ compu: { ...compu, personaje } })}
        />
      </div>
      <button
        className="secundario"
        onClick={() => {
          useMinis.getState().cerrar();
          useMinis.setState({ fase: 'puerta' });
        }}
      >
        Entrar a la sala de otro
      </button>
      <button className="secundario" onClick={volver}>
        Volver <kbd>Esc</kbd>
      </button>
    </section>
  );
}

/** Con el link de otro, o con su código. */
export function Puerta() {
  const { estado, motivo, nombre, personaje, modo, elegir, entrar, salir } = useInvitado();
  const [invitado] = useState(invitacion);
  const [codigo, setCodigo] = useState(invitado || useInvitado.getState().codigo);
  const volver = () => {
    if (estado !== 'libre') return salir();
    olvidarLink();
    void useMinis.getState().abrir();
  };
  useFlechas(volver);
  return (
    <div className="menu-arcade garage minis-sala">
      <Logo chico />
      <section className="menu-hoja minis-online" aria-label="Entrar a una sala">
        <h2>{invitado ? 'Te invitaron' : 'Entrar a una sala'}</h2>
        <div className="online">
          {motivo && (
            <p className="online-aviso" role="alert">
              {motivo}
            </p>
          )}
          {estado !== 'libre' ? (
            <p className="online-estado" role="status">
              {estado === 'volviendo' ? 'Volviendo a la sala…' : 'Entrando a la sala…'}
            </p>
          ) : (
            <>
              <Nombre valor={nombre} alCambiar={(v) => elegir({ nombre: v })} />
              <Fila
                nombre="Sos"
                valor={personaje}
                opciones={PERSONAJES}
                alElegir={(v) => elegir({ personaje: v })}
              />
              <Fila
                nombre="Jugás"
                valor={modo}
                opciones={MODOS}
                alElegir={(v) => elegir({ modo: v })}
              />
              <p>
                {modo === 'juega'
                  ? 'Jugás vos solo en esta compu. En algunos juegos la pantalla muestra algo secreto.'
                  : 'Esta compu muestra el juego, y cada uno entra con su celular escaneando el QR.'}
              </p>
              <form
                className="online-entrar"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (codigo.length < 5)
                    return useInvitado.setState({ motivo: 'El código tiene 5 letras o números.' });
                  sonarEfecto('menu_elegir');
                  entrar(codigo);
                }}
              >
                <label htmlFor="codigo">El código, o el link entero</label>
                <div>
                  <input
                    id="codigo"
                    type="text"
                    value={codigo}
                    onChange={(e) => setCodigo(codigoDe(e.target.value))}
                    placeholder="CÓDIGO"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={200}
                  />
                  <button type="submit" autoFocus={!!invitado}>
                    Entrar
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
        <button className="secundario" onClick={volver}>
          {estado !== 'libre' ? 'Dejarlo' : 'Armar mi sala'} <kbd>Esc</kbd>
        </button>
        <button className="secundario" onClick={() => useJuego.getState().salir()}>
          Cambiar de juego
        </button>
      </section>
    </div>
  );
}
/** El link ya no vale: que al recargar no quiera entrar de nuevo. */
function olvidarLink(): void {
  if (!invitacion()) return;
  const url = new URL(window.location.href);
  url.searchParams.delete('sala');
  window.history.replaceState(null, '', url);
}

/** Adentro de la sala de otro, antes de jugar. */
export function SalaDeInvitado() {
  const eligiendo = useMinis((s) => s.eligiendo);
  const veces = useMinis((s) => s.veces);
  const yo = useMinis((s) => s.yo);
  const mio = useMinis((s) => s.jugadores.find((j) => j.id === s.yo)?.personaje);
  const codigo = useInvitado((s) => s.codigo);
  const personaje = useInvitado((s) => s.personaje);
  const nombre = useInvitado((s) => s.nombre);
  const { elegir, salir } = useInvitado.getState();
  // Si se recarga la página, el link queda listo para volver.
  useEffect(() => {
    if (codigo) window.history.replaceState(null, '', linkDeSala(window.location.href, codigo));
  }, [codigo]);
  const van = TODOS.filter((id) => veces[id] > 0).map((id) => miniDe(id).nombre);
  return (
    <div className="menu-arcade garage minis-sala">
      <Logo chico />
      <section className="menu-hoja minis-online" aria-label="La sala">
        <h2>Estás adentro</h2>
        <p role="status">
          {eligiendo
            ? `Están eligiendo los juegos. Por ahora: ${van.join(', ') || 'ninguno'}.`
            : 'El que armó la sala elige los juegos y arranca.'}
        </p>
        {yo !== null && (
          <>
            <Nombre valor={nombre} alCambiar={(v) => elegir({ nombre: v })} />
            <Fila
              nombre="Sos"
              valor={personaje || mio || ''}
              opciones={PERSONAJES.slice(1)}
              alElegir={(v) => elegir({ personaje: v })}
            />
            <p className="minis-teclas">
              <span>
                <kbd>WASD</kbd> caminar
              </span>
              <span>
                <kbd>J</kbd> saltar
              </span>
              <span>
                <kbd>K</kbd> agarrar y lanzar
              </span>
              <span>
                <kbd>L</kbd> empujar
              </span>
              <span>
                <kbd>1</kbd> a <kbd>{emotesDe(mio ?? '').length}</kbd> hacer la suya
              </span>
            </p>
          </>
        )}
        <button className="secundario" onClick={() => salir()}>
          Salir de la sala
        </button>
      </section>
      <Entrada titulo={yo === null ? 'Escaneá con el celular' : 'Para sumar un celular acá'} />
      <Gente />
    </div>
  );
}

/** Lo que abre Esc en una compu invitada: el juego sigue, están los demás. */
export function MenuDeInvitado() {
  useFlechas(nada);
  return (
    <section className="panel" aria-label="Menú">
      <h2>El juego sigue</h2>
      <p>Online, la pausa la pone el que armó la sala.</p>
      <button autoFocus onClick={() => useInvitado.setState({ menu: false })}>
        Seguir <kbd>Esc</kbd>
      </button>
      <button className="secundario" onClick={() => useInvitado.getState().salir()}>
        Salir de la sala
      </button>
    </section>
  );
}

/** Se cortó: mientras vuelve solo, lo que se ve quedó quieto. */
export function AvisoDeCorte() {
  const estado = useInvitado((s) => s.estado);
  const invitado = useMinis((s) => s.invitado);
  if (!invitado || estado !== 'volviendo') return null;
  return (
    <div className="online-cartel" role="status">
      Se cortó la conexión. Volviendo a entrar…
    </div>
  );
}
