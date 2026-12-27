/** Las placas del garage: el corredor elegido, con sus números, y el dibujo de la pista. */
import type { CSSProperties } from 'react';
import { obtenerPersonaje } from '../../characters/registro';
import { marcaDe } from '../marcas';
import { formatoTiempo } from '../motor/carrera';
import { obtenerPista, trazadoDe } from '../pistas/registro';
import { dibujoDe } from './dibujoDePista';

/** Lo que cada número de la ficha cambia en el kart. */
const STATS = [
  ['velocidad', 'Punta'],
  ['fuerza', 'Arranque'],
  ['aguante', 'Aguante'],
] as const;

export function PlacaDeCorredor({ id }: { id: string }) {
  const ficha = obtenerPersonaje(id);
  if (!ficha) return null;
  return (
    <section
      className="placa placa-2 garage-corredor"
      style={{ '--acento': ficha.colores.acento ?? '#ffc83a' } as CSSProperties}
    >
      <strong className="placa-nombre" key={id}>
        {ficha.nombre}
      </strong>
      <dl className="placa-stats">
        {STATS.map(([clave, nombre]) => (
          <div key={clave}>
            <dt>{nombre}</dt>
            <dd aria-label={`${ficha.stats[clave]} de 10`}>
              <i style={{ width: `${ficha.stats[clave] * 10}%` }} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function PlacaDePista({ id }: { id: string }) {
  const ficha = obtenerPista(id);
  if (!ficha) return null;
  const { camino } = dibujoDe(trazadoDe(ficha));
  const marca = marcaDe(id);
  return (
    <section className="garage-pista" aria-live="polite">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d={camino} className="mapita-borde" />
        <path d={camino} className="mapita-pista" />
      </svg>
      <p>
        {ficha.descripcion}
        <br />
        <small>
          {marca.carrera
            ? `Tu mejor carrera: ${formatoTiempo(marca.carrera)}`
            : 'Todavía no la corriste'}
          {marca.vuelta ? ` · mejor vuelta: ${formatoTiempo(marca.vuelta)}` : ''}
        </small>
      </p>
    </section>
  );
}
