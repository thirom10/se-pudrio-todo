/** Una partida de tanques: se arma con una semilla y avanza de a un tick con los botones de cada uno. */
import { acotar, sortear, vueltaCorta } from '../../carreras/motor/azar';
import { coseno, seno } from '../../carreras/motor/cuentas';
import { CPU, deBits } from '../bits';
import {
  ARRANQUE,
  ARRANQUE_GIRO,
  ATRAS,
  CAJA,
  CELDA,
  DT,
  FRENO_GIRO,
  GIRO,
  RADIO,
  TICKS_CUENTA,
  TICKS_DE_RONDA,
  TICKS_DEFINIDA,
  TICKS_DELATADO,
  TICKS_FIN,
  TORRETA,
  VEL,
  maxCajas,
} from './constantes';
import { despegar } from './choques';
import { pilotear } from './cpu';
import { centroDe, laberintoDe, salidasPara } from './laberinto';
import { PODERES, avanzarMinas, avanzarTiros, disparar, levantarCajas } from './poderes';
import type { Dificultad, Fase, Partida, Tanque } from './tipos';

export interface Participante {
  id: string;
  humano: boolean;
}

export function crearPartida(
  quienes: readonly Participante[],
  { semilla, meta, dificultad }: { semilla: number; meta: number; dificultad: Dificultad },
): Partida {
  const s: Partida = {
    tick: 0,
    fase: 'cuenta',
    faseTicks: 0,
    ronda: 0,
    meta,
    dificultad,
    semilla,
    lab: laberintoDe(semilla, quienes.length),
    tanques: quienes.map(({ id, humano }, n) => ({
      id,
      n,
      humano,
      x: 0,
      z: 0,
      rumbo: 0,
      torreta: 0,
      vel: 0,
      giro: 0,
      previo: { x: 0, z: 0, rumbo: 0, torreta: 0 },
      vive: true,
      apretaba: false,
      espera: 0,
      poder: null,
      usos: 0,
      queda: 0,
      granada: null,
      delatado: 0,
      ganadas: 0,
      bajas: 0,
      propias: 0,
      cayo: 0,
      verdugo: n,
      piloto: pilotoNuevo(),
    })),
    tiros: [],
    minas: [],
    cajas: [],
    proxima: 0,
    serie: 0,
    azar: semilla,
    ganoRonda: null,
    ganador: null,
    sucesos: [],
  };
  otraRonda(s);
  return s;
}

const pilotoNuevo = (): Tanque['piloto'] => ({
  mira: null,
  visto: 0,
  escapa: 0,
  escapaX: 0,
  escapaZ: 0,
  trabado: 0,
  reversa: 0,
  pulso: 0,
});

/** De qué semilla sale cada ronda. Aparte del azar de la pelea: así no cambia por un tiro de más o de menos. */
const semillaDe = (s: Partida): number => (s.semilla + Math.imul(s.ronda, 7919)) >>> 0;

function otraRonda(s: Partida): void {
  s.ronda++;
  const semilla = semillaDe(s);
  s.lab = laberintoDe(semilla, s.tanques.length);
  s.tiros = [];
  s.minas = [];
  s.cajas = [];
  s.proxima = 90 + Math.floor(sortear(s) * 90);
  const lugares = salidasPara(s.lab, s.tanques.length, { azar: semilla ^ 0x5bd1e995 });
  s.tanques.forEach((t, i) => {
    const { x, z, rumbo } = lugares[i]!;
    Object.assign(t, {
      ...{ x, z, rumbo, torreta: rumbo, vel: 0, giro: 0 },
      previo: { x, z, rumbo, torreta: rumbo },
      ...{ vive: true, apretaba: true, espera: 0, delatado: 0 },
      ...{ poder: null, usos: 0, queda: 0, granada: null },
      piloto: pilotoNuevo(),
    });
  });
  pasarA(s, 'cuenta');
}

function pasarA(s: Partida, fase: Fase): void {
  s.fase = fase;
  s.faseTicks = 0;
}

export const cuantosViven = (s: Partida): number => s.tanques.filter((t) => t.vive).length;
/** Ya se vio quién ganó: se puede pasar a la tabla. */
export const terminada = (s: Partida): boolean => s.fase === 'fin' && s.faseTicks >= TICKS_FIN;

/** Un tick. `bits[n]` es lo que aprieta el tanque `n` (`bits.ts`); los que faltan los maneja la CPU. */
export function avanzarPartida(s: Partida, bits: readonly number[]): void {
  s.tick++;
  s.faseTicks++;
  s.sucesos = [];
  for (const t of s.tanques) t.previo = { x: t.x, z: t.z, rumbo: t.rumbo, torreta: t.torreta };
  if (s.fase === 'cuenta') {
    if (s.faseTicks < TICKS_CUENTA) return;
    pasarA(s, 'ronda');
    s.sucesos.push({ tipo: 'arranca', ronda: s.ronda });
    return;
  }
  if (s.fase === 'fin') return;

  for (const t of s.tanques) {
    if (!t.vive) continue;
    const quiere = bits[t.n] ?? CPU;
    manejar(s, t, quiere === CPU ? pilotear(s, t.n) : quiere);
  }
  empujarse(s);
  aparecerCajas(s);
  levantarCajas(s);
  avanzarTiros(s);
  avanzarMinas(s);
  arbitrar(s);
}

