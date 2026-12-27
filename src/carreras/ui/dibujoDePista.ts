/** La pista vista de arriba, para el mapita: con la largada abajo y hacia arriba, y todo en 100×100. */
import type { Pista } from '../motor/tipos';

export interface DibujoDePista {
  camino: string;
  /** Lleva un punto del mundo al dibujo. */
  en: (x: number, z: number) => [number, number];
}

const hechos = new WeakMap<Pista, DibujoDePista>();

export function dibujoDe(pista: Pista): DibujoDePista {
  const previo = hechos.get(pista);
  if (previo) return previo;
  const xs = pista.muestras.map((m) => m.x);
  const zs = pista.muestras.map((m) => m.z);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [z0, z1] = [Math.min(...zs), Math.max(...zs)];
  const MARGEN = 7;
  const escala = (100 - MARGEN * 2) / Math.max(x1 - x0, z1 - z0);
  // Yendo hacia +z, la izquierda es +x: en el dibujo va al revés.
  const en = (x: number, z: number): [number, number] => [
    50 - (x - (x0 + x1) / 2) * escala,
    50 - (z - (z0 + z1) / 2) * escala,
  ];
  const puntos = pista.muestras
    .filter((_, i) => i % 4 === 0)
    .map((m) =>
      en(m.x, m.z)
        .map((v) => v.toFixed(1))
        .join(' '),
    );
  const dibujo = { camino: `M${puntos.join('L')}Z`, en };
  hechos.set(pista, dibujo);
  return dibujo;
}
