/** El online: crear una sala o entrar, elegir con los demás y los avisos mientras se juega. */
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { obtenerPersonaje } from '../../characters/registro';
import { SERVIDOR } from '../../online/config';
import { JEFE } from '../../online/grupo';
import { codigoDe, salaDeUrl } from '../../online/sala';
import { Fila } from '../../ui/Fila';
import { Opcion } from '../../ui/Opcion';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { colorDe, nombresDe, useTanques } from '../estado';
import { MAX_PERSONAS } from '../online/mensajes';
import type { Persona } from '../online/mensajes';
import { useSala } from '../online/useSala';
import { Ayuda } from './Ayuda';
import { FilaDelMouse } from './FilaDelMouse';
import { Logo } from './Entrada';
import { PERSONAJES, RELLENO, RONDAS } from './opciones';

const nada = () => {};
const enSala = () => useTanques.getState().pantalla !== 'entrada';
const nombres = (gente: readonly Persona[]) =>
  nombresDe(gente.map((p) => ({ id: p.personaje, nombre: p.nombre })));
/** Cómo se llama el que armó la sala. */
const nombreDelJefe = (gente: readonly Persona[]): string =>
  nombres(gente)[gente.findIndex((p) => p.lugar === JEFE)] ?? 'el que armó la sala';

const linkDe = (codigo: string) => {
  const url = new URL(window.location.href);
  url.search = `?juego=tanques&sala=${codigo}`;
  url.hash = '';
  return url.href;
};

/** Crear una sala o entrar a la de otro. */
export function PuertaOnline({ volver }: { volver: () => void }) {
  const estado = useSala((s) => s.estado);
  const aviso = useSala((s) => s.aviso);
  useFlechas(volver);
  // Si se vuelve sin haber llegado a entrar, se deja.
  useEffect(
    () => () => {
      if (['creando', 'conectando'].includes(useSala.getState().estado) && !enSala())
        useSala.getState().salir();
    },
    [],
  );
  return (
    <div className="menu-arcade garage">
      <Logo chico />
      <section className="menu-hoja" aria-label="Online">
        <h2>Online</h2>
        <div className="online">
          {aviso && (
            <p className="online-aviso" role="alert">
              {aviso}
            </p>
          )}
          {estado !== 'libre' ? (
            <p className="online-estado" role="status">
              {estado === 'creando' ? 'Abriendo la sala…' : 'Entrando a la sala…'}
            </p>
          ) : SERVIDOR ? (
            <Formulario />
          ) : (
            <p>Las salas todavía no están prendidas. Falta poco.</p>
          )}
        </div>
        <button className="secundario" onClick={volver}>
          Volver <kbd>Esc</kbd>
        </button>
      </section>
    </div>
  );
}

function Formulario() {
  const { crear, entrar, ponerNombre } = useSala.getState();
  const nombre = useSala((s) => s.nombre);
  const [invitado] = useState(() =>
    typeof window === 'undefined' ? '' : salaDeUrl(window.location?.search ?? ''),
  );
  const [codigo, setCodigo] = useState(invitado);
  // Que al recargar no quiera entrar de nuevo.
  useEffect(() => {
    if (!invitado) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('sala');
    window.history.replaceState(null, '', url);
  }, [invitado]);
  return (
    <>
      <div className="online-entrar online-nombre">
        <label htmlFor="nombre">Cómo te dicen (opcional)</label>
        <div>
          <input
            id="nombre"
            type="text"
            value={nombre}
            onChange={(e) => ponerNombre(e.target.value)}
            maxLength={12}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
      </div>
      <form
        className="online-entrar"
        onSubmit={(e) => {
          e.preventDefault();
          sonarEfecto('menu_elegir');
          void entrar(codigo);
        }}
      >
        <label htmlFor="codigo">
          {invitado ? 'Te invitaron a los tanques' : '¿Te pasaron un código?'}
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
      <p>Juegan hasta {MAX_PERSONAS} a la vez, cada uno en su compu.</p>
    </>
  );
}

