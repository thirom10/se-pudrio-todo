/** El motor de los tanques y un sonido para cada cosa que pasa. */
import { anunciar, sonarEfecto } from '../audio/blips';
import { abrirMesa } from '../audio/mezcla';
import { GIRO, TICKS, VEL } from './motor/constantes';
import { loQueViene } from './motor/radar';
import type { Partida, Suceso, Tanque } from './motor/tipos';

/** Hasta dónde se escucha lo que hacen los demás (m). */
const OIDO = 34;
const REBOTE = 18;

const lejosDe = (t: Tanque, p: { x: number; z: number }) => Math.hypot(p.x - t.x, p.z - t.z);

const DE_TIRO = {
  bala: 'tanque_tiro',
  rafaga: 'tanque_rafaga',
  misil: 'tanque_misil',
  granada: 'tanque_granada',
  esquirla: 'tanque_rafaga',
} as const;

/**
 * `oidos` son los que maneja cada uno de los de esta compu o, si ya no tiene tanque, el que está mirando. Suena lo que
 * escucha cualquiera de ellos.
 */
export function sonarSucesos(sucesos: readonly Suceso[], oidos: readonly Tanque[]): void {
  // Varios iguales en el mismo cuadro suenan una vez.
  const suenan = new Set<string>();
  for (const yo of oidos) escuchar(sucesos, yo, suenan);
  if (sucesos.some((x) => x.tipo === 'fin')) anunciar('¡Se pudrió todo!');
  for (const id of suenan) sonarEfecto(id);
}

function escuchar(sucesos: readonly Suceso[], yo: Tanque, suenan: Set<string>): void {
  for (const x of sucesos) {
    switch (x.tipo) {
      case 'arranca':
        suenan.add('gong');
        break;
      case 'tiro':
        if (x.de === yo.n) suenan.add(DE_TIRO[x.que]);
        else if (lejosDe(yo, x) < OIDO)
          suenan.add(x.que === 'bala' ? 'tanque_tiro_lejos' : DE_TIRO[x.que]);
        break;
      case 'laser':
        suenan.add('tanque_laser');
        break;
      case 'rebote':
        if (lejosDe(yo, x) < REBOTE) suenan.add('tanque_rebote');
        break;
      case 'mina':
        if (x.de === yo.n) suenan.add('tanque_mina');
        break;
      case 'estalla':
        if (lejosDe(yo, x) < OIDO) suenan.add('tanque_estalla');
        break;
      case 'caja':
        if (x.de === yo.n) suenan.add('tanque_caja');
        break;
      case 'baja':
        // Se escucha en todo el laberinto: es noticia.
        suenan.add('tanque_estalla');
        if (x.a === yo.n) suenan.add('grito');
        break;
      case 'ronda':
        if (x.de === yo.n) suenan.add('tanque_ronda');
        break;
      case 'fin':
        suenan.add('coro');
    }
  }
}

/** Avisa una vez por cada tiro que viene: se escucha antes de verlo. */
export function crearAlarma(): (s: Partida, yo: Tanque) => void {
  let avisados = new Set<number>();
  let ultima = -TICKS;
  return (s, yo) => {
    const vienen = loQueViene(s, yo);
    const nuevos = vienen.filter((p) => !avisados.has(p.tiro.id));
    if (nuevos.length && s.tick - ultima > TICKS * 0.25) {
      ultima = s.tick;
      sonarEfecto('tanque_alarma');
    }
    avisados = new Set(vienen.map((p) => p.tiro.id));
  };
}

export interface Motor {
  /** `volumen`, de 0 a 1. */
  sonar: (t: Tanque | undefined, volumen: number) => void;
  soltar: () => void;
}

/** Un motor gasolero: grave, a los golpes, y más arriba cuando anda o gira. */
export function crearMotor(): Motor {
  const mesa = (() => {
    try {
      return abrirMesa();
    } catch {
      return null;
    }
  })();
  if (!mesa) return { sonar: () => {}, soltar: () => {} };
  const { ac, efectos } = mesa;
  const salida = ac.createGain();
  salida.gain.value = 0;
  const filtro = ac.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 260;
  const grave = ac.createOscillator();
  grave.type = 'sawtooth';
  const golpes = ac.createOscillator();
  golpes.type = 'square';
  const mitad = ac.createGain();
  mitad.gain.value = 0.5;
  grave.connect(filtro);
  golpes.connect(mitad).connect(filtro);
  filtro.connect(salida).connect(efectos);
  for (const n of [grave, golpes]) n.start();
  const a = (p: AudioParam, v: number, t = 0.06) => p.setTargetAtTime(v, ac.currentTime, t);
  return {
    sonar: (t, volumen) => {
      const anda = t?.vive ? Math.min(1, Math.abs(t.vel) / VEL + Math.abs(t.giro) / GIRO / 2) : 0;
      a(grave.frequency, 38 + anda * 26);
      a(golpes.frequency, 19 + anda * 15);
      a(filtro.frequency, 200 + anda * 320);
      a(salida.gain, t?.vive ? (0.05 + anda * 0.05) * volumen : 0);
    },
    soltar: () => {
      a(salida.gain, 0, 0.03);
      for (const n of [grave, golpes]) n.stop(ac.currentTime + 0.2);
      setTimeout(() => salida.disconnect(), 300);
    },
  };
}
