/**
 * El celular como un joystick entero: la palanca o las flechas a la izquierda, los botones a la derecha y,
 * arriba, los que se aprietan con los índices. Qué botones hay lo dice la pantalla (`src/celulares/pads.ts`).
 */
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { BotonDePad, Pad, Zona } from '../pad';
import { Palanca } from './Joystick';
import { useMando } from './useMando';
import './pad.css';

const tocar = (i: number, si: boolean) => useMando.getState().tocarPad((p) => p.boton(i, si));
const mover = (cual: 0 | 1) => (x: number, y: number) =>
  useMando.getState().tocarPad((p) => p.palanca(cual, x, y));

/** Lo que se ve apretado un toque en la palanca de mirar (ms). */
const TOQUE = 60;

/** La cruceta de un joystick estándar. */
const FLECHAS = [
  { i: 12, texto: '▲', nombre: 'Arriba' },
  { i: 14, texto: '◀', nombre: 'Izquierda' },
  { i: 15, texto: '▶', nombre: 'Derecha' },
  { i: 13, texto: '▼', nombre: 'Abajo' },
] as const;

export function PadEntero({ pad }: { pad: Pad }) {
  /** Los que quedan apretados solos. */
  const [puestos, setPuestos] = useState<readonly number[]>([]);
  // Si cambia lo que se juega con el dedo apoyado, que no quede apretado.
  useEffect(() => () => useMando.getState().soltar(), []);

  const poner = (b: BotonDePad, si: boolean) => {
    if (b.queda) {
      if (!si) return;
      setPuestos((p) => (p.includes(b.i) ? p : [...p, b.i]));
    }
    if (si && b.suelta !== undefined) {
      tocar(b.suelta, false);
      setPuestos((p) => p.filter((i) => i !== b.suelta));
    }
    tocar(b.i, si);
  };
  const de = (zona: Zona) => pad.botones.filter((b) => b.zona === zona);
  const grupo = (zona: Zona) => (
    <div className={`pad-${zona}`} data-cuantos={de(zona).length}>
      {de(zona).map((b) => (
        <Boton
          key={b.i}
          texto={b.texto}
          clase={`${b.fuerte ? 'fuerte' : ''} ${puestos.includes(b.i) ? 'puesto' : ''}`}
          poner={(si) => poner(b, si)}
        />
      ))}
    </div>
  );
  const { mira } = pad;
  return (
    <div className={`pad con-${pad.mueve}`}>
      {de('chico').length > 0 && grupo('chico')}
      {(de('izquierda').length > 0 || de('derecha').length > 0) && (
        <div className="pad-hombros">
          {grupo('izquierda')}
          {grupo('derecha')}
        </div>
      )}
      <div className="pad-abajo">
        {pad.mueve === 'palanca' ? (
          <Palanca alMover={mover(0)} />
        ) : (
          <div className="pad-flechas">
            {FLECHAS.map(({ i, texto, nombre }) => (
              <Boton key={i} texto={texto} nombre={nombre} poner={(si) => tocar(i, si)} />
            ))}
          </div>
        )}
        {mira ? (
          <div className="pad-mira" style={{ '--que': `'${mira.texto}'` } as CSSProperties}>
            <Palanca
              nombre={mira.texto}
              alMover={mover(1)}
              alTocar={() => {
                tocar(mira.toque, true);
                setTimeout(() => tocar(mira.toque, false), TOQUE);
              }}
            />
          </div>
        ) : (
          grupo('cara')
        )}
      </div>
    </div>
  );
}

function Boton({
  texto,
  nombre,
  clase = '',
  poner,
}: {
  texto: string;
  nombre?: string;
  clase?: string;
  poner: (si: boolean) => void;
}) {
  const boton = useRef<HTMLButtonElement>(null);
  const cambiar = (si: boolean) => {
    boton.current?.classList.toggle('apretado', si);
    poner(si);
  };
  return (
    <button
      ref={boton}
      type="button"
      className={`pad-boton ${clase}`}
      aria-label={nombre}
      // Al apoyar el dedo, no al soltarlo.
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        navigator.vibrate?.(12);
        cambiar(true);
      }}
      onPointerUp={() => cambiar(false)}
      onPointerCancel={() => cambiar(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {texto}
    </button>
  );
}