/** Adentro de la sala, antes de jugar. */
export function SalaDeTanques() {
  const { yo, gente, meta, hasta, jugando, cortado, elegir, empezar, salir } = useSala();
  const [ayuda, setAyuda] = useState(false);
  // Esc no hace nada: si se le escapa al que la creó, los echa a todos.
  useFlechas(nada);
  const soyJefe = yo === JEFE;
  const mio = gente.find((p) => p.lugar === yo)?.personaje ?? '';
  const total = Math.max(gente.length, hasta);
  if (ayuda)
    return (
      <div className="menu-arcade garage">
        <section className="menu-hoja tanques-hoja" aria-label="Cómo se juega">
          <h2>Cómo se juega</h2>
          <Ayuda />
          <button autoFocus className="secundario" onClick={() => setAyuda(false)}>
            Volver a la sala
          </button>
        </section>
      </div>
    );
  return (
    <div className="menu-arcade garage sala">
      <Invitacion />
      <nav className="menu-lista" aria-label="Sala">
        <Fila
          foco
          nombre="Quién"
          valor={mio}
          opciones={PERSONAJES}
          alElegir={(v) => elegir({ personaje: v })}
        />
        {soyJefe && (
          <>
            <Fila
              nombre="Gana"
              valor={String(meta)}
              opciones={RONDAS}
              alElegir={(v) => elegir({ meta: Number(v) })}
            />
            <Fila
              nombre="Relleno"
              valor={String(hasta)}
              opciones={RELLENO}
              alElegir={(v) => elegir({ hasta: Number(v) })}
            />
            <Opcion
              detalle={
                total < 2
                  ? 'Falta que entre alguien, o sumá CPU en Relleno'
                  : `Juegan ${total}${total > gente.length ? `, ${total - gente.length} de la CPU` : ''}`
              }
              onClick={() => {
                sonarEfecto('menu_elegir');
                empezar();
              }}
            >
              ¡Que se pudra!
            </Opcion>
          </>
        )}
        <Opcion detalle="Teclado, joystick, radar y poderes" onClick={() => setAyuda(true)}>
          Cómo se juega
        </Opcion>
        <Opcion
          detalle={soyJefe ? 'La sala se cierra para todos' : 'Volver al menú'}
          onClick={() => salir()}
        >
          Salir de la sala
        </Opcion>
      </nav>
      <Gente />
      {!soyJefe && (
        <p className="online-estado" role="status">
          {cortado
            ? 'Se cortó la conexión. Reconectando…'
            : jugando
              ? 'Están jugando: entrás en la próxima.'
              : `${nombreDelJefe(gente)} elige y arranca: a ${meta} rondas${hasta > gente.length ? `, con CPU hasta ser ${hasta}` : ''}.`}
        </p>
      )}
    </div>
  );
}

function Invitacion() {
  const codigo = useSala((s) => s.codigo);
  const llena = useSala((s) => s.gente.length >= MAX_PERSONAS);
  const [copiado, setCopiado] = useState(false);
  const link = typeof window === 'undefined' ? '' : linkDe(codigo);
  return (
    <div className="sala-codigo">
      <strong className="online-codigo">{codigo}</strong>
      <button
        className="secundario"
        onClick={() =>
          void navigator.clipboard.writeText(link).then(
            () => setCopiado(true),
            () => window.prompt('Copiá el link:', link),
          )
        }
      >
        {llena ? 'Sala llena' : copiado ? '¡Link copiado!' : 'Copiar el link'}
      </button>
    </div>
  );
}

const acento = (i: number) => ({ '--acento': colorDe(i) }) as CSSProperties;

