/** Antes de empezar: para qué se usa el movimiento o la cámara, y el botón que da el permiso. */
import type { Sensor } from '../mando';
import { prenderCamara, useCamara } from './camara';
import { pedirMovimiento, useMovimiento } from './movimiento';

const sinHttps = () => !globalThis.isSecureContext;

export function Permiso({ sensor }: { sensor: Sensor }) {
  return (
    <div className="celular-permiso" role="status">
      {sensor === 'movimiento' ? <DeMovimiento /> : <DeCamara />}
    </div>
  );
}

function DeMovimiento() {
  const estado = useMovimiento((s) => s.estado);
  if (estado === 'anda')
    return (
      <p>
        <strong>El movimiento anda.</strong> Agarrá fuerte el celular: nunca lo sueltes.
      </p>
    );
  if (estado === 'pide')
    return (
      <>
        <p>Este se juega moviendo el celular.</p>
        <button className="grande fuerte" onClick={() => void pedirMovimiento()}>
          Usar el movimiento
        </button>
      </>
    );
  if (estado === 'no')
    return (
      <p>
        {sinHttps()
          ? 'El movimiento solo anda en la web publicada. '
          : 'Este celular no presta el movimiento. '}
        Jugás igual, con los botones.
      </p>
    );
  return <p>Probando el movimiento…</p>;
}

function DeCamara() {
  const estado = useCamara((s) => s.estado);
  if (estado === 'anda')
    return (
      <p>
        <strong>La cámara anda.</strong> Se apaga sola al terminar.
      </p>
    );
  if (estado === 'no')
    return (
      <p>
        {sinHttps() ? 'La cámara solo anda en la web publicada. ' : 'No se pudo usar la cámara. '}
        Jugás igual, cazando los colores que pasan.
      </p>
    );
  return (
    <>
      <p>
        Este usa la cámara. La mira solo tu celular: a la pantalla (o a la de cada uno, si juegan
        online) va una fotito de lo que encontrás, y no se guarda.
      </p>
      <button
        className="grande fuerte"
        disabled={estado === 'esperando'}
        onClick={() => void prenderCamara()}
      >
        Usar la cámara
      </button>
      <p className="celular-otros">Sin cámara se juega igual, cazando los colores que pasan.</p>
    </>
  );
}
