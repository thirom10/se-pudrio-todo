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
      tono(80, 0.5, 'sine', 0.25, 400);
      break;
    case 'xray_denied':
      tono(300, 0.12, 'square', 0.06, 200);
      break;
    case 'xray_whiff':
      tono(700, 0.3, 'triangle', 0.08, 200);
      break;
    // Botella que se rompe contra el piso: vidrio agudo y un chapoteo.
    case 'hazard_spawn':
      tono(2400, 0.09, 'triangle', 0.07, 1500);
      tono(3100, 0.07, 'square', 0.03, 2000);
      tono(160, 0.18, 'sine', 0.1, 70);
      break;
    // Resbalón en la cerveza: un silbido que sube y un golpe seco al caer.
    case 'slip':
      tono(260, 0.22, 'sine', 0.12, 1100);
      tono(110, 0.25, 'square', 0.12, 45);
      break;
    default:
      break;
  }
}

/**
 * Efectos con nombre para los guiones de cinemática (`PasoGuion.sonido`). Los nombres que no
 * están acá no suenan: así una ficha puede pedir un sonido antes de que exista.
 */
export function sonarEfecto(id: string): void {
  switch (id) {
    case 'puf':
      tono(500, 0.15, 'triangle', 0.08, 1400);
      break;
    case 'glu':
      // Tres tragos.
      [0, 1, 2].forEach((i) => setTimeout(() => tono(220, 0.18, 'sine', 0.14, 110), i * 330));
      break;
    case 'campanita':
      tono(1320, 0.35, 'sine', 0.08);
      setTimeout(() => tono(1760, 0.45, 'sine', 0.07), 120);
      break;
    case 'golpe':
      tono(140, 0.25, 'square', 0.18, 45);
      break;
    case 'agarre':
      tono(200, 0.12, 'triangle', 0.1, 120);
      break;
    case 'pinita':
      tono(220, 0.06, 'square', 0.07, 90);
      break;
    case 'hueso':
      // Crujido del rayos X.
      tono(90, 0.4, 'sawtooth', 0.2, 40);
      tono(1200, 0.08, 'square', 0.06, 300);
      break;
    case 'madera':
      tono(160, 0.3, 'square', 0.2, 50);
      [0, 1, 2].forEach((i) =>
        setTimeout(() => tono(400 + i * 90, 0.06, 'triangle', 0.08), 60 + i * 50),
      );
      tono(90, 0.4, 'sawtooth', 0.15, 40);
      break;
    case 'crunch':
      [0, 1, 2, 3].forEach((i) =>
        setTimeout(() => tono(900 - i * 120, 0.05, 'square', 0.07, 300), i * 35),
      );
      tono(90, 0.4, 'sawtooth', 0.15, 40);
      break;
    case 'anuncio':
      tono(440, 0.18, 'square', 0.1);
      setTimeout(() => tono(660, 0.35, 'square', 0.1), 180);
      break;
    default:
      break;
  }
}

/** El locutor: una fanfarria corta y, si el navegador tiene voz sintetizada, lo dice. */
export function anunciar(texto: string): void {
  sonarEfecto('anuncio');
  try {
    const voz = globalThis.speechSynthesis;
    if (!voz || typeof SpeechSynthesisUtterance === 'undefined') return;
    const frase = new SpeechSynthesisUtterance(texto);
    frase.lang = 'es-AR';
    frase.rate = 0.95;
    frase.pitch = 0.7;
    voz.cancel();
    voz.speak(frase);
  } catch {
    // Sin voz sintetizada: queda la fanfarria.
  }
}
