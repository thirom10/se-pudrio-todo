/** La pausa contra la CPU y la tabla del final. */
import type { CSSProperties } from 'react';
import { BotonDeCelular } from '../../celulares/PanelDeCelulares';
import { obtenerPersonaje } from '../../characters/registro';
import { obtenerEscenario } from '../../stages/registro';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { EnLaPausa, TeclasDeCadaUno } from '../../local/EnLaPausa';
import { esTeclado } from '../../local/controles';
import { useLocal } from '../../local/estado';
import { TECLAS_PARA_DOS } from '../controles';
import { REGLAS, useBardo } from '../estado';
import { Ayuda } from './Ayuda';
import { DespuesDePelear } from './Online';
import { puestoDe, tablaDe } from './avisos';

const nada = () => {};
/** Volver a elegir quién juega y con qué. */
const cambiarGente = () => {
  useLocal.getState().preparar(REGLAS);
  useBardo.getState().volver();
};
/** Online, Esc no hace nada: si se le escapa al que armó la sala, los echa a todos. */
const salir = () => {
  if (!useBardo.getState().enLinea) useBardo.getState().volver();
};

export function PausaDeBardo() {
  const { alternarPausa, otraVez, volver, escenario, puestos, vistas } = useBardo.getState();
  const comparten =
    vistas.length > 1 &&
    useLocal.getState().jugadores.filter((j) => esTeclado(j.control)).length > 1;
  // Esc la cierra: lo escucha el loop.
  useFlechas(nada);
  return (
    <div className="panel pausa">
      <h2>Pausa</h2>
      <p className="bajada">
        {obtenerEscenario(escenario)?.nombre} · pelean {puestos.length}
      </p>
      <button autoFocus onClick={alternarPausa}>
        Seguir (Esc)
      </button>
      <button className="secundario" onClick={otraVez}>
        Empezar de nuevo
      </button>
      <button className="secundario" onClick={volver}>
        Volver al menú
      </button>
      <EnLaPausa cuantas={vistas.length} alCambiar={cambiarGente} />
      <BotonDeCelular />
      <Radio />
      {comparten && <TeclasDeCadaUno filas={TECLAS_PARA_DOS} />}
      <Ayuda corta />
    </div>
  );
}

export function Final() {
  const { pelea, enLinea, puestos, nombres, fichas, yo, vistas, otraVez } = useBardo.getState();
  const varios = vistas.length > 1;
  const mios = vistas.map((v) => v.yo);
  useFlechas(salir);
  if (!pelea) return null;
  // Lo que vale es lo confirmado: lo que se ve puede venir un poco adelantado.
  const tabla = tablaDe(enLinea ? enLinea.linea.firme : pelea);
  const mio = tabla.find((r) => r.i === yo)?.puesto ?? 1;
  // De a varios en esta compu, el que mejor quedó de ellos.
  const mejor = tabla.find((r) => mios.includes(r.i));
  const bien = varios ? mejor?.puesto === 1 : mio === 1;
  return (
    <div className="panel resultados">
      <h2>
        {varios
          ? bien
            ? `¡Quedó en pie ${nombres[mejor!.i]}!`
            : `Ganó la CPU: ${nombres[tabla[0]!.i]}`
          : bien
            ? '¡Quedaste en pie!'
            : `Quedaste ${puestoDe(mio)}`}
      </h2>
      <table>
        <thead>
          <tr>
            <th scope="col" colSpan={2}>
              <small>{bien ? 'LGTM' : 'Changes requested'}</small>
            </th>
            <th scope="col">
              <small>Bajó</small>
            </th>
            <th scope="col">
              <small>Daño</small>
            </th>
          </tr>
        </thead>
        <tbody>
          {tabla.map(({ i, puesto, bajados, hecho }) => {
            const personaje = obtenerPersonaje(puestos[i]?.id ?? '')?.nombre;
            return (
              <tr
                key={i}
                className={mios.includes(i) ? 'yo' : ''}
                style={{ '--acento': fichas[i]?.colores.acento ?? '#fff' } as CSSProperties}
              >
                <td>{puestoDe(puesto)}</td>
                <th scope="row">
                  {nombres[i]}
                  <small>
                    {puestos[i]?.lugar === null
                      ? ' CPU'
                      : puestos[i]?.nombre
                        ? ` ${personaje}`
                        : ''}
                  </small>
                </th>
                <td>{bajados}</td>
                <td>{hecho}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {enLinea ? (
        <DespuesDePelear />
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
            Volver al menú
          </button>
        </div>
      )}
    </div>
  );
}
