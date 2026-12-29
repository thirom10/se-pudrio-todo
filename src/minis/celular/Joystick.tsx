/**
 * La palanca y los botones. La palanca nace donde se apoya el dedo, así no hay que mirar el celular, y si
 * el dedo se va lejos, lo sigue. También anda con el teclado, para probar en la compu.
 */
import { useEffect, useRef } from 'react';
import type { PointerEvent } from 'react';
import type { Mando } from '../mando';
import { Teclado, esTecla } from '../teclado';
import { useMando } from './useMando';

/** Hasta dónde se corre la palanca (px). */
const RADIO = 58;

export function Joystick({ mando }: { mando: Mando }) {
  const botones = (['a', 'b'] as const).filter((b) => mando[b]);
  // Si cambia de mini juego con el dedo apoyado, que no quede apretado.
  useEffect(() => () => useMando.getState().soltar(), []);
  useTeclado();
  return (
    <div className={`joystick ${mando.palanca ? '' : 'solo-boton'}`}>
      {mando.palanca && <Palanca alMover={(x, y) => useMando.getState().mover({ x, y })} />}
      {botones.length > 0 && (
        <div className="joystick-botones">
          {botones.map((b) => (
            <Boton key={b} cual={b} texto={mando[b]!} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Menos que esto, y sin moverse, es un toque y no la palanca (ms y px). */
const TOQUE = { dura: 220, corre: 10 };

export function Palanca({
  alMover,
  alTocar,
  nombre = 'Palanca',
}: {
  alMover: (x: number, y: number) => void;
  alTocar?: () => void;
  nombre?: string;
}) {
  const base = useRef<HTMLDivElement>(null);
  const perilla = useRef<HTMLDivElement>(null);
  const dedo = useRef<{ id: number; x: number; y: number } | null>(null);
  /** Dónde y cuándo se apoyó; `null` si ya se movió. */
  const toque = useRef<{ x: number; y: number; t: number } | null>(null);

  const dibujar = (x: number, y: number) => {
    const { current: b } = base;
    if (!b || !perilla.current) return;
    if (dedo.current) {
      const caja = b.parentElement!.getBoundingClientRect();
      b.style.left = `${dedo.current.x - caja.left}px`;
      b.style.top = `${dedo.current.y - caja.top}px`;
    } else b.style.left = b.style.top = '';
    perilla.current.style.transform = `translate(${x * RADIO}px, ${y * RADIO}px)`;
  };
  const mover = (e: PointerEvent) => {
    const d = dedo.current;
    if (!d || e.pointerId !== d.id) return;
    const t = toque.current;
    if (t && Math.hypot(e.clientX - t.x, e.clientY - t.y) > TOQUE.corre) toque.current = null;
    let [x, y] = [e.clientX - d.x, e.clientY - d.y];
    const lejos = Math.hypot(x, y);
    if (lejos > RADIO) {
      // La base se corre detrás del dedo: al volver para el otro lado responde enseguida.
      const k = RADIO / lejos;
      d.x = e.clientX - x * k;
      d.y = e.clientY - y * k;
      [x, y] = [x * k, y * k];
    }
    alMover(x / RADIO, y / RADIO);
    dibujar(x / RADIO, y / RADIO);
  };
  const soltar = (e: PointerEvent) => {
    if (dedo.current?.id !== e.pointerId) return;
    dedo.current = null;
    alMover(0, 0);
    if (toque.current && e.timeStamp - toque.current.t < TOQUE.dura) alTocar?.();
    dibujar(0, 0);
  };
  return (
    <div
      className="palanca-zona"
      aria-label={nombre}
      onPointerDown={(e) => {
        if (dedo.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dedo.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        toque.current = { x: e.clientX, y: e.clientY, t: e.timeStamp };
        dibujar(0, 0);
      }}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={soltar}
    >
      <div ref={base} className="palanca">
        <div ref={perilla} className="palanca-perilla" />
      </div>
    </div>
  );
}

export function Boton({ cual, texto }: { cual: 'a' | 'b'; texto: string }) {
  const boton = useRef<HTMLButtonElement>(null);
  const poner = (si: boolean) => {
    boton.current?.classList.toggle('apretado', si);
    useMando.getState().mover({ [cual]: si });
  };
  return (
    <button
      ref={boton}
      className={`joystick-boton boton-${cual}`}
      // Al apoyar el dedo y no al soltarlo: en los reflejos cuenta cada instante.
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        navigator.vibrate?.(12);
        poner(true);
      }}
      onPointerUp={() => poner(false)}
      onPointerCancel={() => poner(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {texto}
    </button>
  );
}

function useTeclado(): void {
  useEffect(() => {
    const teclado = new Teclado();
    const tecla = (e: KeyboardEvent) => {
      if (!esTecla(e.code) || e.repeat) return;
      e.preventDefault();
      if (e.type === 'keydown') teclado.apretar(e.code);
      else teclado.soltar(e.code);
      useMando.getState().mover(teclado.palanca());
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('keyup', tecla);
    return () => {
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('keyup', tecla);
    };
  }, []);
}
