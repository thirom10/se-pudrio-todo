/** La pausa contra la CPU y la tabla del final. */
import type { CSSProperties } from 'react';
import { BotonDeCelular } from '../../celulares/PanelDeCelulares';
import { obtenerPersonaje } from '../../characters/registro';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { colorDe, useTanques } from '../estado';
import { Ayuda } from './Ayuda';
import { FilaDelMouse } from './FilaDelMouse';
import { DespuesDeJugar } from './Online';
import { puestoDe, tablaDe } from './avisos';

const nada = () => {};
/** Online, Esc no hace nada: si se le escapa al que armó la sala, los echa a todos. */
const salir = () => {
  if (!useTanques.getState().enLinea) useTanques.getState().volver();
};

export function PausaDeTanques() {
  const { alternarPausa, jugarSolo, volver, puestos, meta } = useTanques.getState();
  // Esc la cierra: lo escucha el loop.
  useFlechas(nada);
  return (
    <div className="panel pausa">
      <h2>Pausa</h2>
      <p className="bajada">
        Juegan {puestos.length} · gana el primero que llega a {meta} rondas
      </p>
      <button autoFocus onClick={alternarPausa}>
        Seguir (Esc)
      </button>
      <button className="secundario" onClick={() => jugarSolo()}>
        Empezar de nuevo
      </button>
      <button className="secundario" onClick={volver}>
        Volver al menú
      </button>
      <BotonDeCelular />
      <FilaDelMouse />
      <Radio />
      <Ayuda corta />
    </div>
  );
}

export function Final() {
  const { partida, enLinea, puestos, nombres, yo, jugarSolo } = useTanques.getState();
  useFlechas(salir);
  if (!partida) return null;
  // Lo que vale es lo confirmado: lo que se ve puede venir un poco adelantado.
  const tabla = tablaDe(enLinea ? enLinea.linea.firme : partida);
  const mio = tabla.find((r) => r.i === yo)?.puesto ?? 1;
  return (
    <div className="panel resultados">
      <h2>{mio === 1 ? '¡Ganaste!' : `Quedaste ${puestoDe(mio)}`}</h2>
      <table>
        <thead>
          <tr>
            <th scope="col" colSpan={2}>
              <small>{mio === 1 ? 'LGTM' : 'Changes requested'}</small>
            </th>
            <th scope="col">
              <small>Rondas</small>
            </th>
            <th scope="col">
              <small>Bajó</small>
            </th>
            <th scope="col">
              <small>Se la dio solo</small>
            </th>
          </tr>
        </thead>
        <tbody>
          {tabla.map(({ i, puesto, ganadas, bajas, propias }) => (
            <tr
              key={i}
              className={i === yo ? 'yo' : ''}
              style={{ '--acento': colorDe(i) } as CSSProperties}
            >
              <td>{puestoDe(puesto)}</td>
              <th scope="row">
                {nombres[i]}
                <small>
                  {puestos[i]?.lugar === null
                    ? ' CPU'
                    : puestos[i]?.nombre
                      ? ` ${obtenerPersonaje(puestos[i].id)?.nombre}`
                      : ''}
                </small>
              </th>
              <td>{ganadas}</td>
              <td>{bajas}</td>
              <td>{propias}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {enLinea ? (
        <DespuesDeJugar />
      ) : (
        <div className="resultados-botones">
          <button autoFocus onClick={() => jugarSolo()}>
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
