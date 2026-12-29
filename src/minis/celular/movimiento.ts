/**
 * El sensor de movimiento del celular. Los navegadores lo prestan solo en páginas con https, y el iPhone además
 * pregunta: hay que pedírselo con un toque. Lo que mide no sale del celular; a la pantalla va solo lo que se
 * hizo (`gestos.ts`), con el mismo paquete que la palanca.
 */
import { create } from 'zustand';
import type { Medida } from './gestos';

/** `pide`: falta el toque que da el permiso. `no`: no hay, o dijo que no, y se juega con los botones. */
export type EstadoDeSensor = 'apagado' | 'pide' | 'esperando' | 'anda' | 'no';

type ConPermiso = { requestPermission?: () => Promise<'granted' | 'denied'> };
const clase = (): ConPermiso | undefined =>
  (globalThis as { DeviceMotionEvent?: ConPermiso }).DeviceMotionEvent;

/** Si en este tiempo no midió nada, ese celular no tiene o no lo presta (ms). */
const PACIENCIA = 1500;

export const useMovimiento = create<{ estado: EstadoDeSensor }>(() => ({ estado: 'apagado' }));
const poner = (estado: EstadoDeSensor) => useMovimiento.setState({ estado });

const oidos = new Set<(m: Medida, ahora: number) => void>();
/** Escucha cada medida; devuelve cómo dejar de escuchar. */
export function alMoverse(oir: (m: Medida, ahora: number) => void): () => void {
  oidos.add(oir);
  return () => void oidos.delete(oir);
}

let reloj: ReturnType<typeof setTimeout> | undefined;
let escuchando = false;

const medir = (e: DeviceMotionEvent): void => {
  const m = e.accelerationIncludingGravity;
  // Las compus mandan el evento vacío.
  if (m?.x == null || m.y == null || m.z == null) return;
  if (useMovimiento.getState().estado !== 'anda') {
    clearTimeout(reloj);
    poner('anda');
  }
  const medida = { x: m.x, y: m.y, z: m.z };
  const ahora = performance.now();
  for (const oir of oidos) oir(medida, ahora);
};

function escuchar(): void {
  if (!escuchando) window.addEventListener('devicemotion', medir);
  escuchando = true;
  poner('esperando');
  clearTimeout(reloj);
  reloj = setTimeout(() => poner('no'), PACIENCIA);
}

/** Ya lo dio en esta visita: no hay que volver a preguntar. */
let dado = false;

/** Lo prende si se puede sin preguntar; si no, queda en `pide` hasta que toquen el botón. */
export function prenderMovimiento(): void {
  if (useMovimiento.getState().estado !== 'apagado') return;
  const de = clase();
  if (!de || !globalThis.isSecureContext) poner('no');
  else if (!de.requestPermission || dado) escuchar();
  else poner('pide');
}

/** Con el toque del botón. Hay que llamarla ahí mismo: el iPhone no acepta el pedido más tarde. */
export async function pedirMovimiento(): Promise<void> {
  try {
    dado = (await clase()?.requestPermission?.()) !== 'denied';
  } catch {
    dado = false;
  }
  // Mientras contestaba, puede haber terminado el mini juego.
  if (useMovimiento.getState().estado === 'apagado') return;
  if (dado) escuchar();
  else poner('no');
}

export function apagarMovimiento(): void {
  clearTimeout(reloj);
  if (escuchando) window.removeEventListener('devicemotion', medir);
  escuchando = false;
  poner('apagado');
}
