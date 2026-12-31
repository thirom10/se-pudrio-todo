/** El dibujo en grande, la palabra con sus huecos y lo que van diciendo. */
import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { Escribir } from '../celular/Escribir';
import { Lienzo } from '../celular/Lienzo';
import type { Participante } from '../estado';
import { COLORES, dibujante, pista } from '../juegos/dibujo/motor';
import type { Dibujo } from '../juegos/dibujo/motor';
import { pintar } from '../juegos/dibujo/pintar';
import type { EnElCelular } from '../motor/tipos';

export function PanelDeDibujo({
  s,
  participantes,
  mio,
}: {
  s: Dibujo;
  participantes: readonly Participante[];
  /** Lo del que juega en esta compu, que dibuja y escribe acá mismo. */
  mio: EnElCelular | null;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const { version } = s;
  const extra = mio?.extra;
  const dibujaAca = extra?.tipo === 'lienzo';
  useEffect(() => {
    const { current: c } = lienzo;
    if (!c) return;
    const hacer = () => pintar(c, s.trazos, COLORES);
    hacer();
    const mirar = new ResizeObserver(hacer);
    mirar.observe(c);
    return () => mirar.disconnect();
  }, [s, version, dibujaAca]);
  if (!s.palabra) return null;
  const dibuja = participantes[dibujante(s)];
  return (
    <div className="minis-dibujo">
      <div>
        <p className="minis-palabra">{s.mostrando > 0 ? `Era: ${s.palabra}` : pista(s)}</p>
        {dibujaAca ? (
          <Lienzo key={extra.turno} extra={extra} />
        ) : (
          <canvas ref={lienzo} aria-label="El dibujo" />
        )}
        {extra?.tipo === 'escribir' && <Escribir key={extra.turno} />}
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
