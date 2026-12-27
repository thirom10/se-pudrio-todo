/** Para las pruebas: una pista chica y carreras armadas a gusto. */
import { crearCarrera, avanzarCarrera } from './carrera';
import type { Opciones } from './carrera';
import { crearPista } from './pista';
import { TICKS_LARGADA } from './constantes';
import { VOLANTE_SUELTO } from './tipos';
import type { Carrera, Kart, Pista, Volante } from './tipos';

/** Un óvalo con dos rectas de 120 m y curvas de 40 m de radio. */
export const OVALO = crearPista({
  id: 'ovalo',
  mitad: 6,
  banquina: 3,
  puntos: [
    { x: 0, z: 0 },
    { x: 0, z: 60 },
    ...[1, 2, 3].map((i) => ({
      x: 40 - 40 * Math.cos((i * Math.PI) / 4),
      z: 60 + 40 * Math.sin((i * Math.PI) / 4),
    })),
    { x: 80, z: 60 },
    { x: 80, z: 0 },
    { x: 80, z: -60 },
    ...[1, 2, 3].map((i) => ({
      x: 40 + 40 * Math.cos((i * Math.PI) / 4),
      z: -60 - 40 * Math.sin((i * Math.PI) / 4),
    })),
    { x: 0, z: -60 },
  ],
  cajas: [40],
  empanadas: [{ en: 20, cuantas: 3, d: 0 }],
});

/** Un playón enorme, para derrapar sin chocar. */
export const PLAYON = crearPista({
  id: 'playon',
  mitad: 90,
  banquina: 5,
  puntos: Array.from({ length: 12 }, (_, i) => ({
    x: 300 - 300 * Math.cos((i * Math.PI) / 6),
    z: 300 * Math.sin((i * Math.PI) / 6),
  })),
  cajas: [],
  empanadas: [],
});

const MEDIO = { velocidad: 5, fuerza: 5, aguante: 5 };

export function carreraDe(
  personas: number,
  cpus = 0,
  { pista = OVALO, verde = true, ...opciones }: Opciones & { verde?: boolean; pista?: Pista } = {},
): Carrera {
  const c = crearCarrera(
    pista,
    Array.from({ length: personas + cpus }, (_, i) => ({
      id: `k${i}`,
      stats: MEDIO,
      humano: i < personas,
    })),
    opciones,
  );
  if (verde) correr(c, TICKS_LARGADA);
  return c;
}

/** Avanza `ticks` con el mismo volante (o uno por tick) para la primera persona. */
export function correr(
  c: Carrera,
  ticks: number,
  v: Partial<Volante> | ((i: number, k: Kart) => Partial<Volante>) = {},
): Carrera['sucesos'] {
  const vistos: Carrera['sucesos'] = [];
  for (let i = 0; i < ticks; i++) {
    const pide = typeof v === 'function' ? v(i, c.karts[0]!) : v;
    avanzarCarrera(c, { 0: { ...VOLANTE_SUELTO, ...pide } });
    vistos.push(...c.sucesos);
  }
  return vistos;
}
