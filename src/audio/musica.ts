/**
 * Toca lo que está sintonizado: una estación escrita por código (`estaciones.ts`) o un archivo del
 * jugador (`propias.ts`). Las estaciones se aceleran un poco cuando la pelea se pone tensa.
 */
import { ESTACIONES, notasEn } from './estaciones';
import type { Capa, Estacion, Instrumento } from './estaciones';
import { abrirMesa, soplido, tono } from './mezcla';
import type { Mesa } from './mezcla';
import { buscarPropia } from './propias';

/** Cómo suena según lo que pasa en el juego. */
export type Clima = 'normal' | 'tension' | 'bajo';

/** Cuánto se acelera con la tensión. */
export const APURO = 1.14;

/** Tensión con 15 s o menos, o con alguien con un cuarto de vida. */
export function climaDePelea(segundos: number, vida1: number, vida2: number): Clima {
  return segundos <= 15 || Math.min(vida1, vida2) <= 25 ? 'tension' : 'normal';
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

type Toque = (m: Mesa, hz: number, vol: number, t: number, paso: number) => void;

/** Cada instrumento: `paso` es lo que dura una semicorchea, en segundos. */
const INSTRUMENTOS: Readonly<Record<Instrumento, Toque>> = {
  bombo: (m, _, v, t) => {
    tono(m, m.musica, { de: 150, a: 42, dura: 0.2, vol: 0.5 * v }, t);
    soplido(m, m.musica, { filtro: 'lowpass', de: 1800, dura: 0.02, vol: 0.08 * v }, t);
  },
  caja: (m, _, v, t) => {
    soplido(m, m.musica, { filtro: 'bandpass', de: 1900, q: 0.7, dura: 0.16, vol: 0.15 * v }, t);
    tono(m, m.musica, { tipo: 'triangle', de: 210, a: 130, dura: 0.1, vol: 0.2 * v }, t);
  },
  palmas: (m, _, v, t) =>
    [0, 0.012, 0.026].forEach((en) =>
      soplido(
        m,
        m.musica,
        { filtro: 'bandpass', de: 1500, q: 1.4, dura: 0.13, vol: 0.09 * v, en },
        t,
      ),
    ),
  platillo: (m, _, v, t) =>
    soplido(m, m.musica, { filtro: 'highpass', de: 8200, dura: 0.045, vol: 0.035 * v }, t),
  guira: (m, _, v, t) =>
    soplido(m, m.musica, { filtro: 'bandpass', de: 5600, q: 2.2, dura: 0.055, vol: 0.05 * v }, t),
  conga: (m, _, v, t) =>
    tono(m, m.musica, { tipo: 'triangle', de: 330, a: 250, dura: 0.13, vol: 0.2 * v }, t),
  bajoSucio: (m, hz, v, t, paso) => {
    const s = distorsion(m);
    tono(m, s, { tipo: 'sawtooth', de: hz * 2, dura: paso * 1.3, vol: 0.3 * v }, t);
    tono(m, s, { tipo: 'square', de: hz, dura: paso * 1.3, vol: 0.22 * v }, t);
  },
  bajo: (m, hz, v, t, paso) => {
    tono(m, m.musica, { de: hz, dura: paso * 3.4, vol: 0.34 * v }, t);
    tono(m, m.musica, { tipo: 'triangle', de: hz * 2, dura: paso * 2.6, vol: 0.13 * v }, t);
  },
  piano: (m, hz, v, t, paso) => {
    tono(m, m.musica, { tipo: 'triangle', de: hz, dura: paso * 6, vol: 0.075 * v }, t);
    tono(m, m.musica, { de: hz * 2, dura: paso * 3, vol: 0.022 * v }, t);
  },
  cuadrada: (m, hz, v, t, paso) =>
    tono(m, m.musica, { tipo: 'square', de: hz, dura: paso * 1.2, vol: 0.055 * v }, t),
  colchon: (m, hz, v, t, paso) => {
    tono(m, m.musica, { tipo: 'sawtooth', de: hz * 0.997, dura: paso * 15, vol: 0.02 * v }, t);
    tono(m, m.musica, { tipo: 'triangle', de: hz * 1.003, dura: paso * 15, vol: 0.05 * v }, t);
  },
  organito: (m, hz, v, t, paso) => {
    tono(m, m.musica, { tipo: 'square', de: hz, dura: paso * 0.9, vol: 0.028 * v }, t);
    tono(m, m.musica, { de: hz * 2, dura: paso * 0.9, vol: 0.04 * v }, t);
  },
  campana: (m, hz, v, t, paso) => {
    tono(m, m.musica, { tipo: 'triangle', de: hz, dura: paso * 3.2, vol: 0.085 * v }, t);
    tono(m, m.musica, { de: hz * 3, dura: paso * 1.2, vol: 0.014 * v }, t);
  },
};

function tocarCapa(m: Mesa, e: Estacion, c: Capa, n: number, t: number, paso: number): void {
  for (const nota of notasEn(c, n)) {
    const hz = e.tonica * 2 ** (nota.semitono / 12 + (c.octava ?? 0));
    INSTRUMENTOS[c.toca](m, hz, nota.fuerza * (c.vol ?? 1) * e.nivel, t, paso);
  }
}

/** Toca el paso `n` de una estación en el tiempo `t` del contexto; `paso` es su duración. */
export function tocarPaso(m: Mesa, e: Estacion, n: number, t: number, paso: number): void {
  const atraso = n % 2 ? (e.swing ?? 0) * paso : 0;
  for (const c of e.capas) tocarCapa(m, e, c, n, t + atraso, paso);
}

let reloj: ReturnType<typeof setInterval> | null = null;
let estacion: Estacion | null = null;
let clima: Clima = 'normal';
let n = 0;
let proximo = 0;
/** Adelanto con el que se agenda, para que no la afecten los tirones del juego. */
const ADELANTO = 0.18;

function agendar(): void {
  const m = abrirMesa();
  if (!m || !estacion || m.ac.state !== 'running') return;
  const ahora = m.ac.currentTime;
  if (proximo < ahora) proximo = ahora + 0.05;
  while (proximo < ahora + ADELANTO) {
    const paso = 60 / (estacion.bpm * (clima === 'tension' ? APURO : 1)) / 4;
    tocarPaso(m, estacion, n, proximo, paso);
    n += 1;
    proximo += paso;
  }
}

/** Reproductor de los archivos propios, conectado al mismo volumen que las estaciones. */
let parlante: { audio: HTMLAudioElement; id: string | null; url: string | null } | null = null;

function ponerArchivo(id: string): boolean {
  const cancion = buscarPropia(id);
  const m = abrirMesa();
  if (!cancion || !m) return false;
  if (!parlante) {
    const audio = new Audio();
    audio.loop = true;
    m.ac.createMediaElementSource(audio).connect(m.musica);
    parlante = { audio, id: null, url: null };
  }
  if (parlante.id !== id) {
    if (parlante.url) URL.revokeObjectURL(parlante.url);
    parlante.id = id;
    parlante.url = URL.createObjectURL(cancion.archivo);
    parlante.audio.src = parlante.url;
  }
  void parlante.audio.play().catch(() => undefined);
  return true;
}

let sonando: string | null = null;
/** Lo último que sonó: después de un X-ray el tema sigue donde estaba. */
let anterior: string | null = null;

/** Sintoniza `id` (estación o archivo propio). Si ya está sonando, solo cambia el clima. */
export function ponerMusica(id: string, nuevo: Clima): void {
  clima = nuevo;
  const m = abrirMesa();
  m?.fondo.gain.setTargetAtTime(nuevo === 'bajo' ? 0.35 : 1, m.ac.currentTime, 0.08);
  if (sonando === id) return;
  callarMusica();
  estacion = ESTACIONES.find((e) => e.id === id) ?? null;
  if (estacion) {
    if (anterior !== id) n = 0;
    proximo = 0;
    reloj = setInterval(agendar, 60);
  } else if (!ponerArchivo(id)) return;
  sonando = id;
  anterior = id;
}

export function callarMusica(): void {
  if (reloj !== null) clearInterval(reloj);
  reloj = null;
  estacion = null;
  sonando = null;
  parlante?.audio.pause();
}
