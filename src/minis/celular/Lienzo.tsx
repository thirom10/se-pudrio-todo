/** Para dibujar con el dedo. Se manda de a tramos mientras se dibuja; acá se ve al instante. */
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { MAX_TRAMO } from '../conexion/mensajes';
import { pintar } from '../juegos/dibujo/pintar';
import type { Extra } from '../mando';
import { useMando } from './useMando';

interface Trazo {
  color: number;
  puntos: number[];
}
/** Cada cuánto sale un tramo (ms). */
const CADA = 60;
const redondear = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;

export function Lienzo({ extra }: { extra: Extract<Extra, { tipo: 'lienzo' }> }) {
  const { colores, puedeCambiar } = extra;
  const lienzo = useRef<HTMLCanvasElement>(null);
  const trazos = useRef<Trazo[]>([]);
  const [color, setColor] = useState(0);
  /** El dedo que dibuja, y desde qué punto falta mandar. */
  const dedo = useRef<{ id: number; mandado: number; empezo: boolean } | null>(null);
  const { enviar } = useMando.getState();

  const redibujar = () => lienzo.current && pintar(lienzo.current, trazos.current, colores);
  const mandar = () => {
    const [d, t] = [dedo.current, trazos.current.at(-1)];
    if (!d || !t) return;
    while (d.mandado < t.puntos.length) {
      const puntos = t.puntos.slice(d.mandado, d.mandado + MAX_TRAMO);
      enviar({ t: 'trazo', puntos, color: t.color, sigue: d.empezo });
      d.mandado += puntos.length;
      d.empezo = true;
    }
  };
  const mandarDespues = useRef(mandar);
  useEffect(() => {
    mandarDespues.current = mandar;
  });
  useEffect(() => {
    const reloj = setInterval(() => mandarDespues.current(), CADA);
    const { current: c } = lienzo;
    // El dibujo es chico: se rehace entero cuando cambia el tamaño.
    const mirar = new ResizeObserver(() => c && pintar(c, trazos.current, colores));
    if (c) mirar.observe(c);
    return () => {
      clearInterval(reloj);
      mirar.disconnect();
    };
  }, [colores]);

  const anotar = (e: PointerEvent<HTMLCanvasElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const t = trazos.current.at(-1)!;
    const eventos = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const p of eventos.length ? eventos : [e.nativeEvent])
      t.puntos.push(
        redondear((p.clientX - caja.left) / caja.width),
        redondear((p.clientY - caja.top) / caja.height),
      );
    redibujar();
  };
  const soltar = (e: PointerEvent) => {
    if (dedo.current?.id !== e.pointerId) return;
    mandar();
    dedo.current = null;
  };
  return (
    <div className="lienzo">
      <canvas
        ref={lienzo}
        aria-label="Dibujá acá"
        onPointerDown={(e) => {
          if (dedo.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          trazos.current.push({ color, puntos: [] });
          dedo.current = { id: e.pointerId, mandado: 0, empezo: false };
          anotar(e);
        }}
        onPointerMove={(e) => dedo.current?.id === e.pointerId && anotar(e)}
        onPointerUp={soltar}
        onPointerCancel={soltar}
      />
      <div className="lienzo-colores">
        {colores.map((c, i) => (
          <button
            key={c}
            aria-label={`Color ${i + 1}`}
            aria-pressed={i === color}
            style={{ background: c }}
            onClick={() => setColor(i)}
          />
        ))}
        <button
          className="lienzo-accion"
          onClick={() => {
            trazos.current.pop();
            enviar({ t: 'accion', id: 'deshacer' });
            redibujar();
          }}
        >
          Deshacer
        </button>
        <button
          className="lienzo-accion"
          onClick={() => {
            trazos.current = [];
            enviar({ t: 'borrar' });
            redibujar();
          }}
        >
          Borrar
        </button>
        {puedeCambiar && (
          <button className="lienzo-accion" onClick={() => enviar({ t: 'accion', id: 'otra' })}>
            Otra palabra
          </button>
        )}
      </div>
    </div>
  );
}