function Gente() {
  const gente = useSala((s) => s.gente);
  const yo = useSala((s) => s.yo);
  const pings = useSala((s) => s.pings);
  const como = nombres(gente);
  return (
    <ul className="sala-gente" aria-label="En la sala">
      {gente.map(({ lugar, personaje, nombre }, i) => (
        <li key={lugar} style={acento(i)} className={lugar === yo ? 'yo' : ''}>
          <b>{como[i]}</b>
          <small>
            {[
              // Si puso un nombre, falta decir con quién va.
              nombre && obtenerPersonaje(personaje)?.nombre,
              lugar === yo && 'vos',
              lugar === JEFE && 'armó la sala',
              pings[lugar] !== undefined && lugar !== yo && `${pings[lugar]} ms`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </small>
        </li>
      ))}
    </ul>
  );
}

const irse = (salir: () => void) => {
  salir();
  // Si ya no había sala, falta volver.
  if (enSala()) useTanques.getState().volver();
};

/** Lo que abre Esc. La partida no se frena: están los demás. */
export function MenuEnPartida() {
  const { alternarPausa } = useTanques.getState();
  const { salir, volverALaSala } = useSala.getState();
  const soyJefe = useSala((s) => s.estado === 'adentro' && s.yo === JEFE);
  // Esc lo cierra: lo escucha el loop.
  useFlechas(nada);
  return (
    <div className="panel pausa">
      <h2>La partida sigue</h2>
      <p className="bajada">Online no hay pausa: mientras leés esto te están apuntando.</p>
      <button autoFocus onClick={alternarPausa}>
        Seguir (Esc)
      </button>
      {soyJefe && (
        <button className="secundario" onClick={volverALaSala}>
          Cortarla y volver todos a la sala
        </button>
      )}
      <button className="secundario" onClick={() => irse(salir)}>
        {soyJefe ? 'Cerrar la sala' : 'Abandonar'}
      </button>
      <FilaDelMouse />
      <Radio />
      <Ayuda corta />
    </div>
  );
}

/** Los botones de la tabla del final. */
export function DespuesDeJugar() {
  const { estado, yo, solo, gente, hasta, salir, empezar, volverALaSala } = useSala();
  if (solo || estado !== 'adentro')
    return (
      <>
        <p className="bajada">Se fue el que armó la sala, así que la terminaste contra la CPU.</p>
        <div className="resultados-botones">
          <button autoFocus onClick={() => irse(salir)}>
            Volver al menú
          </button>
        </div>
      </>
    );
  if (yo !== JEFE)
    return (
      <>
        <p className="bajada" role="status">
          La revancha la larga {nombreDelJefe(gente)}.
        </p>
        <div className="resultados-botones">
          <button className="secundario" onClick={() => irse(salir)}>
            Salir de la sala
          </button>
        </div>
      </>
    );
  const hay = Math.max(gente.length, hasta) > 1;
  return (
    <>
      <p className="bajada" role="status">
        {gente.length < 2 ? 'Se fueron todos.' : `Siguen ${gente.length} en la sala.`}
      </p>
      <div className="resultados-botones">
        {hay && (
          <button autoFocus onClick={() => empezar()}>
            Revancha
          </button>
        )}
        <button autoFocus={!hay} className={hay ? 'secundario' : ''} onClick={volverALaSala}>
          Volver a la sala
        </button>
        <button className="secundario" onClick={() => irse(salir)}>
          Cerrar la sala
        </button>
      </div>
    </>
  );
}

/** Cuánto sin noticias (s) antes de avisar. */
const TARDANZA = 0.4;

/** Ping y avisos encima de la partida. */
export function AvisosDePartida() {
  const cortado = useSala((s) => s.cortado);
  const solo = useSala((s) => s.solo);
  const ping = useSala((s) => (s.yo === JEFE ? undefined : s.pings[JEFE]));
  const quieta = useTanques((s) => !!s.enLinea?.quieta);
  const frenada = useTanques((s) => (s.enLinea?.esperando ?? 0) > TARDANZA);
  /** A quiénes los maneja la CPU porque se cortaron; el propio no cuenta. */
  const ausentes = useTanques(({ enLinea, partida, yo, nombres: como }) => {
    if (!enLinea || !partida) return '';
    const autos = enLinea.autos();
    return enLinea.personas
      .filter((cual, p) => autos[p] && cual !== yo && partida.tanques[cual]!.vive)
      .map((cual) => como[cual])
      .join(', ');
  });
  const texto = cortado
    ? 'Se cortó la conexión. Reconectando…'
    : quieta
      ? 'Esperando a que carguen todos…'
      : frenada
        ? 'No llega nada de los demás…'
        : solo
          ? 'Se fue el que armó la sala: terminás contra la CPU'
          : ausentes
            ? `Sin señal de ${ausentes}: maneja la CPU`
            : null;
  return (
    <>
      {ping !== undefined && !solo && <div className="online-ping tanques-ping">{ping} ms</div>}
      {texto && (
        <div className="online-cartel tanques-aviso" role="status">
          {texto}
        </div>
      )}
    </>
  );
}
