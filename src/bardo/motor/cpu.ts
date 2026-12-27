/**
 * La CPU: llena los lugares que sobran y maneja al que se le cortó internet. Aprieta los mismos botones que
 * una persona, y lo que se acuerda y el azar van en el estado: todas las compus la ven hacer lo mismo.
 */
import { sortear } from '../../carreras/motor/azar';
import { isFree } from '../../engine/depth';
import { KNOCKDOWN_TICKS } from '../../engine/fighter';
import type { FloorVector } from '../../engine/types';
import { aBits } from '../../online/entradas';
import { NEUTRAL_INPUT } from '../../engine/types';
import type { InputFrame } from '../../engine/types';
import { ALCANCE_DE_AGARRE } from './constantes';
import { puedePedir } from './cosas';
import { enRojo } from './golpes';
import { libre } from './mover';
import { huirDe } from './peligros';
import { coseno, distancia, mirada, vive } from './sentidos';
import type { Peleador, Pelea } from './tipos';

const boton = (b: keyof InputFrame): number => aBits({ ...NEUTRAL_INPUT, [b]: true });
const IZQ = boton('left');
const DER = boton('right');
const ARRIBA = boton('up');
const ABAJO = boton('down');
const CUBRE = boton('block');
const PUNIO = boton('punchLight');
const PUNIO_FUERTE = boton('punchHeavy');
const PATADA = boton('kickLight');
const PATADA_FUERTE = boton('kickHeavy');
const AGARRA = boton('grab');
const SALTA = boton('sideIn');
const CORRE = boton('sideOut');
const CAMBIA = boton('tag');

/** De una dirección a las flechas más parecidas. */
const flechas = (d: FloorVector): number =>
  (d.x > 0.38 ? DER : d.x < -0.38 ? IZQ : 0) | (d.z > 0.38 ? ABAJO : d.z < -0.38 ? ARRIBA : 0);

const girada = (d: FloorVector, lado: number): FloorVector => {
  const k = Math.SQRT1_2;
  return { x: (d.x - d.z * lado) * k, z: (d.z + d.x * lado) * k };
};

/** Camina para allá, rodeando lo que haya en el medio. */
function ir(s: Pelea, p: Peleador, d: FloorVector): number {
  let hacia = d;
  for (let i = 0; i < 3; i++) {
    if (isFree(s.arena, { x: p.f.x + hacia.x * 0.5, z: p.f.z + hacia.z * 0.5 })) break;
    hacia = girada(hacia, p.piloto.lado);
  }
  return flechas(hacia);
}

