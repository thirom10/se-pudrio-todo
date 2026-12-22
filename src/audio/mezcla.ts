/**
 * Mezcla de audio: un solo contexto con dos volúmenes (música y efectos), compresor a la salida
 * y las piezas con las que se arman los sonidos: tonos y ruido filtrado. Sin archivos.
 */
export interface Volumenes {
  /** 0 a 1. */
  musica: number;
  efectos: number;
}

const CLAVE = 'se-pudrio-todo:volumen';
export const VOLUMEN_INICIAL: Volumenes = { musica: 0.6, efectos: 0.8 };

const acotar = (v: unknown, defecto: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : defecto;

/** Lee un volumen guardado; cualquier cosa rara vuelve al valor inicial. */
export function leerVolumenes(texto: string | null): Volumenes {
  try {
    const v = JSON.parse(texto ?? '{}') as Partial<Volumenes> | null;
    return {
      musica: acotar(v?.musica, VOLUMEN_INICIAL.musica),
      efectos: acotar(v?.efectos, VOLUMEN_INICIAL.efectos),
    };
  } catch {
    return VOLUMEN_INICIAL;
  }
}

function guardado(): Volumenes {
  try {
    return leerVolumenes(localStorage.getItem(CLAVE));
  } catch {
    return VOLUMEN_INICIAL;
  }
}

let actual: Volumenes | null = null;
export function volumenes(): Volumenes {
  return (actual ??= guardado());
}

export interface Mesa {
  ac: AudioContext;
  musica: GainNode;
  /** Baja la música en la pausa sin tocar el volumen elegido. */
  fondo: GainNode;
  efectos: GainNode;
  ruido: AudioBuffer;
}

let mesa: Mesa | null = null;

/**
 * La mesa de mezcla. Se crea con el primer sonido y arranca suspendida hasta que el jugador toca
 * algo, como piden los navegadores. `null` si no hay WebAudio.
 */
export function abrirMesa(): Mesa | null {
  if (!mesa) {
    if (typeof AudioContext === 'undefined') return null;
    const ac = new AudioContext();
    const salida = ac.createDynamicsCompressor();
    salida.threshold.value = -14;
    salida.ratio.value = 5;
    salida.attack.value = 0.002;
    salida.release.value = 0.16;
    // Margen final: varios golpes juntos no llegan a saturar.
    const margen = ac.createGain();
    margen.gain.value = 0.62;
    salida.connect(margen).connect(ac.destination);
    const v = volumenes();
    const canal = (volumen: number, destino: AudioNode) => {
      const g = ac.createGain();
      g.gain.value = volumen * volumen;
      g.connect(destino);
      return g;
    };
    const fondo = canal(1, salida);
    const ruido = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const datos = ruido.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
    mesa = {
      ac,
      musica: canal(v.musica, fondo),
      fondo,
      efectos: canal(v.efectos, salida),
      ruido,
    };
  }
  if (mesa.ac.state === 'suspended') void mesa.ac.resume().catch(() => undefined);
  return mesa;
}

export function fijarVolumen(canal: keyof Volumenes, valor: number): void {
  const v = acotar(valor, 0);
  actual = { ...volumenes(), [canal]: v };
  if (mesa) mesa[canal].gain.setTargetAtTime(v * v, mesa.ac.currentTime, 0.02);
  try {
    localStorage.setItem(CLAVE, JSON.stringify(actual));
  } catch {
    // Sin almacenamiento: el volumen dura lo que dura la pestaña.
  }
}

export interface Tono {
  tipo?: OscillatorType;
  de: number;
  a?: number;
  dura: number;
  vol: number;
  /** Segundos de espera desde ahora (o desde `cuando`). */
  en?: number;
}

function envolvente(g: GainNode, t: number, dura: number, vol: number): void {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
  // Se sostiene un instante y cae: así el golpe tiene cuerpo y no queda en un clic.
  g.gain.setValueAtTime(vol, t + 0.003 + dura * 0.2);
  g.gain.exponentialRampToValueAtTime(vol * 0.01, t + dura);
  g.gain.linearRampToValueAtTime(0, t + dura + 0.015);
}

export function tono(m: Mesa, destino: AudioNode, o: Tono, cuando = m.ac.currentTime): void {
  const t = cuando + (o.en ?? 0);
  const osc = m.ac.createOscillator();
  const g = m.ac.createGain();
  osc.type = o.tipo ?? 'sine';
  osc.frequency.setValueAtTime(o.de, t);
  if (o.a) osc.frequency.exponentialRampToValueAtTime(o.a, t + o.dura);
  envolvente(g, t, o.dura, o.vol);
  osc.connect(g).connect(destino);
  osc.start(t);
  osc.stop(t + o.dura + 0.02);
}

export interface Soplido {
  /** Filtro que le da cuerpo al ruido. */
  filtro: BiquadFilterType;
  de: number;
  a?: number;
  q?: number;
  dura: number;
  vol: number;
  en?: number;
}

export function soplido(m: Mesa, destino: AudioNode, o: Soplido, cuando = m.ac.currentTime): void {
  const t = cuando + (o.en ?? 0);
  const src = m.ac.createBufferSource();
  const f = m.ac.createBiquadFilter();
  const g = m.ac.createGain();
  src.buffer = m.ruido;
  f.type = o.filtro;
  f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.de, t);
  if (o.a) f.frequency.exponentialRampToValueAtTime(o.a, t + o.dura);
  // El filtro se come buena parte del ruido: se compensa acá.
  envolvente(g, t, o.dura, o.vol * 2.2);
  src.connect(f).connect(g).connect(destino);
  src.start(t, Math.random() * 0.4);
  src.stop(t + o.dura + 0.02);
}
