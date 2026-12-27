/** Cómo se pelea acá: qué hace cada tecla y cada botón. */
import { useMandos } from '../../ui/useMandos';
import { mandosConectados } from '../../ui/mandos';
import { ayudaDeAgarre, ayudaDePelea } from '../controles';

export function Ayuda({ corta = false }: { corta?: boolean }) {
  // Que cambien los nombres de los botones al enchufar otro.
  useMandos((s) => s.lista);
  const mando = mandosConectados()[0];
  return (
    <div className="bardo-manejo">
      {!corta && (
        <p>
          Gana <b>el que queda en pie</b>. Tirar a alguien contra la pared o un mueble duele el
          triple, y donde no hay pared la gente lo devuelve de un empujón.
        </p>
      )}
      <Tabla filas={ayudaDePelea(mando)} titulo="Peleando" />
      <Tabla filas={ayudaDeAgarre(mando)} titulo="Con uno agarrado" />
    </div>
  );
}

function Tabla({ filas, titulo }: { filas: [string, string, string][]; titulo: string }) {
  return (
    <table className="ayuda">
      <thead>
        <tr>
          <th>{titulo}</th>
          <th>Teclado</th>
          <th>Joystick</th>
        </tr>
      </thead>
      <tbody>
        {filas.map(([que, tecla, boton]) => (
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
  );
}
