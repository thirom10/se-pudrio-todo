/** Lo que va entre un mini juego y otro: la cinemática, el podio, los puntos y la pausa. */
import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { useJuego } from '../../juegos/estado';
import { useFlechas } from '../../ui/useFlechas';
import { COMPU, esLaUltima, useMinis } from '../estado';
import type { Foto } from '../estado';
import { tomaEn } from '../guion';
import { callar, relatar } from '../relator';
import { miniDe } from '../juegos/registro';
import { MANDO_DEL_PATIO, tablaGeneral } from '../vistas';
import { AyudaDeTeclado } from './AyudaDeTeclado';

const nada = () => {};
const color = (c: string) => ({ '--acento': c }) as CSSProperties;

/**
 * El botón que sigue, con el foco recién al ratito: el que estaba saltando con el teclado no tiene que pasar de
 * largo sin ver nada.
 */
function useFocoTardio() {
  const boton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const reloj = setTimeout(() => boton.current?.focus(), 900);
    return () => clearTimeout(reloj);
  }, []);
  return boton;
}

/** La cinemática: el nombre grande, quién es cada uno y lo que va diciendo el relator. */
export function Previa() {
  const mini = useMinis((s) => s.mini);
  const ronda = useMinis((s) => s.ronda);
  const lista = useMinis((s) => s.lista);
  const participantes = useMinis((s) => s.participantes);
  const listos = useMinis((s) => s.listos);
  const guion = useMinis((s) => s.guion);
  const cual = useMinis((s) => tomaEn(s.guion, s.va));
  const falta = useMinis((s) => Math.ceil(s.falta));
  const { seguir } = useMinis.getState();
  const toma = guion[cual];
  const texto = toma?.texto ?? '';
  useEffect(() => {
    if (texto) relatar(texto);
  }, [texto]);
  useEffect(() => callar, []);
  useFlechas(nada);
  if (!mini || !toma) return null;
  const { nombre, lema, mando } = miniDe(mini);
  const cara = toma.plano === 'cara' ? participantes[toma.quien!] : undefined;
  return (
    <section className="minis-cine" aria-label={nombre}>
      <div className="minis-cine-arriba">
        <small>
          Ronda {ronda + 1} de {lista.length}
          {esLaUltima({ ronda, lista }) && <strong> · vale doble</strong>}
        </small>
        <h2 className={toma.plano === 'mapa' ? '' : 'chico'}>{nombre}</h2>
      </div>
      {cara && (
        <strong key={cara.id} className="minis-cine-cara" style={color(cara.color)}>
          {cara.nombre}
        </strong>
      )}
      <div className="minis-cine-abajo">
        <p key={texto} className="minis-cine-texto" role="status">
          {toma.plano === 'mapa' ? lema : texto}
        </p>
        {participantes.some((p) => p.id === COMPU) && <AyudaDeTeclado mando={mando} />}
        <div className="minis-cine-listos">
          <ul className="minis-listos" aria-label="Quiénes están listos">
            {participantes
              .filter((p) => !p.cpu)
              .map((p) => (
                <li
                  key={p.id}
                  style={color(p.color)}
                  className={listos.includes(p.id) ? 'listo' : ''}
                >
                  {p.nombre}
                </li>
              ))}
          </ul>
          <button autoFocus onClick={seguir}>
            Empezar ya ({falta})
          </button>
        </div>
      </div>
    </section>
  );
}

/** El podio: cuánto falta para la foto. Lo demás pasa en la escena. */
export function Festejo() {
  const falta = useMinis((s) => Math.max(0, Math.ceil(s.falta)));
  const ultima = useMinis(esLaUltima);
  const compu = useMinis((s) => s.participantes.some((p) => p.id === COMPU));
  useEffect(() => sonarEfecto('coro'), []);
  useEffect(() => {
    if (falta > 0 && falta <= 3) sonarEfecto('menu_mover');
  }, [falta]);
  return (
    <section className="minis-festejo" aria-label="El podio">
      <p>
        {ultima ? 'La foto del final sale en' : 'La foto sale en'} <strong>{falta}</strong>
      </p>
      <small>Muévanse, salten y empújense: queda como los agarre</small>
      {compu && <AyudaDeTeclado mando={MANDO_DEL_PATIO} />}
    </section>
  );
}

/** Cómo quedó el podio cuando se sacó la foto. */
function Retrato({ foto, chica = false }: { foto: Foto | undefined; chica?: boolean }) {
  if (!foto) return null;
  return (
    <figure className={`minis-foto ${chica ? 'chica' : ''}`}>
      <img src={foto.url} alt={`El podio de ${foto.titulo}`} />
      <figcaption>{foto.titulo}</figcaption>
    </figure>
  );
}

