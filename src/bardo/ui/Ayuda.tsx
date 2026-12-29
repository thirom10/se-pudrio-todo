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
        <>
          <p>
            Gana <b>el que queda en pie</b>. Tirar a alguien contra la pared o un mueble duele el
            triple, y donde no hay pared la gente lo agarra y te lo deja servido.
          </p>
          <ul>
            <li>
              <b>En rojo:</b> solo te baja un golpe fuerte, un especial, un objeto o una pared. Si
              zafás un rato, recuperás algo de vida.
            </li>
            <li>
              <b>Contragolpe:</b> cubrite justo antes de que llegue el golpe y se lo devolvés.
            </li>
            <li>
              <b>A mitad de la pelea</b> el lugar cambia y empieza a caer de todo: salí del círculo.
            </li>
          </ul>
        </>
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
