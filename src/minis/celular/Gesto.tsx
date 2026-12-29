/**
 * Jugar moviendo el celular. Lo que se hizo viaja como si fuera la palanca y los botones, así que para la pantalla es
 * un joystick más. Si no hay movimiento, queda el joystick de siempre.
 */
import { useEffect, useRef, useState } from 'react';
import type { Mando } from '../mando';
import { SinGravedad, Sacudones, Tiro, inclinacion, volante } from './gestos';
import { Boton, Joystick } from './Joystick';
import { alMoverse, pedirMovimiento, useMovimiento } from './movimiento';
import { useMando } from './useMando';

/** Que la pantalla no se dé vuelta al inclinarlo. Los navegadores lo dejan solo en pantalla completa, y el iPhone no. */
function useSinGirar(): void {
  useEffect(() => {
    const o = globalThis.screen?.orientation as
      (ScreenOrientation & { lock?: (como: string) => Promise<void> }) | undefined;
    o?.lock?.(o.type).catch(() => {});
    return () => {
      try {
        o?.unlock?.();
      } catch {
        // No estaba trabada.
      }
    };
  }, []);
}

export function Gesto({ mando }: { mando: Mando }) {
  useSinGirar();
  const estado = useMovimiento((s) => s.estado);
  if (estado !== 'anda' || !mando.gesto)
    return (
      <>
        {estado === 'pide' && (
          <button className="grande gesto-pedir" onClick={() => void pedirMovimiento()}>
            Usar el movimiento
          </button>
        )}
        <Joystick mando={mando} />
      </>
    );
  if (mando.gesto === 'inclinar') return <Inclinar mando={mando} />;
  if (mando.gesto === 'volante') return <Volante mando={mando} />;
  if (mando.gesto === 'agitar') return <Agitar mando={mando} />;
  return <Lanzar />;
}

const mover = (que: Parameters<ReturnType<typeof useMando.getState>['mover']>[0]) =>
  useMando.getState().mover(que);
/** Un toque de botón, entero. */
const tocar = (cual: 'a' | 'b') => {
  mover({ [cual]: true });
  mover({ [cual]: false });
};
const soltar = () => useMando.getState().soltar();

/** El celular es una bandeja. La burbuja muestra para dónde está inclinada. */
function Inclinar({ mando }: { mando: Mando }) {
  const burbuja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let [x, y, mandado] = [0, 0, 0];
    const dejar = alMoverse((m, ahora) => {
      const i = inclinacion(m, globalThis.screen?.orientation?.angle ?? 0);
      // Un poco de calma: el pulso y los pasos no son inclinar.
      x += (i.x - x) * 0.35;
      y += (i.y - y) * 0.35;
      if (burbuja.current) burbuja.current.style.transform = `translate(${x * 130}%, ${y * 130}%)`;
      if (ahora - mandado < 30) return;
      mandado = ahora;
      mover({ x, y });
    });
    return () => {
      dejar();
      soltar();
    };
  }, []);
  return (
    <div className="gesto">
      <div className="gesto-bandeja" aria-label="La bandeja">
        <div ref={burbuja} />
      </div>
      <Botones mando={mando} />
    </div>
  );
}

const enIphone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  // El iPad dice que es una Mac, pero las Mac no se tocan.
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Se dobla bajando un lado; los botones quedan bajo los pulgares, uno de cada lado. */
function Volante({ mando }: { mando: Mando }) {
  const rueda = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const iphone = enIphone();
    let [x, mandado] = [0, 0];
    const dejar = alMoverse((m, ahora) => {
      x += (volante(m, globalThis.screen?.orientation?.angle ?? 0, iphone) - x) * 0.4;
      if (rueda.current) rueda.current.style.transform = `rotate(${x * 70}deg)`;
      if (ahora - mandado < 30) return;
      mandado = ahora;
      mover({ x });
    });
    return () => {
      dejar();
      soltar();
    };
  }, []);
  return (
    <div className="gesto gesto-volante">
      <div ref={rueda} className="gesto-rueda" aria-label="El volante" />
      <Botones mando={mando} />
    </div>
  );
}

function Botones({ mando }: { mando: Mando }) {
  return (
    <div className="joystick-botones gesto-botones">
      {(['a', 'b'] as const).map((b) => mando[b] && <Boton key={b} cual={b} texto={mando[b]} />)}
    </div>
  );
}

function Agitar({ mando }: { mando: Mando }) {
  const lata = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const [quieto, sacudones] = [new SinGravedad(), new Sacudones()];
    let lado = 1;
    const dejar = alMoverse((m, ahora) => {
      if (!sacudones.pasar(quieto.leer(m, ahora), ahora)) return;
      tocar('a');
      lado = -lado;
      if (lata.current) lata.current.style.transform = `rotate(${lado * 14}deg)`;
    });
    return () => {
      dejar();
      soltar();
    };
  }, []);
  return (
    <div className="gesto">
      <div ref={lata} className="gesto-lata">
        ¡Agitá!
      </div>
      <p className="gesto-aviso">Agarrá fuerte el celular</p>
      <div className="joystick-botones gesto-botones">
        {mando.b && <Boton cual="b" texto={mando.b} />}
      </div>
    </div>
  );
}

/** Lo que se sostiene lo mandado, para que llegue aunque se pierda algún paquete (ms). */
const SOSTENER = 450;

/**
 * Hay que tener el dedo apoyado mientras se hace el gesto. No es solo para apuntar: con el pulgar en la pantalla el
 * celular no se escapa de la mano.
 */
function Lanzar() {
  const [agarrado, setAgarrado] = useState(false);
  const dedo = useRef(false);
  useEffect(() => {
    const [quieto, tiro] = [new SinGravedad(), new Tiro()];
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const dejar = alMoverse((m, ahora) => {
      const fuerza = quieto.leer(m, ahora);
      if (!dedo.current) return tiro.olvidar();
      const salio = tiro.pasar(fuerza, ahora);
      if (salio === null) return;
      navigator.vibrate?.(80);
      clearTimeout(reloj);
      mover({ x: salio, b: true });
      reloj = setTimeout(() => mover({ x: 0, b: false }), SOSTENER);
    });
    return () => {
      dejar();
      clearTimeout(reloj);
      soltar();
    };
  }, []);
  const poner = (si: boolean) => {
    dedo.current = si;
    setAgarrado(si);
    mover({ y: si ? 1 : 0 });
  };
  return (
    <div className="gesto">
      <p className="gesto-aviso fuerte" role="alert">
        No sueltes el celular
      </p>
      <button
        className={`gesto-agarre ${agarrado ? 'apretado' : ''}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          navigator.vibrate?.(12);
          poner(true);
        }}
        onPointerUp={() => poner(false)}
        onPointerCancel={() => poner(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {agarrado
          ? 'Ahora hacé el gesto, sin levantar el dedo'
          : 'Apoyá el pulgar acá y no lo levantes'}
      </button>
      <p className="gesto-aviso">Corto y con lugar alrededor: con poca fuerza alcanza</p>
    </div>
  );
}
