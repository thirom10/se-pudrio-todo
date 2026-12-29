/** El dibujo en grande, la palabra con sus huecos y lo que van diciendo. */
import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { Participante } from '../estado';
import { COLORES, dibujante, pista } from '../juegos/dibujo/motor';
import type { Dibujo } from '../juegos/dibujo/motor';
import { pintar } from '../juegos/dibujo/pintar';

export function PanelDeDibujo({
  s,
  participantes,
}: {
  s: Dibujo;
  participantes: readonly Participante[];
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const { version } = s;
  useEffect(() => {
    const { current: c } = lienzo;
    if (!c) return;
    const hacer = () => pintar(c, s.trazos, COLORES);
    hacer();
    const mirar = new ResizeObserver(hacer);
    mirar.observe(c);
    return () => mirar.disconnect();
  }, [s, version]);
  if (!s.palabra) return null;
  const dibuja = participantes[dibujante(s)];
  return (
    <div className="minis-dibujo">
      <div>
        <p className="minis-palabra">{s.mostrando > 0 ? `Era: ${s.palabra}` : pista(s)}</p>
        <canvas ref={lienzo} aria-label="El dibujo" />
      </div>
      <aside>
        <p>
          Dibuja <strong style={{ color: dibuja?.color }}>{dibuja?.nombre}</strong>
        </p>
        <ul>
          {s.charla.map((c, k) => (
            <li
              key={k}
              className={c.texto === null ? 'bien' : ''}
              style={{ '--acento': participantes[c.quien]?.color } as CSSProperties}
            >
              <strong>{participantes[c.quien]?.nombre}</strong>{' '}
              {c.texto === null ? '¡adivinó!' : c.texto}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
