/**
 * Qué color se busca y cómo va cada uno. El pedido se escribe en blanco: si se mostrara, se le podría apuntar con la
 * cámara a la propia pantalla. Las fotos aparecen todas juntas al final de la ronda.
 */
import type { CSSProperties } from 'react';
import type { Participante } from '../estado';
import { COLORES } from '../juegos/color/colores';
import { RONDAS, TIRA, pasando, pedido } from '../juegos/color/motor';
import type { Colores } from '../juegos/color/motor';
import { TICKS } from '../motor/tipos';
import './color.css';

const segundos = (ticks: number) => `${(ticks / TICKS).toFixed(1).replace('.', ',')} s`;

export function PanelDeColor({
  s,
  participantes,
}: {
  s: Colores;
  participantes: readonly Participante[];
}) {
  if (s.ronda < 0 || s.fase === 'fin') return null;
  const { nombre } = COLORES[pedido(s)]!;
  return (
    <div className="minis-color">
      <p>
        <small>
          Color {s.ronda + 1} de {RONDAS}
        </small>
        <strong>Algo {nombre}</strong>
      </p>
      <ul>
        {participantes.map((p, i) => {
          const c = s.gente[i]!;
          const puesto = s.encontraron.indexOf(i);
          const suma = puesto < 0 ? 0 : s.gente.length - puesto;
          return (
            <li key={p.id} style={{ '--acento': p.color } as CSSProperties}>
              <strong>{p.nombre}</strong>
              <div className={puesto === 0 ? 'primero' : ''}>
                {s.momento === 'resultado' ? (
                  c.foto ? (
                    <img src={c.foto} alt={`Lo que encontró ${p.nombre}`} />
                  ) : (
                    <b>{c.tardo === null ? 'Nada' : '✓'}</b>
                  )
                ) : c.tardo !== null ? (
                  <b>✓</b>
                ) : c.camara ? (
                  <span>Buscando…</span>
                ) : s.momento === 'busca' ? (
                  <Tira color={COLORES[pasando(s, i)]!.muestra} van={c.van} />
                ) : (
                  <span>Listo</span>
                )}
              </div>
              <small>{c.tardo === null ? '\u00a0' : `+${suma} · ${segundos(c.tardo)}`}</small>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Para el que juega sin cámara: el color que pasa ahora y cuántos lleva. */
function Tira({ color, van }: { color: string; van: number }) {
  return (
    <span className="minis-tira">
      <i style={{ background: color }} />
      {'●'.repeat(van)}
      {'○'.repeat(Math.max(0, TIRA.hacen - van))}
    </span>
  );
}
