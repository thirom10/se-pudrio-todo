/** Cómo se juega: qué hace cada tecla, qué muestra el radar y qué trae cada caja. */
import { mandosConectados } from '../../ui/mandos';
import { useMandos } from '../../ui/useMandos';
import { ayudaDeManejo } from '../controles';
import { PODERES } from '../motor/poderes';

export function Ayuda({ corta = false }: { corta?: boolean }) {
  // Que cambien los nombres de los botones al enchufar otro.
  useMandos((s) => s.lista);
  return (
    <div className="tanques-ayuda">
      {!corta && (
        <p>
          Una bala alcanza para bajar a cualquiera, <b>y las tuyas también te bajan a vos</b>:
          rebotan cinco segundos. El último que queda gana la ronda.
        </p>
      )}
      <table className="ayuda">
        <thead>
          <tr>
            <th>Manejo</th>
            <th>Teclado y mouse</th>
            <th>Joystick</th>
          </tr>
        </thead>
        <tbody>
          {ayudaDeManejo(mandosConectados()[0]).map(([que, tecla, boton]) => (
            <tr key={que}>
              <td>{que}</td>
              <td>
                <kbd>{tecla}</kbd>
              </td>
              <td>
                <kbd>{boton}</kbd>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!corta && (
        <>
          <p>
            <b>La torreta</b> apunta a donde mira la cámara, vaya para donde vaya el tanque.{' '}
            <b>El radar</b> muestra al que ves, al que tenés cerca y al que acaba de disparar.
            Pasado un minuto, a todos. La <b>flecha roja</b> avisa por dónde viene algo que te va a
            pegar.
          </p>
          <ul>
            {Object.entries(PODERES).map(([id, { nombre, color, ayuda }]) => (
              <li key={id}>
                <i style={{ background: color }} />
                <span>
                  <b>{nombre}:</b> {ayuda}.
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