/** Acerca `v` a `a` sin pasarse, de a `paso`. */
const llevar = (v: number, a: number, paso: number) => v + acotar(a - v, -paso, paso);

function manejar(s: Partida, t: Tanque, bits: number): void {
  const { avanza, gira, dispara, mira } = deBits(bits);
  const giro = gira * GIRO;
  const frena = Math.abs(giro) < Math.abs(t.giro) || giro * t.giro < 0;
  t.giro = llevar(t.giro, giro, (frena ? FRENO_GIRO : ARRANQUE_GIRO) * DT);
  t.rumbo = vueltaCorta(t.rumbo + t.giro * DT);
  const quiere = mira ?? t.rumbo;
  const falta = vueltaCorta(quiere - t.torreta);
  const paso = TORRETA * DT;
  t.torreta = Math.abs(falta) <= paso ? quiere : vueltaCorta(t.torreta + Math.sign(falta) * paso);
  t.vel = llevar(t.vel, avanza * VEL * (avanza < 0 ? ATRAS : 1), ARRANQUE * DT);
  t.x += seno(t.rumbo) * t.vel * DT;
  t.z += coseno(t.rumbo) * t.vel * DT;
  despegar(s.lab, t, RADIO);

  if (t.espera > 0) t.espera--;
  if (t.delatado > 0) t.delatado--;
  if (t.poder && --t.queda <= 0) t.poder = null;
  const antes = s.sucesos.length;
  disparar(s, t, dispara, dispara && !t.apretaba);
  t.apretaba = dispara;
  // Las minas no hacen ruido.
  if (s.sucesos.slice(antes).some((x) => x.tipo === 'tiro' || x.tipo === 'laser'))
    t.delatado = TICKS_DELATADO;
}

/** Dos tanques no entran en el mismo lugar: se corren la mitad cada uno. */
function empujarse(s: Partida): void {
  const vivos = s.tanques.filter((t) => t.vive);
  vivos.forEach((a, i) => {
    for (const b of vivos.slice(i + 1)) {
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d >= RADIO * 2 || d < 1e-6) continue;
      const cada = (RADIO * 2 - d) / 2 / d;
      a.x -= dx * cada;
      a.z -= dz * cada;
      b.x += dx * cada;
      b.z += dz * cada;
      despegar(s.lab, a, RADIO);
      despegar(s.lab, b, RADIO);
    }
  });
}

const cerca = (a: { x: number; z: number }, b: { x: number; z: number }, cuanto: number) =>
  (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < cuanto * cuanto;

function aparecerCajas(s: Partida): void {
  if (s.fase !== 'ronda' || --s.proxima > 0) return;
  s.proxima = CAJA.desde + Math.floor(sortear(s) * (CAJA.hasta - CAJA.desde));
  if (s.cajas.length >= maxCajas(s.tanques.length)) return;
  const tipos = Object.keys(PODERES) as (keyof typeof PODERES)[];
  for (let intento = 0; intento < 30; intento++) {
    const p = centroDe(s.lab, Math.floor(sortear(s) * s.lab.cols * s.lab.filas));
    if (s.tanques.some((t) => t.vive && cerca(t, p, CELDA * 1.5))) continue;
    if (s.cajas.some((c) => cerca(c, p, CELDA))) continue;
    s.cajas.push({ id: ++s.serie, tipo: tipos[Math.floor(sortear(s) * tipos.length)]!, ...p });
    s.sucesos.push({ tipo: 'aparece', ...p });
    return;
  }
}

function arbitrar(s: Partida): void {
  const vivos = s.tanques.filter((t) => t.vive);
  if (s.fase === 'ronda') {
    if (vivos.length > 1 && s.faseTicks < TICKS_DE_RONDA) return;
    pasarA(s, 'definida');
    return;
  }
  // No quedó nadie: no hay nada que esperar mucho.
  if (s.faseTicks < (vivos.length ? TICKS_DEFINIDA : TICKS_DEFINIDA / 2)) return;
  const gano = vivos.length === 1 ? vivos[0]! : null;
  s.ganoRonda = gano?.n ?? null;
  s.sucesos.push({ tipo: 'ronda', de: s.ganoRonda });
  if (gano && ++gano.ganadas >= s.meta) {
    s.ganador = gano.n;
    s.sucesos.push({ tipo: 'fin', de: gano.n });
    s.tiros = [];
    s.minas = [];
    pasarA(s, 'fin');
    return;
  }
  otraRonda(s);
}
