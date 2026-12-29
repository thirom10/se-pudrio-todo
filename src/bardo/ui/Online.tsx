/** El online: crear una sala o entrar, elegir con los demás y los avisos mientras se pelea. */
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { obtenerPersonaje } from '../../characters/registro';
import { SERVIDOR } from '../../online/config';
import { JEFE } from '../../online/grupo';
import { codigoDe, salaDeUrl } from '../../online/sala';
import { obtenerEscenario } from '../../stages/registro';
import { Fila } from '../../ui/Fila';
import { Opcion } from '../../ui/Opcion';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { nombresDe, useBardo } from '../estado';
import { vive } from '../motor/sentidos';
import { MAX_PERSONAS } from '../online/mensajes';
import type { Persona } from '../online/mensajes';
import { useSala } from '../online/useSala';
import { Ayuda } from './Ayuda';
import { Logo, PlacaDePeleador } from './Entrada';
import { CUANTO_DURA, ESCENARIOS, PERSONAJES, RELLENO } from './opciones';

const nada = () => {};
const enSala = () => useBardo.getState().pantalla !== 'entrada';
const nombres = (gente: readonly Persona[]) =>
  nombresDe(gente.map((p) => ({ id: p.personaje, nombre: p.nombre })));
/** Cómo se llama el que armó la sala. */
const nombreDelJefe = (gente: readonly Persona[]): string =>
  nombres(gente)[gente.findIndex((p) => p.lugar === JEFE)] ?? 'el que armó la sala';

const linkDe = (codigo: string) => {
  const url = new URL(window.location.href);
  url.search = `?juego=bardo&sala=${codigo}`;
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
      <p>Pelean hasta {MAX_PERSONAS} a la vez, cada uno en su compu.</p>
    </>
  );
}

/** Adentro de la sala, antes de pelear. */
export function SalaDeBardo() {
  const { yo, gente, escenario, hasta, tiempo, peleando, cortado, elegir, empezar, salir } =
    useSala();
  const [ayuda, setAyuda] = useState(false);
  // Esc no hace nada: si se le escapa al que la creó, los echa a todos.
  useFlechas(nada);
  const soyJefe = yo === JEFE;
  const mio = gente.find((p) => p.lugar === yo)?.personaje ?? '';
  const total = Math.max(gente.length, hasta);
  if (ayuda)
    return (
      <div className="menu-arcade garage">
        <section className="menu-hoja bardo-hoja" aria-label="Cómo se pelea">
          <h2>Cómo se pelea</h2>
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
          nombre="Peleador"
          valor={mio}
          opciones={PERSONAJES}
          alElegir={(v) => elegir({ personaje: v })}
        />
        {soyJefe && (
          <>
            <Fila
              nombre="Lugar"
              valor={escenario}
              opciones={ESCENARIOS}
              alElegir={(v) => elegir({ escenario: v })}
            />
            <Fila
              nombre="Relleno"
              valor={String(hasta)}
              opciones={RELLENO}
              alElegir={(v) => elegir({ hasta: Number(v) })}
            />
            <Fila
              nombre="Tiempo"
              valor={String(tiempo)}
              opciones={CUANTO_DURA}
              alElegir={(v) => elegir({ tiempo: Number(v) })}
            />
            <Opcion
              detalle={
                total < 2
                  ? 'Falta que entre alguien, o sumá CPU en Relleno'
                  : `Pelean ${total}${total > gente.length ? `, ${total - gente.length} de la CPU` : ''}`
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
        <Opcion detalle="Teclado, joystick y agarres" onClick={() => setAyuda(true)}>
          Cómo se pelea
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
            : peleando
              ? 'Están peleando: entrás en la próxima.'
              : `${nombreDelJefe(gente)} elige el lugar y arranca: ${obtenerEscenario(escenario)?.nombre ?? ''}${hasta > gente.length ? `, con CPU hasta ser ${hasta}` : ''}${tiempo === 0 ? ', sin límite de tiempo' : `, ${tiempo / 60} min`}.`}
        </p>
      )}
      <PlacaDePeleador id={mio} />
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

const acento = (id: string) =>
  ({ '--acento': obtenerPersonaje(id)?.colores.acento ?? '#ffc83a' }) as CSSProperties;

function Gente() {
  const gente = useSala((s) => s.gente);
  const yo = useSala((s) => s.yo);
  const pings = useSala((s) => s.pings);
  const como = nombres(gente);
  return (
    <ul className="sala-gente" aria-label="En la sala">
      {gente.map(({ lugar, personaje, nombre }, i) => (
        <li key={lugar} style={acento(personaje)} className={lugar === yo ? 'yo' : ''}>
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
  if (enSala()) useBardo.getState().volver();
};

/** Lo que abre Esc. La pelea no se frena: están los demás. */
export function MenuEnPelea() {
  const { alternarPausa } = useBardo.getState();
  const { salir, volverALaSala } = useSala.getState();
  const soyJefe = useSala((s) => s.estado === 'adentro' && s.yo === JEFE);
  // Esc lo cierra: lo escucha el loop.
  useFlechas(nada);
  return (
    <div className="panel pausa">
      <h2>La pelea sigue</h2>
      <p className="bajada">Online no hay pausa: mientras leés esto te están pegando.</p>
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
      <Radio />
      <Ayuda corta />
    </div>
  );
}

/** Los botones de la tabla del final. */
export function DespuesDePelear() {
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

/** Ping y avisos encima de la pelea. */
export function AvisosDePelea() {
  const cortado = useSala((s) => s.cortado);
  const solo = useSala((s) => s.solo);
  const ping = useSala((s) => (s.yo === JEFE ? undefined : s.pings[JEFE]));
  const quieta = useBardo((s) => !!s.enLinea?.quieta);
  const frenada = useBardo((s) => (s.enLinea?.esperando ?? 0) > TARDANZA);
  /** A quiénes los maneja la CPU porque se cortaron; el propio no cuenta. */
  const ausentes = useBardo(({ enLinea, pelea, yo, nombres: como }) => {
    if (!enLinea || !pelea) return '';
    const autos = enLinea.autos();
    return enLinea.personas
      .filter((cual, p) => autos[p] && cual !== yo && vive(pelea.peleadores[cual]!))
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
            ? `Sin señal de ${ausentes}: pelea la CPU`
            : null;
  return (
    <>
      {ping !== undefined && !solo && <div className="online-ping bardo-ping">{ping} ms</div>}
      {texto && (
        <div className="online-cartel bardo-aviso" role="status">
          {texto}
        </div>
      )}
    </>
  );
}
