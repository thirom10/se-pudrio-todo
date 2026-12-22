/**
 * Música por código: un riff original en mi menor frigio con bombo, redoblante, platillo, bajo
 * sucio y un arpegio. El menú suena tranquilo; la pelea va completa y se acelera al final del
 * round o cuando a alguien le queda poca vida.
 */
import { abrirMesa, soplido, tono } from './mezcla';
import type { Mesa } from './mezcla';

export type Tema = 'menu' | 'pelea' | 'tension';

const PASOS = 16;
/** Semitonos sobre mi (41,2 Hz) por semicorchea; `null` es silencio. Un compás por fila. */
const BAJO: readonly (readonly (number | null)[])[] = [
  [0, null, 0, 0, null, 0, null, 0, 1, null, 0, null, 0, 0, null, 3],
  [0, null, 0, 0, null, 0, null, 0, 5, null, 3, null, 1, null, 0, null],
  [0, null, 0, 0, null, 0, null, 0, 1, null, 0, null, 0, 0, null, 3],
  [8, null, 8, 8, null, 7, null, 7, 5, null, 3, null, 1, 1, 1, 1],
];
const ARPEGIO = [0, 7, 12, 15, 12, 7, 13, 12] as const;
const BOMBO = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0] as const;
const CAJA = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1] as const;

const RITMO: Readonly<Record<Tema, number>> = { menu: 92, pelea: 132, tension: 152 };
const hz = (semitono: number, octava = 0) => 41.2 * 2 ** (semitono / 12 + octava);

/** Tema que corresponde a la pelea: tensión con 15 s o menos, o con alguien por el piso. */
export function temaDePelea(segundos: number, vida1: number, vida2: number): Tema {
  return segundos <= 15 || Math.min(vida1, vida2) <= 25 ? 'tension' : 'pelea';
}

export interface Golpe {
  bajo: number | null;
  arpegio: number | null;
  bombo: boolean;
  caja: boolean;
  platillo: number;
}

/** Qué suena en la semicorchea `n` del tema. Puro. */
export function golpeEn(tema: Tema, n: number): Golpe {
  const paso = n % PASOS;
  const compas = Math.floor(n / PASOS) % BAJO.length;
  const menu = tema === 'menu';
  return {
    bajo: menu ? (paso % 8 === 0 ? BAJO[compas]![paso]! : null) : BAJO[compas]![paso]!,
    arpegio:
      menu || tema === 'tension'
        ? paso % 2 === 0
          ? ARPEGIO[(paso / 2 + compas) % ARPEGIO.length]!
          : null
        : null,
    bombo: menu ? paso === 0 : BOMBO[paso] === 1,
    caja: !menu && CAJA[paso] === 1,
    platillo: menu ? (paso % 4 === 2 ? 0.3 : 0) : paso % 2 === 0 ? (paso % 4 === 2 ? 1 : 0.55) : 0,
  };
}

/** Bajo con distorsión suave; se crea una vez por mesa. */
let sucio: { mesa: Mesa; entrada: AudioNode } | null = null;
function distorsion(m: Mesa): AudioNode {
  if (sucio?.mesa === m) return sucio.entrada;
  const forma = m.ac.createWaveShaper();
  const curva = new Float32Array(256);
  for (let i = 0; i < 256; i++) curva[i] = Math.tanh(((i - 128) / 128) * 3.2);
  forma.curve = curva;
  const filtro = m.ac.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 950;
  filtro.Q.value = 2;
  forma.connect(filtro).connect(m.musica);
  sucio = { mesa: m, entrada: forma };
  return forma;
}

function tocar(m: Mesa, tema: Tema, n: number, t: number): void {
  const g = golpeEn(tema, n);
  const sal = m.musica;
  if (g.bombo) {
    tono(m, sal, { de: 150, a: 42, dura: 0.2, vol: 0.62 }, t);
    soplido(m, sal, { filtro: 'lowpass', de: 1800, dura: 0.02, vol: 0.1 }, t);
  }
  if (g.caja) {
    soplido(m, sal, { filtro: 'bandpass', de: 1900, q: 0.7, dura: 0.16, vol: 0.2 }, t);
    tono(m, sal, { tipo: 'triangle', de: 210, a: 130, dura: 0.1, vol: 0.24 }, t);
  }
  if (g.platillo)
    soplido(m, sal, { filtro: 'highpass', de: 8200, dura: 0.045, vol: 0.05 * g.platillo }, t);
  if (g.bajo !== null) {
    const menu = tema === 'menu';
    const destino = menu ? sal : distorsion(m);
    const dura = menu ? 1.1 : 0.15;
    tono(m, destino, { tipo: 'sawtooth', de: hz(g.bajo, 1), dura, vol: menu ? 0.2 : 0.3 }, t);
    tono(m, destino, { tipo: 'square', de: hz(g.bajo, 0), dura, vol: menu ? 0.16 : 0.22 }, t);
  }
  if (g.arpegio !== null)
    tono(m, sal, { tipo: 'triangle', de: hz(g.arpegio, 3), dura: 0.26, vol: 0.13 }, t);
}

let reloj: ReturnType<typeof setInterval> | null = null;
let tema: Tema = 'menu';
let paso = 0;
let proximo = 0;

/** Adelanto con el que se agenda la música, para que no la afecten los tirones del juego. */
const ADELANTO = 0.18;

function agendar(): void {
  const m = abrirMesa();
  if (!m || m.ac.state !== 'running') return;
  const ahora = m.ac.currentTime;
  if (proximo < ahora) proximo = ahora + 0.05;
  while (proximo < ahora + ADELANTO) {
    tocar(m, tema, paso, proximo);
    paso += 1;
    proximo += 60 / RITMO[tema] / 4;
  }
}

/** Pone el tema (arranca si estaba callada). Entre pelea y tensión no corta el compás. */
export function ponerMusica(nuevo: Tema): void {
  if ((nuevo === 'menu') !== (tema === 'menu')) paso = 0;
  tema = nuevo;
  reloj ??= setInterval(agendar, 60);
}

export function callarMusica(): void {
  if (reloj !== null) clearInterval(reloj);
  reloj = null;
}
