/**
 * Dónde va la cámara. Siempre mira para el mismo lado: con varios alrededor, si girara no se sabría para
 * dónde es "adelante". Sigue al que uno maneja, se corre hacia donde está la pelea y se aleja si se abren.
 */
import { distancia, vive } from '../motor/sentidos';
import type { Pelea } from '../motor/tipos';

export interface Toma {
  /** El punto que mira. */
  x: number;
  y: number;
  z: number;
  /** Cuánto se aleja hacia el frente y cuánto sube. */
  lejos: number;
  alto: number;
  /** Rapidez con que llega. */
  k: number;
}

/** Los que están a más de esto no mueven la cámara (m). */
const INTERESA = 6;
/** Cuánto pesa la pelea contra el que uno maneja. */
const PESO_DE_LOS_DEMAS = 0.42;
const CERCA = 5.6;
const LEJOS = 8.8;
/** Bajo techo no sube más que esto: se verían los paneles desde arriba. */
const TECHO = 3.55;
const MIRA = 0.95;

export function tomaDe(
  s: Pelea,
  mirando: number,
  aspecto = 16 / 9,
  // Donde hay gente en vez de paredes, es al aire libre.
  techo = s.conGente ? Infinity : TECHO,
): Toma {
  const yo = s.peleadores[mirando]!;
  // En pantallas angostas entra menos a lo ancho.
  const angosta = Math.max(1, 1.5 / Math.max(0.5, aspecto));
  if (s.fase === 'fin') {
    const g = s.peleadores[s.ganador ?? mirando]!.f;
    return { x: g.x, y: 1.15, z: g.z, lejos: 3.7 * angosta, alto: 0.75, k: 2.2 };
  }
  let [x, z, pesos, ancho] = [0, 0, 0, 0];
  s.peleadores.forEach((p, i) => {
    if (i === mirando || !vive(p)) return;
    const d = distancia(yo.f, p.f);
    if (d > INTERESA) return;
    const peso = (1 - d / INTERESA) * (i === yo.blanco ? 2 : 1);
    x += (p.f.x - yo.f.x) * peso;
    z += (p.f.z - yo.f.z) * peso;
    pesos += peso;
    ancho = Math.max(ancho, Math.abs(p.f.x - yo.f.x) + Math.abs(p.f.z - yo.f.z) * 0.8);
  });
  const correr = pesos > 0 ? PESO_DE_LOS_DEMAS / Math.max(1, pesos) : 0;
  const lejos = Math.min(LEJOS, Math.max(CERCA, 4.6 + ancho * 0.72)) * angosta;
  // En la cuenta se ve a todos de lejos y la cámara va bajando.
  const abre = s.fase === 'cuenta' ? 1 - Math.min(1, s.faseTicks / 150) : 0;
  return {
    x: (yo.f.x + x * correr) * (1 - abre),
    y: MIRA,
    z: (yo.f.z + z * correr) * (1 - abre),
    lejos: lejos + abre * 4,
    alto: Math.min(techo - MIRA, lejos * 0.46 + abre * 2.2),
    k: s.fase === 'cuenta' ? 3 : 4.5,
  };
}
