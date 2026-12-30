/** La pausa y la tabla del final. */
import type { CSSProperties } from 'react';
import { BotonDeCelular } from '../../celulares/PanelDeCelulares';
import { obtenerPersonaje } from '../../characters/registro';
import { Radio } from '../../ui/Radio';
import { NOMBRE_DIFICULTAD } from '../../ui/flujo';
import { useFlechas } from '../../ui/useFlechas';
import { EnLaPausa, TeclasDeCadaUno } from '../../local/EnLaPausa';
import { esTeclado } from '../../local/controles';
import { useLocal } from '../../local/estado';
import { TECLAS_PARA_DOS } from '../controles';
import { miKart, misKarts, modoLocal, REGLAS, useCarreras } from '../estado';
import { formatoTiempo, vueltaDe } from '../motor/carrera';
import { finDe } from '../motor/kart';
import { TICKS_LARGADA } from '../motor/constantes';
import type { Carrera, Kart } from '../motor/tipos';
import { obtenerPista } from '../pistas/registro';
import { AyudaDeManejo } from './AyudaDeManejo';
import { DespuesDeCorrer } from './Online';
import { puestoDe } from './avisos';

const nada = () => {};
/** Volver a elegir quién juega y con qué. */
const cambiarGente = () => {
  useLocal.getState().preparar(REGLAS);
  useCarreras.getState().volver();
};
/** Online, Esc no hace nada: si se le escapa al que armó la sala, los echa a todos. */
const salir = () => {
  if (!useCarreras.getState().enLinea) useCarreras.getState().volver();
};

export function PausaDeCarrera() {
  const { alternarPausa, otraVez, volver, pista, dificultad, vistas, ...e } =
    useCarreras.getState();
  const varios = vistas.length > 1;
  const modo = varios ? modoLocal(e.modo) : e.modo;
  const comparten =
    varios && useLocal.getState().jugadores.filter((j) => esTeclado(j.control)).length > 1;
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
      <button className="secundario" onClick={otraVez}>
        Empezar de nuevo
      </button>
      <button className="secundario" onClick={volver}>
        Volver al garage
      </button>
      <EnLaPausa cuantas={vistas.length} alCambiar={cambiarGente} />
      <BotonDeCelular />
      <Radio />
      {comparten && <TeclasDeCadaUno filas={TECLAS_PARA_DOS} />}
      <AyudaDeManejo poderes={false} />
    </div>
  );
}

const mejorDe = (k: Kart): string => (k.mejorVuelta === null ? '-' : formatoTiempo(k.mejorVuelta));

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

/** De a varios en esta compu, gana el que llegó mejor de ellos. */
function tituloDeVarios(c: Carrera): string {
  const mejor = [...misKarts(c)].sort((a, b) => a.puesto - b.puesto)[0];
  const quien = `J${useCarreras.getState().vistas.indexOf(mejor?.n ?? -1) + 1}`;
  return mejor?.puesto === 1 ? `¡Ganó ${quien}!` : `${quien} llegó ${puestoDe(mejor?.puesto ?? 0)}`;
}

export function Resultados() {
  useCarreras((s) => llegadas(s.carrera));
  const { carrera: c, otraVez, record, enLinea, fantasmaNuevo, vistas } = useCarreras.getState();
  const varios = vistas.length > 1;
  useFlechas(salir);
  const yo = miKart(c);
  if (!c || !yo) return null;
  return (
    <div className="panel resultados">
      <h2>{varios ? tituloDeVarios(c) : tituloDe(c, yo)}</h2>
      <table>
        <tbody>
          {c.orden.map((n, i) => {
            const k = c.karts[n]!;
            const ficha = obtenerPersonaje(k.id);
            return (
              <tr
                key={k.id}
                className={vistas.includes(n) ? 'yo' : ''}
                style={{ '--acento': ficha?.colores.acento ?? '#fff' } as CSSProperties}
              >
                <td>{puestoDe(i + 1)}</td>
                <th scope="row">
                  {ficha?.nombre}
                  {varios && vistas.includes(n) && <small> J{vistas.indexOf(n) + 1}</small>}
                  {(enLinea || varios) && !k.humano && <small> CPU</small>}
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
        {varios
          ? `Mejor vuelta: ${misKarts(c)
              .map((k, i) => `J${i + 1} ${mejorDe(k)}`)
              .join(' · ')}`
          : `Tu mejor vuelta: ${mejorDe(yo)}`}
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
          <button autoFocus onClick={otraVez}>
            Revancha
          </button>
          {varios && (
            <button className="secundario" onClick={cambiarGente}>
              Cambiar quién juega
            </button>
          )}
          <button className="secundario" onClick={salir}>
            Volver al garage
          </button>
        </div>
      )}
    </div>
  );
}