export function Puntos() {
  const { participantes, puestos, sumaron, totales, lista, ronda, mini, eleccion, fotos } =
    useMinis();
  const { seguir, elegirUltima } = useMinis.getState();
  const boton = useFocoTardio();
  const falta = useMinis((s) => Math.ceil(s.falta));
  useFlechas(nada);
  const filas = participantes
    .map((p, i) => ({ ...p, puesto: puestos[i] ?? 0, suma: sumaron[i] ?? 0 }))
    .sort((a, b) => a.puesto - b.puesto || (totales[b.id] ?? 0) - (totales[a.id] ?? 0));
  const elige = eleccion && participantes.find((p) => p.id === eleccion.quien);
  return (
    <section className="panel resultados minis-puntos" aria-label="Puntos">
      <Retrato foto={fotos.at(-1)} />
      <div>
        <h2>{mini && miniDe(mini).nombre}</h2>
        <table>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id} style={color(f.color)}>
                <td>{f.puesto}º</td>
                <th scope="row">{f.nombre}</th>
                <td>+{f.suma}</td>
                <td>{totales[f.id] ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {elige ? (
          <>
            <p className="minis-elige">
              La última vale doble y la elige{' '}
              <strong style={color(elige.color)}>{elige.nombre}</strong>, que va último ({falta})
            </p>
            <div className="minis-opciones">
              {eleccion.opciones.map((id, k) => (
                <button
                  key={id}
                  {...(k === 0 ? { ref: boton } : {})}
                  onClick={() => elegirUltima(id)}
                >
                  {miniDe(id).nombre}
                </button>
              ))}
            </div>
          </>
        ) : (
          <button ref={boton} onClick={seguir}>
            {ronda + 2 === lista.length ? 'A la última, que vale doble' : 'Siguiente'} ({falta})
          </button>
        )}
      </div>
    </section>
  );
}

export function Podio() {
  const { totales, seguir, jugadores, fotos, sumaron } = useMinis();
  const boton = useFocoTardio();
  // Los de la última ronda y, si alguno se fue antes, los que se sepa quiénes son.
  const participantes = useMinis((s) => s.participantes);
  useEffect(() => sonarEfecto('coro'), []);
  useFlechas(seguir);
  const datos = new Map<string, { nombre: string; color: string }>([
    ...jugadores.map((j) => [j.id, { nombre: j.nombre || 'Alguien', color: j.color }] as const),
    ...participantes.map((p) => [p.id, { nombre: p.nombre, color: p.color }] as const),
  ]);
  const tabla = tablaGeneral(
    totales,
    Object.keys(totales).filter((id) => datos.has(id)),
  );
  const ganadores = tabla.filter((r) => r.puesto === 1).map((r) => datos.get(r.id)!.nombre);
  return (
    <section className="panel resultados minis-podio" aria-label="Podio">
      <Retrato foto={fotos.at(-1)} />
      <h2>{ganadores.length > 1 ? 'Empataron' : 'Ganó'}</h2>
      <strong className="minis-ganador">{ganadores.join(' y ')}</strong>
      <table>
        <tbody>
          {tabla.map((r) => (
            <tr key={r.id} style={color(datos.get(r.id)!.color)}>
              <td>{r.puesto}º</td>
              <th scope="row">{datos.get(r.id)!.nombre}</th>
              <td>
                {(sumaron[participantes.findIndex((p) => p.id === r.id)] ?? 0) > 0 &&
                  `+${sumaron[participantes.findIndex((p) => p.id === r.id)]}`}
              </td>
              <td>{r.puntos}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {fotos.length > 1 && (
        <div className="minis-album" aria-label="Las fotos de cada ronda">
          {fotos.slice(0, -1).map((f, k) => (
            <Retrato key={k} foto={f} chica />
          ))}
        </div>
      )}
      <div className="minis-opciones">
        <button ref={boton} onClick={seguir}>
          Volver a la sala
        </button>
        {fotos.length > 0 && (
          <a
            className="boton secundario"
            href={fotos.at(-1)!.url}
            download="se-pudrio-todo-podio.jpg"
          >
            Guardar la foto
          </a>
        )}
      </div>
    </section>
  );
}

export function Pausa() {
  const { pausar, volverALaSala } = useMinis.getState();
  const sin = useMinis((s) => !s.jugadores.some((j) => j.conectado));
  const codigo = useMinis((s) => s.codigo);
  // Esc ya lo escucha el loop.
  useFlechas(nada);
  return (
    <section className="panel" aria-label="Pausa">
      <h2>Pausa</h2>
      {sin && (
        <p>No quedó ningún celular conectado. Para volver a entrar, el código es {codigo}.</p>
      )}
      <button autoFocus onClick={() => pausar(false)}>
        Seguir
      </button>
      <button className="secundario" onClick={volverALaSala}>
        Volver a la sala
      </button>
      <button className="secundario" onClick={() => useJuego.getState().salir()}>
        Cambiar de juego
      </button>
    </section>
  );
}
