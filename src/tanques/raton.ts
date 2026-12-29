/**
 * El mouse mientras se juega. El navegador lo tiene que "capturar" para que no se choque con el borde de la pantalla:
 * eso lo permite recién después de un clic o una tecla, y Esc siempre lo suelta. Capturado, moverlo gira la cámara y
 * el botón izquierdo dispara.
 */

/** Radianes por píxel, y partes de `alza` por píxel. */
const GIRA = 0.0024;
const SUBE = 0.0022;
/** Hay navegadores que cada tanto mandan un salto enorme: se ignora. */
const SALTO = 400;
/** Recién soltado con Esc, el navegador no lo vuelve a dar por un rato (ms). */
const ESPERA = 1400;

export interface Raton {
  /** Está apretado el botón, o se apretó y se soltó desde la última vez que se preguntó. */
  dispara: () => boolean;
  /** Lo captura, si el navegador deja. */
  pedir: () => void;
  /** Se lo devuelve a la persona, para que use un menú. */
  devolver: () => void;
  /** Cuándo lo soltó el navegador por su cuenta (Esc o cambiar de ventana). */
  soltado: () => number;
  soltar: () => void;
}

export function engancharRaton(
  {
    jugando,
    velocidad,
    alMover,
    alCambiar,
    alPerderlo,
  }: {
    jugando: () => boolean;
    velocidad: () => number;
    alMover: (gira: number, sube: number) => void;
    alCambiar: (capturado: boolean) => void;
    /** Se soltó sin que nadie lo pidiera, en plena partida. */
    alPerderlo: () => void;
  },
  ventana: Window = window,
): Raton {
  const doc = ventana.document;
  const cuerpo = doc.body;
  const mio = () => doc.pointerLockElement === cuerpo;
  let [apretado, nuevo, tenia] = [false, false, false];
  let cuando = -Infinity;
  let reintento: ReturnType<typeof setTimeout> | undefined;

  const pedir = (otra = true) => {
    clearTimeout(reintento);
    if (mio() || !jugando() || !cuerpo.requestPointerLock) return;
    // Los navegadores viejos no devuelven nada; los nuevos, una promesa que falla si no dejan.
    Promise.resolve(cuerpo.requestPointerLock() as unknown).catch(() => {
      if (otra) reintento = setTimeout(() => pedir(false), ESPERA);
    });
  };
  const devolver = () => {
    clearTimeout(reintento);
    [apretado, nuevo] = [false, false];
    if (!mio()) return;
    // Lo suelta el juego: no es que la persona se quiso ir.
    tenia = false;
    doc.exitPointerLock();
  };

  const cambio = () => {
    const [antes, ahora] = [tenia, mio()];
    tenia = ahora;
    alCambiar(ahora);
    if (ahora || !antes) return;
    [apretado, nuevo] = [false, false];
    cuando = performance.now();
    if (jugando()) alPerderlo();
  };
  const mover = (e: MouseEvent) => {
    if (!mio() || !jugando()) return;
    const { movementX: x, movementY: y } = e;
    if (Math.abs(x) > SALTO || Math.abs(y) > SALTO) return;
    const k = velocidad();
    alMover(-x * GIRA * k, -y * SUBE * k);
  };
  const abajo = (e: MouseEvent) => {
    if (!jugando()) return;
    // Un clic en un botón es para el botón.
    if ((e.target as Element | null)?.closest?.('button, a, input, select')) return;
    // El clic que lo captura no dispara: saldría un tiro para cualquier lado.
    if (!mio()) return pedir();
    if (e.button === 0) [apretado, nuevo] = [true, true];
  };
  const arriba = (e: MouseEvent) => {
    if (e.button === 0) apretado = false;
  };
  const menu = (e: Event) => {
    if (mio()) e.preventDefault();
  };
  doc.addEventListener('pointerlockchange', cambio);
  ventana.addEventListener('mousemove', mover);
  ventana.addEventListener('mousedown', abajo);
  ventana.addEventListener('mouseup', arriba);
  ventana.addEventListener('contextmenu', menu);
  return {
    dispara: () => {
      const tira = apretado || nuevo;
      nuevo = false;
      return tira;
    },
    pedir: () => pedir(),
    devolver,
    soltado: () => cuando,
    soltar: () => {
      devolver();
      doc.removeEventListener('pointerlockchange', cambio);
      ventana.removeEventListener('mousemove', mover);
      ventana.removeEventListener('mousedown', abajo);
      ventana.removeEventListener('mouseup', arriba);
      ventana.removeEventListener('contextmenu', menu);
      alCambiar(false);
    },
  };
}
