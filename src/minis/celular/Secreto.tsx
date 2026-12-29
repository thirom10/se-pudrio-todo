/** La palabra secreta: tapada, y se ve mientras se mantiene apretada. Así no la lee el de al lado. */
import { useEffect, useState } from 'react';
import type { Extra } from '../mando';

export function Secreto({ extra }: { extra: Extract<Extra, { tipo: 'secreto' }> }) {
  const [ve, setVe] = useState(false);
  // Si se cambia de app con el dedo apoyado, que no quede a la vista.
  useEffect(() => {
    const tapar = () => setVe(false);
    window.addEventListener('blur', tapar);
    document.addEventListener('visibilitychange', tapar);
    return () => {
      window.removeEventListener('blur', tapar);
      document.removeEventListener('visibilitychange', tapar);
    };
  }, []);
  return (
    <button
      className={`secreto ${ve ? 'abierto' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setVe(true);
      }}
      onPointerUp={() => setVe(false)}
      onPointerCancel={() => setVe(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {ve ? (
        <>
          <small>{extra.categoria}</small>
          <strong>{extra.palabra ?? 'Sos el impostor'}</strong>
          {extra.palabra === null && <span>Disimulá: los demás saben una palabra y vos no</span>}
        </>
      ) : (
        <strong>Mantené apretado para ver</strong>
      )}
    </button>
  );
}

/** Elegir una de varias: el voto, o la palabra del que fue descubierto. */
export function Elegir({
  extra,
  alElegir,
}: {
  extra: Extract<Extra, { tipo: 'elegir' }>;
  alElegir: (id: string) => void;
}) {
  return (
    <div className="elegir" role="radiogroup" aria-label="Elegí uno">
      {extra.opciones.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={o.id === extra.elegida}
          className={o.id === extra.elegida ? 'grande fuerte' : 'grande'}
          onClick={() => {
            navigator.vibrate?.(15);
            alElegir(o.id);
          }}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}