const hacia = (a: FloorVector, b: FloorVector): FloorVector => {
  const l = distancia(a, b);
  return l < 1e-6 ? { x: 1, z: 0 } : { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
};

/** Alguien le está por pegar. */
const loApuran = (s: Pelea, yo: number): boolean => {
  const { f } = s.peleadores[yo]!;
  return s.peleadores.some(
    (o, j) =>
      j !== yo &&
      o.f.state === 'attack' &&
      o.f.attackSlot !== null &&
      o.f.attackTick < 14 &&
      distancia(o.f, f) < 1.9 &&
      coseno(o.f, f, mirada(o.f)) > 0.7,
  );
};

/** Hacia dónde conviene tirar al que tiene agarrado: contra lo que esté más cerca. */
function contraAlgo(s: Pelea, p: Peleador): number {
  const { x, z } = p.f;
  let mejor = { x: 0, z: 0 };
  let menos = 3;
  for (const o of s.arena.obstacles) {
    const lejos = distancia(p.f, o);
    if (o.name !== undefined && lejos < menos) [mejor, menos] = [hacia(p.f, o), lejos];
  }
  for (const [lejos, d] of [
    [x - s.arena.xMin, { x: -1, z: 0 }],
    [s.arena.xMax - x, { x: 1, z: 0 }],
    [z - s.arena.zMin, { x: 0, z: -1 }],
    [s.arena.zMax - z, { x: 0, z: 1 }],
  ] as const)
    if (lejos < menos) [mejor, menos] = [d, lejos];
  return flechas(mejor);
}

function pensar(s: Pelea, yo: number): void {
  const { piloto, f, blanco } = s.peleadores[yo]!;
  const que = sortear(s);
  piloto.lado = sortear(s) < 0.5 ? -1 : 1;
  piloto.hasta = 25 + Math.floor(sortear(s) * 45);
  const otro = blanco === null ? undefined : s.peleadores[blanco];
  // Si ya hay dos encima del mismo, no se suma al montón.
  const encima = otro
    ? s.peleadores.filter(
        (o, j) => j !== yo && o !== otro && vive(o) && distancia(o.f, otro.f) < 1.6,
      ).length
    : 0;
  if (encima >= 2 && que < 0.6) piloto.plan = 'rodear';
  else if (que < 0.12) piloto.plan = 'rodear';
  else if (que < 0.3 && s.cosas.some((c) => c.state === 'ground' && distancia(c, f) < 4))
    piloto.plan = 'buscar';
  else piloto.plan = 'ir';
}

/** Los botones de la CPU para este tick. */
export function pilotear(s: Pelea, yo: number): number {
  const p = s.peleadores[yo]!;
  const { f, piloto } = p;
  /** Apretar de nuevo algo: si venía apretado, este tick lo suelta. */
  const tocar = (b: number) => (p.antes & b ? 0 : b);
  const quizas = (prob: number) => sortear(s) < prob;
  if (piloto.calma > 0) piloto.calma -= 1;
  if (--piloto.hasta <= 0) pensar(s, yo);

  if (f.state === 'knockdown') {
    if (f.stateTicks !== KNOCKDOWN_TICKS - 8) return 0;
    const que = sortear(s);
    return que < 0.25 ? tocar(PUNIO) : que < 0.55 ? (que < 0.4 ? IZQ : DER) : 0;
  }
  if (p.gente > 0) return quizas(0.12) ? tocar(PUNIO) : 0;
  if (p.preso !== null) return quizas(0.16) ? tocar(PUNIO) : 0;
  if (p.agarre) {
    if (p.agarre.espera > 0 || !quizas(0.12)) return contraAlgo(s, p);
    const que = sortear(s);
    if (que < 0.4) return tocar(PUNIO);
    if (que < 0.6) return tocar(PUNIO_FUERTE);
    return tocar(AGARRA) | contraAlgo(s, p);
  }
  if (f.state === 'attack') {
    // Si entró, sigue el combo repitiendo el botón, como cualquiera.
    if (!f.hitLanded || !quizas(0.3)) return 0;
    return tocar(f.attackSlot === 'kick_light' ? PATADA : PUNIO);
  }
  if (f.y > 0) return SALTA | (f.vy < 0 && quizas(0.12) ? tocar(PATADA_FUERTE) : 0);
  if (!libre(f)) return piloto.plan === 'cubrirse' ? CUBRE : 0;

  const otro = p.blanco === null ? undefined : s.peleadores[p.blanco];
  if (!otro || !vive(otro)) return 0;
  const huida = huirDe(s, yo);
  if (huida) return ir(s, p, huida) | CORRE;
  if (piloto.plan === 'cubrirse') return CUBRE;
  if (loApuran(s, yo) && quizas(0.12)) {
    piloto.plan = 'cubrirse';
    piloto.hasta = 14 + Math.floor(sortear(s) * 18);
    // Reacciona siempre a tiempo: casi nunca le sale devolverlo, para que no sea injusto.
    if (!quizas(0.12)) p.cubierto = 0;
    return CUBRE;
  }
  const lejos = distancia(f, otro.f);
  if (f.meter >= 1 && lejos < 2.5 && quizas(0.05)) return tocar(PUNIO_FUERTE | PATADA_FUERTE);
  if (f.heldProp !== null) {
    // De lejos a veces lo tira; de cerca, pega con eso.
    if (lejos > 1.8 && lejos < 5 && quizas(0.02)) return tocar(AGARRA);
    if (lejos > 1.5) return ir(s, p, hacia(f, otro.f));
    if (piloto.calma > 0 || !quizas(0.18)) return 0;
    piloto.calma = 20 + Math.floor(sortear(s) * 40);
    return tocar(quizas(0.6) ? PUNIO : PUNIO_FUERTE);
  }
  if (piloto.plan === 'buscar') {
    const c = s.cosas.find((q) => q.state === 'ground' && distancia(q, f) < 4.5);
    if (c && lejos > 1.3) return distancia(c, f) < 0.8 ? tocar(AGARRA) : ir(s, p, hacia(f, c));
    piloto.plan = 'ir';
  }
  if (lejos > 1.8 && puedePedir(s, f) && quizas(0.05)) return tocar(AGARRA);
  const d = hacia(f, otro.f);
  if (piloto.plan === 'rodear' && lejos < 3.5)
    return ir(s, p, girada(girada(d, piloto.lado), lejos < 2 ? piloto.lado : 0));
  if (quizas(0.002)) return tocar(CAMBIA);

  const tirado = otro.f.state === 'knockdown' || otro.f.state === 'getup' || otro.f.safeTicks > 0;
  if (tirado) return lejos < 1.8 ? ir(s, p, { x: -d.x, z: -d.z }) : 0;
  if (lejos > 1.25) {
    if (lejos > 1.9 && lejos < 2.6 && piloto.calma === 0 && quizas(0.02)) return SALTA | flechas(d);
    return ir(s, p, d) | (lejos > 3.6 ? CORRE : 0);
  }
  if (piloto.calma > 0 || !quizas(0.18)) return 0;
  piloto.calma = 16 + Math.floor(sortear(s) * 40);
  const que = sortear(s);
  // En rojo hay que rematarlo.
  if (enRojo(otro) && que < 0.6) return tocar(que < 0.3 ? PUNIO_FUERTE : PATADA_FUERTE);
  if (que < 0.38) return tocar(PUNIO);
  if (que < 0.54) return tocar(PATADA);
  if (que < 0.64) return tocar(PUNIO_FUERTE);
  if (que < 0.74) return tocar(PATADA_FUERTE);
  if (que < 0.8) return CUBRE | tocar(PATADA);
  if (que < 0.87) return CUBRE | tocar(PUNIO_FUERTE);
  return lejos < ALCANCE_DE_AGARRE ? tocar(AGARRA) : tocar(PUNIO);
}
