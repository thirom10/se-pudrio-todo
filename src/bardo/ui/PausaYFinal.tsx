/** La pausa contra la CPU y la tabla del final. */
import type { CSSProperties } from 'react';
import { BotonDeCelular } from '../../celulares/PanelDeCelulares';
import { obtenerPersonaje } from '../../characters/registro';
import { obtenerEscenario } from '../../stages/registro';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { useBardo } from '../estado';
import { Ayuda } from './Ayuda';
import { DespuesDePelear } from './Online';
import { puestoDe, tablaDe } from './avisos';

const nada = () => {};
/** Online, Esc no hace nada: si se le escapa al que armó la sala, los echa a todos. */
const salir = () => {
  if (!useBardo.getState().enLinea) useBardo.getState().volver();
};

export function PausaDeBardo() {
  const { alternarPausa, pelearSolo, volver, escenario, puestos } = useBardo.getState();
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
      <button className="secundario" onClick={() => pelearSolo()}>
        Empezar de nuevo
      </button>
      <button className="secundario" onClick={volver}>
        Volver al menú
      </button>
      <BotonDeCelular />
      <Radio />
      <Ayuda corta />
    </div>
  );
}

export function Final() {
  const { pelea, enLinea, puestos, nombres, fichas, yo, pelearSolo } = useBardo.getState();
  useFlechas(salir);
  if (!pelea) return null;
  // Lo que vale es lo confirmado: lo que se ve puede venir un poco adelantado.
  const tabla = tablaDe(enLinea ? enLinea.linea.firme : pelea);
  const mio = tabla.find((r) => r.i === yo)?.puesto ?? 1;
  return (
    <div className="panel resultados">
      <h2>{mio === 1 ? '¡Quedaste en pie!' : `Quedaste ${puestoDe(mio)}`}</h2>
      <table>
        <thead>
          <tr>
            <th scope="col" colSpan={2}>
              <small>{mio === 1 ? 'LGTM' : 'Changes requested'}</small>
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
                className={i === yo ? 'yo' : ''}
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
          <button autoFocus onClick={() => pelearSolo()}>
            Revancha
          </button>
          <button className="secundario" onClick={salir}>
            Volver al menú
          </button>
        </div>
      )}
    </div>
  );
}
