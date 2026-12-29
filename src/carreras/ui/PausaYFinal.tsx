/** La pausa y la tabla del final. */
import type { CSSProperties } from 'react';
import { BotonDeCelular } from '../../celulares/PanelDeCelulares';
import { obtenerPersonaje } from '../../characters/registro';
import { Radio } from '../../ui/Radio';
import { NOMBRE_DIFICULTAD } from '../../ui/flujo';
import { useFlechas } from '../../ui/useFlechas';
import { miKart, useCarreras } from '../estado';
import { formatoTiempo, vueltaDe } from '../motor/carrera';
import { finDe } from '../motor/kart';
import { TICKS_LARGADA } from '../motor/constantes';
import type { Carrera, Kart } from '../motor/tipos';
import { obtenerPista } from '../pistas/registro';
import { AyudaDeManejo } from './AyudaDeManejo';
import { DespuesDeCorrer } from './Online';
import { puestoDe } from './avisos';

const nada = () => {};
/** Online, Esc no hace nada: si se le escapa al que armó la sala, los echa a todos. */
const salir = () => {
  if (!useCarreras.getState().enLinea) useCarreras.getState().volver();
};

export function PausaDeCarrera() {
  const { alternarPausa, largar, volver, pista, dificultad, modo } = useCarreras.getState();
  // Esc la cierra: lo escucha el loop.
  useFlechas(nada);
  return (
    <div className="panel pausa">
      <h2>Pausa</h2>
      <p className="bajada">
        {obtenerPista(pista)?.nombre} ·{' '}
        {modo === 'contrarreloj'
          ? 'contra el reloj'
          : `rivales: ${NOMBRE_DIFICULTAD[dificultad].toLowerCase()}`}
      </p>
      <button autoFocus onClick={alternarPausa}>
        Seguir (Esc)
      </button>
      <button className="secundario" onClick={() => largar()}>
        Empezar de nuevo
      </button>
      <button className="secundario" onClick={volver}>
        Volver al garage
      </button>
      <BotonDeCelular />
      <Radio />
      <AyudaDeManejo poderes={false} />
    </div>
  );
}

/** Texto que cambia solo cuando llega alguien más, para no redibujar la tabla en cada cuadro. */
const llegadas = (c: Carrera | null): string =>
  c ? c.orden.map((n) => `${n}:${finDe(c.karts[n]!) ?? ''}`).join(' ') : '';

const tituloDe = (c: Carrera, yo: Kart): string =>
  c.modo === 'contrarreloj'
    ? 'Contra el reloj'
    : yo.fuera !== null
      ? `Quedaste afuera, ${puestoDe(yo.puesto)}`
      : yo.puesto === 1
        ? '¡Ganaste!'
        : `Llegaste ${puestoDe(yo.puesto)}`;

export function Resultados() {
  useCarreras((s) => llegadas(s.carrera));
  const { carrera: c, largar, record, enLinea, fantasmaNuevo } = useCarreras.getState();
  useFlechas(salir);
  const yo = miKart(c);
  if (!c || !yo) return null;
  return (
    <div className="panel resultados">
      <h2>{tituloDe(c, yo)}</h2>
      <table>
        <tbody>
          {c.orden.map((n, i) => {
            const k = c.karts[n]!;
            const ficha = obtenerPersonaje(k.id);
            return (
              <tr
                key={k.id}
                className={k === yo ? 'yo' : ''}
                style={{ '--acento': ficha?.colores.acento ?? '#fff' } as CSSProperties}
              >
                <td>{puestoDe(i + 1)}</td>
                <th scope="row">
                  {ficha?.nombre}
                  {enLinea && !k.humano && <small> CPU</small>}
                </th>
                <td>
                  {k.fuera !== null
                    ? `Afuera en la vuelta ${vueltaDe(c, k)}`
                    : k.llegada === null
                      ? 'Sigue corriendo'
                      : formatoTiempo(k.llegada - TICKS_LARGADA)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="bajada">
        Tu mejor vuelta: {yo.mejorVuelta === null ? '-' : formatoTiempo(yo.mejorVuelta)}
      </p>
      {fantasmaNuevo && (
        <p className="resultados-record">¡Le ganaste al fantasma! Ahora corre esta vuelta.</p>
      )}
      {!fantasmaNuevo && (record.carrera || record.vuelta) && (
        <p className="resultados-record">
          ¡Récord{' '}
          {record.carrera && record.vuelta
            ? 'de carrera y de vuelta'
            : record.carrera
              ? 'de carrera'
              : 'de vuelta'}
          !
        </p>
      )}
      {enLinea ? (
        <DespuesDeCorrer />
      ) : (
        <div className="resultados-botones">
          <button autoFocus onClick={() => largar()}>
            Revancha
          </button>
          <button className="secundario" onClick={salir}>
            Volver al garage
          </button>
        </div>
      )}
    </div>
  );
}
