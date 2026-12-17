/**
 * Efectos sintetizados con WebAudio (sin archivos): golpe, bloqueo, K.O., X-ray, especial, llaves y objetos.
 * El contexto se crea con el primer sonido (después de una tecla, como piden los navegadores).
 */
import type { EngineEvent } from '../engine/types';

let ctx: AudioContext | null = null;

function contexto(): AudioContext | null {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext();
  } catch {
    return null;
  }
  return ctx;
}

function tono(
  frecuencia: number,
  duracion: number,
  tipo: OscillatorType,
  volumen: number,
  fin?: number,
) {
  const ac = contexto();
  if (!ac) return;
  if (ac.state === 'suspended') void ac.resume();
  const t = ac.currentTime;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(frecuencia, t);
  if (fin) o.frequency.exponentialRampToValueAtTime(fin, t + duracion);
  g.gain.setValueAtTime(volumen, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duracion);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + duracion);
}

export function sonarEvento(ev: EngineEvent): void {
  switch (ev.type) {
    case 'hit':
      tono(180, 0.12, 'square', 0.15, 60);
      break;
    case 'block':
      tono(900, 0.06, 'triangle', 0.08, 500);
      break;
    case 'guard_break':
      tono(300, 0.3, 'sawtooth', 0.12, 80);
      break;
    case 'ko':
      tono(120, 0.7, 'sawtooth', 0.18, 40);
      break;
    case 'special':
      tono(220, 0.25, 'sawtooth', 0.12, 660);
      break;
    case 'throw':
    case 'prop_hit':
      tono(140, 0.2, 'square', 0.16, 50);
      break;
    case 'throw_tech':
      tono(600, 0.12, 'triangle', 0.1, 1200);
      break;
    case 'prop_pickup':
    case 'prop_throw':
      tono(400, 0.08, 'triangle', 0.07, 250);
      break;
    case 'xray_start':
    case 'xray_hit':
      tono(80, 0.5, 'sine', 0.25, 400);
      break;
    default:
      break;
  }
}
