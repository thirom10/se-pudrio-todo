/** Buscar un color con la cámara, o cazarlo en los que van pasando si no se usa. */
import { useEffect, useRef, useState } from 'react';
import { ALCANZA, COLORES, cuantoHay } from '../juegos/color/colores';
import type { Extra } from '../mando';
import { mirar, prenderCamara, sacarFoto, useCamara } from './camara';
import { useMando } from './useMando';

/** Cada cuánto se mira (ms), y cuántas veces seguidas tiene que estar. */
const CADA = 130;
const SEGUIDAS = 4;

export function Buscar({ extra }: { extra: Extract<Extra, { tipo: 'color' }> }) {
  const estado = useCamara((s) => s.estado);
  const conCamara = estado === 'anda';
  useEffect(() => {
    useMando.getState().enviar({ t: 'accion', id: conCamara ? 'con-camara' : 'sin-camara' });
    // Con cada ronda se repite, por si la pantalla no lo escuchó.
  }, [conCamara, extra.ronda]);
  if (conCamara) return <Visor key={extra.ronda} ronda={extra.ronda} color={extra.color} />;
  const pasa = extra.pasa === null ? null : COLORES[extra.pasa];
  return (
    <div className="buscar-tira">
      <i style={{ background: pasa?.muestra ?? '#ffffff14' }} />
      {estado === 'pide' && (
        <button className="grande" onClick={() => void prenderCamara()}>
          Mejor con la cámara
        </button>
      )}
    </div>
  );
}

function Visor({ ronda, color }: { ronda: number; color: number | null }) {
  const imagen = useCamara((s) => s.imagen);
  const video = useRef<HTMLVideoElement>(null);
  const barra = useRef<HTMLElement>(null);
  const [mando, setMando] = useState(false);
  useEffect(() => {
    const { current: v } = video;
    if (!v) return;
    v.srcObject = imagen;
    void v.play().catch(() => {});
    return () => void (v.srcObject = null);
  }, [imagen]);
  useEffect(() => {
    const cual = color === null ? undefined : COLORES[color];
    if (!cual || mando) return;
    const lienzo = document.createElement('canvas');
    let seguidas = 0;
    const reloj = setInterval(() => {
      const { current: v } = video;
      const pixeles = v && mirar(v, lienzo);
      if (!pixeles) return;
      const hay = cuantoHay(cual, pixeles);
      if (barra.current) barra.current.style.transform = `scaleX(${Math.min(1, hay / ALCANZA)})`;
      seguidas = hay >= ALCANZA ? seguidas + 1 : 0;
      if (seguidas < SEGUIDAS) return;
      clearInterval(reloj);
      navigator.vibrate?.(120);
      useMando.getState().enviar({ t: 'hallazgo', ronda, foto: sacarFoto(v, lienzo) });
      setMando(true);
    }, CADA);
    return () => clearInterval(reloj);
  }, [color, ronda, mando]);
  return (
    <div className="buscar-visor">
      <div>
        <video ref={video} playsInline muted />
        <span className="buscar-mira" aria-hidden="true" />
      </div>
      <div className="celular-aire" aria-label="Cuánto hay de ese color">
        <i ref={barra} style={{ transform: 'scaleX(0)' }} />
      </div>
      <p>
        {mando
          ? '¡Eso!'
          : color === null
            ? 'Ahora dicen cuál. Andá sin correr.'
            : 'Llená el círculo con algo de ese color, y con buena luz.'}
      </p>
    </div>
  );
}
