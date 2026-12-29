/** El online de las carreras: crear una sala o entrar, elegir con los demás y los avisos mientras se corre. */
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { obtenerPersonaje, personajes } from '../../characters/registro';
import { SERVIDOR } from '../../online/config';
import { JEFE } from '../../online/grupo';
import { codigoDe, salaDeUrl } from '../../online/sala';
import { NOMBRE_DIFICULTAD } from '../../ui/flujo';
import { Opcion } from '../../ui/Opcion';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { useCarreras } from '../estado';
import { compite } from '../motor/kart';
import { MAX_PERSONAS } from '../online/mensajes';
import type { Cpu } from '../online/mensajes';
import { useSala } from '../online/useSala';
import { obtenerPista, pistas } from '../pistas/registro';
import { AyudaDeManejo } from './AyudaDeManejo';
import { MODOS } from './modos';
import { Fila } from '../../ui/Fila';
import { PlacaDeCorredor, PlacaDePista } from './Placas';

const nada = () => {};
const nombre = (id: string | undefined): string => obtenerPersonaje(id ?? '')?.nombre ?? '';
const acento = (id: string) =>
  ({ '--acento': obtenerPersonaje(id)?.colores.acento ?? '#ffc83a' }) as CSSProperties;

const linkDe = (codigo: string) => {
  const url = new URL(window.location.href);
  url.search = `?juego=carreras&sala=${codigo}`;
  url.hash = '';
  return url.href;
};

/** Crear una sala o entrar a la de otro. */
export function PuertaOnline({ volver }: { volver: () => void }) {
  const estado = useSala((s) => s.estado);
  const aviso = useSala((s) => s.aviso);
  useFlechas(volver);
  // Si se vuelve al garage sin haber llegado a entrar, se deja.
  useEffect(
    () => () => {
      if (['creando', 'conectando'].includes(useSala.getState().estado) && !enSala())
        useSala.getState().salir();
    },
    [],
  );
  return (
    <div className="menu-arcade garage">
      <h1 className="logo chico">
        <span>Se pudrió</span> <span>la carrera</span>
      </h1>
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
            <Entrada />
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

const enSala = () => useCarreras.getState().pantalla !== 'garage';

function Entrada() {
  const { crear, entrar } = useSala.getState();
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
      <form
        className="online-entrar"
        onSubmit={(e) => {
          e.preventDefault();
          sonarEfecto('menu_elegir');
          void entrar(codigo);
        }}
      >
        <label htmlFor="codigo">
          {invitado ? 'Te invitaron a correr' : '¿Te pasaron un código?'}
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
      <p>Corren hasta {MAX_PERSONAS}, cada uno en su compu.</p>
    </>
  );
}

const CPUS: readonly (readonly [Cpu, string])[] = [
  ['facil', `CPU ${NOMBRE_DIFICULTAD.facil.toLowerCase()}`],
  ['normal', `CPU ${NOMBRE_DIFICULTAD.normal.toLowerCase()}`],
  ['dificil', `CPU ${NOMBRE_DIFICULTAD.dificil.toLowerCase()}`],
  ['sin', 'Nadie'],
];
/** Contra el reloj se corre solo. */
const MODOS_ONLINE = MODOS.flatMap(([id, nombre]) =>
  id === 'contrarreloj' ? [] : [[id, nombre] as const],
);
const PISTAS = pistas.map((p) => [p.id, p.nombre] as const);

/** Adentro de la sala, antes de largar. */
export function SalaDeCarreras() {
  const { yo, gente, pista, cpu, modo, corriendo, cortado, elegir, largar, salir } = useSala();
  const [ayuda, setAyuda] = useState(false);
  // Esc no hace nada: si se le escapa al que la creó, los echa a todos.
  useFlechas(nada);
  const soyJefe = yo === JEFE;
  const mio = gente.find((p) => p.lugar === yo)?.corredor ?? '';
  const libres = personajes
    .filter((f) => f.id === mio || !gente.some((p) => p.corredor === f.id))
    .map((f) => [f.id, f.nombre] as const);
  if (ayuda)
    return (
      <div className="menu-arcade garage">
        <section className="menu-hoja" aria-label="Cómo se maneja">
          <h2>Cómo se maneja</h2>
          <AyudaDeManejo />
          <button className="secundario" onClick={() => setAyuda(false)}>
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
          nombre="Corredor"
          valor={mio}
          opciones={libres}
          alElegir={(v) => elegir({ corredor: v })}
        />
        {soyJefe && (
          <>
            <Fila
              nombre="Pista"
              valor={pista}
              opciones={PISTAS}
              alElegir={(v) => elegir({ pista: v })}
            />
            <Fila
              nombre="Modo"
              valor={modo}
              opciones={MODOS_ONLINE}
              alElegir={(v) => elegir({ modo: v })}
            />
            <Fila
              nombre="Relleno"
              valor={cpu}
              opciones={CPUS}
              alElegir={(v) => elegir({ cpu: v })}
            />
            <Opcion
              detalle={
                gente.length < 2
                  ? 'Falta que entre alguien'
                  : `Largan ${gente.length}${cpu === 'sin' ? '' : ' y la CPU'}`
              }
              onClick={() => {
                sonarEfecto('menu_elegir');
                largar();
              }}
            >
              ¡A correr!
            </Opcion>
          </>
        )}
        <Opcion detalle="Teclado, joystick y poderes" onClick={() => setAyuda(true)}>
          Cómo se maneja
        </Opcion>
        <Opcion
          detalle={soyJefe ? 'La sala se cierra para todos' : 'Volver al garage'}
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
            : corriendo
              ? 'Están corriendo: entrás en la próxima.'
              : `${nombre(gente.find((p) => p.lugar === JEFE)?.corredor)} elige la pista y larga: ${obtenerPista(pista)?.nombre ?? ''}, ${MODOS.find(([id]) => id === modo)![1].toLowerCase()}, relleno: ${CPUS.find(([id]) => id === cpu)![1].toLowerCase()}.`}
        </p>
      )}
      <PlacaDePista id={pista} />
      <PlacaDeCorredor id={mio} />
    </div>
  );
}

