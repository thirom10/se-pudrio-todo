/** El que maneja el menú, eligiendo los mini juegos y las rondas de cada uno desde su celular. */
import type { Accion, JuegoParaElegir } from '../conexion/mensajes';
import { useMando } from './useMando';

const mandar = (id: string) => {
  navigator.vibrate?.(12);
  useMando.getState().enviar({ t: 'accion', id });
};

export function Juegos({
  juegos,
  acciones,
}: {
  juegos: readonly JuegoParaElegir[];
  acciones: readonly Accion[];
}) {
  return (
    <>
      <ul className="celular-juegos" aria-label="Mini juegos">
        {juegos.map((x) => (
          <li key={x.id} className={`${x.veces ? '' : 'sacado'} ${x.falta ? 'falta' : ''}`}>
            <button
              className="celular-juego"
              aria-pressed={x.veces > 0}
              onClick={() => mandar(`sacar:${x.id}`)}
            >
              <strong>{x.nombre}</strong>
              <small>{x.falta || (x.veces ? 'Tocá para sacarlo' : 'Sacado')}</small>
            </button>
            <button
              className="celular-paso"
              aria-label={`Una ronda menos de ${x.nombre}`}
              disabled={x.veces === 0}
              onClick={() => mandar(`menos:${x.id}`)}
            >
              −
            </button>
            <b aria-label={`Rondas de ${x.nombre}`}>{x.veces}</b>
            <button
              className="celular-paso"
              aria-label={`Una ronda más de ${x.nombre}`}
              onClick={() => mandar(`mas:${x.id}`)}
            >
              +
            </button>
          </li>
        ))}
      </ul>
      <div className="celular-abajo">
        {acciones.map((a) => (
          <button key={a.id} className={a.fuerte ? 'fuerte' : ''} onClick={() => mandar(a.id)}>
            {a.texto}
          </button>
        ))}
      </div>
    </>
  );
}
