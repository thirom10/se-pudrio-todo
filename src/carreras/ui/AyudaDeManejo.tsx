/** Qué hace cada tecla y para qué sirve cada poder. */
import type { Poder } from '../motor/tipos';
import { PODERES } from '../motor/poderes';
import { useMandos } from '../../ui/useMandos';
import { ayudaDeManejo } from '../controles';
import { IconoDePoder } from './IconoDePoder';

export function AyudaDeManejo({ poderes = true }: { poderes?: boolean }) {
  const mando = useMandos((s) => s.lista[0]);
  return (
    <div className="manejo">
      <table className="ayuda">
        <thead>
          <tr>
            <th />
            <th>Teclado</th>
            <th>Joystick</th>
          </tr>
        </thead>
        <tbody>
          {ayudaDeManejo(mando).map(([accion, tecla, boton]) => (
            <tr key={accion}>
              <td>{accion}</td>
              <td>
                <kbd>{tecla}</kbd>
              </td>
              <td>{boton}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <b>Derrape:</b> doblá, saltá y mantené apretado. Cuando la barra se ponga roja, tocá el
        turbo sin soltar: podés encadenar tres. Si se llena del todo, se ahoga.
      </p>
      {poderes && (
        <>
          <p>
            <b>Empanadas:</b> cada una te hace más rápido. Con diez, los poderes salen recargados.
          </p>
          <ul className="manejo-poderes">
            {(Object.keys(PODERES) as Poder[]).map((p) => (
              <li key={p}>
                <IconoDePoder poder={p} />
                <span>
                  <b>{PODERES[p].nombre}:</b> {PODERES[p].detalle.toLowerCase()}.
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