function Invitacion() {
  const codigo = useSala((s) => s.codigo);
  const lleno = useSala((s) => s.gente.length >= MAX_PERSONAS);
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
        {lleno ? 'Sala llena' : copiado ? '¡Link copiado!' : 'Copiar el link'}
      </button>
    </div>
  );
}

function Gente() {
  const gente = useSala((s) => s.gente);
  const yo = useSala((s) => s.yo);
  const pings = useSala((s) => s.pings);
  return (
    <ul className="sala-gente" aria-label="En la sala">
      {gente.map(({ lugar, corredor }) => (
        <li key={lugar} style={acento(corredor)} className={lugar === yo ? 'yo' : ''}>
          <b>{nombre(corredor)}</b>
          <small>
            {[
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

/** Lo que abre Esc. La carrera no se frena: están los demás. */
export function MenuEnCarrera() {
  const { alternarPausa } = useCarreras.getState();
  const { salir, volverALaSala } = useSala.getState();
  const soyJefe = useSala((s) => s.estado === 'adentro' && s.yo === JEFE);
  // Esc lo cierra: lo escucha el loop.
  useFlechas(nada);
  return (
    <div className="panel pausa">
      <h2>La carrera sigue</h2>
      <p className="bajada">Online no hay pausa: los demás no te van a esperar.</p>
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
      <AyudaDeManejo poderes={false} />
    </div>
  );
}

const irse = (salir: () => void) => {
  salir();
  // Si ya no había sala, falta volver.
  if (enSala()) useCarreras.getState().volver();
};

/** Los botones de la tabla del final. */
export function DespuesDeCorrer() {
  const { estado, yo, solo, gente, salir, largar, volverALaSala } = useSala();
  const faltan = useCarreras(
    (s) => s.carrera?.karts.filter((k) => k.humano && compite(k)).length ?? 0,
  );
  const sigue =
    faltan === 0 ? null : faltan === 1 ? 'Todavía corre uno.' : `Todavía corren ${faltan}.`;
  if (solo || estado !== 'adentro')
    return (
      <>
        <p className="bajada">Se fue el que armó la sala, así que la terminaste contra la CPU.</p>
        <div className="resultados-botones">
          <button autoFocus onClick={() => irse(salir)}>
            Volver al garage
          </button>
        </div>
      </>
    );
  if (yo !== JEFE)
    return (
      <>
        <p className="bajada" role="status">
          {sigue ?? `La próxima la larga ${nombre(gente.find((p) => p.lugar === JEFE)?.corredor)}.`}
        </p>
        <div className="resultados-botones">
          <button className="secundario" onClick={() => irse(salir)}>
            Salir de la sala
          </button>
        </div>
      </>
    );
  return (
    <>
      <p className="bajada" role="status">
        {gente.length < 2
          ? 'Se fueron todos.'
          : sigue
            ? `${sigue} Si seguís ahora, se la cortás.`
            : 'Llegaron todos.'}
      </p>
      <div className="resultados-botones">
        {gente.length > 1 && (
          <button autoFocus onClick={() => largar()}>
            Otra carrera
          </button>
        )}
        <button
          autoFocus={gente.length < 2}
          className={gente.length > 1 ? 'secundario' : ''}
          onClick={volverALaSala}
        >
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

/** Ping y avisos encima de la carrera. */
export function AvisosDeCarrera() {
  const cortado = useSala((s) => s.cortado);
  const solo = useSala((s) => s.solo);
  const ping = useSala((s) => (s.yo === JEFE ? undefined : s.pings[JEFE]));
  const quieta = useCarreras((s) => !!s.enLinea?.quieta);
  const frenada = useCarreras((s) => (s.enLinea?.esperando ?? 0) > TARDANZA);
  /** A quiénes los maneja la CPU porque se cortaron; el propio no cuenta. */
  const ausentes = useCarreras((s) => {
    const { enLinea, carrera, yo } = s;
    if (!enLinea || !carrera) return '';
    const autos = enLinea.autos();
    return enLinea.personas
      .filter((kart, p) => autos[p] && kart !== yo && compite(carrera.karts[kart]!))
      .map((kart) => nombre(carrera.karts[kart]!.id))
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
      {ping !== undefined && !solo && <div className="online-ping carrera-ping">{ping} ms</div>}
      {texto && (
        <div className="online-cartel carrera-cartel" role="status">
          {texto}
        </div>
      )}
    </>
  );
}
