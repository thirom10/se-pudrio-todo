/** El motor del kart, las gomas, y un sonido para cada cosa que pasa. */
import { anunciar, sonarEfecto } from '../audio/blips';
import { abrirMesa } from '../audio/mezcla';
import { TICKS, VEL_MAX } from './motor/constantes';
import type { Carrera, Kart, Suceso } from './motor/tipos';

/** Hasta dónde se escucha lo de los demás, en metros. */
const OIDO = 45;

function cerca(c: Carrera, yo: Kart | undefined, n: number): boolean {
  const otro = c.karts[n];
  return !!yo && !!otro && Math.hypot(otro.x - yo.x, otro.z - yo.z) < OIDO;
}

/** `mios` son los de esta compu: suena lo que escucha cualquiera de ellos. */
export function sonarSucesos(sucesos: readonly Suceso[], c: Carrera, mios: readonly Kart[]): void {
  // Varios iguales en el mismo cuadro suenan una vez.
  const suenan = new Set<string>();
  for (const yo of mios.length ? mios : [undefined]) escuchar(sucesos, c, yo, suenan);
  for (const id of suenan) sonarEfecto(id);
}

function escuchar(
  sucesos: readonly Suceso[],
  c: Carrera,
  yo: Kart | undefined,
  suenan: Set<string>,
): void {
  for (const s of sucesos) {
    if (s.tipo === 'semaforo') suenan.add('semaforo');
    if (s.tipo === 'verde') suenan.add('verde');
    if (s.tipo === 'frenado' && yo && Math.hypot(s.x - yo.x, s.z - yo.z) < OIDO)
      suenan.add('kart_golpe');
    if (s.tipo === 'eliminado') suenan.add('kart_fuera');
    if (!('kart' in s)) continue;
    const mio = s.kart === yo?.n;
    if (mio)
      switch (s.tipo) {
        case 'salto':
          suenan.add('kart_salto');
          break;
        case 'aterriza':
          if (s.aire > 24) suenan.add('kart_cae');
          break;
        case 'turbo':
          suenan.add(
            s.de === 'rebufo' ? 'kart_rebufo' : `kart_turbo${yo && yo.nivel > 1 ? yo.nivel : ''}`,
          );
          break;
        case 'truco':
          suenan.add('kart_truco');
          break;
        case 'ahogado':
          suenan.add('kart_ahogado');
          break;
        case 'pared':
          suenan.add('kart_choque');
          break;
        case 'empanada':
          suenan.add('kart_empanada');
          break;
        case 'poder':
          suenan.add('kart_poder');
          break;
        case 'vuelta':
          if (s.vuelta < c.vueltas) suenan.add('kart_vuelta');
          if (s.vuelta === c.vueltas - 1) anunciar('¡Última vuelta!');
          break;
        case 'llegada':
          suenan.add(s.puesto <= 3 ? 'kart_gana' : 'kart_vuelta');
          break;
      }
    if (s.tipo === 'usa' && s.poder === 'lag') suenan.add('kart_lag');
    if (!mio && !(s.tipo === 'choque' && s.otro === yo?.n) && !cerca(c, yo, s.kart)) continue;
    if (s.tipo === 'golpe') suenan.add('kart_golpe');
    if (s.tipo === 'escudo') suenan.add('kart_escudo');
    if (s.tipo === 'caja') suenan.add('kart_caja');
    if (s.tipo === 'choque' && (mio || s.otro === yo?.n)) suenan.add('kart_choque');
    if (s.tipo === 'usa' && ['bug', 'barril', 'charco'].includes(s.poder)) suenan.add('kart_tira');
  }
  // El bug que te persigue avisa cada tanto, más seguido cuanto más cerca.
  const bug = yo && c.tiros.find((t) => t.tipo === 'bug' && t.blanco === yo.n);
  if (bug && c.tick % Math.round(TICKS * 0.4) === 0) suenan.add('kart_alarma');
}

export interface Motor {
  sonar: (k: Kart | undefined, volumen: number) => void;
  callar: () => void;
  soltar: () => void;
}

/** Un zumbido que sube con la velocidad y, aparte, el chillido de las gomas al derrapar. */
export function crearMotor(): Motor {
  const mesa = (() => {
    try {
      return abrirMesa();
    } catch {
      return null;
    }
  })();
  if (!mesa) return { sonar: () => {}, callar: () => {}, soltar: () => {} };
  const { ac, efectos, ruido } = mesa;
  const salida = ac.createGain();
  salida.gain.value = 0;
  const filtro = ac.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 500;
  const grave = ac.createOscillator();
  grave.type = 'sawtooth';
  const pulso = ac.createOscillator();
  pulso.type = 'square';
  const mitad = ac.createGain();
  mitad.gain.value = 0.45;
  grave.connect(filtro);
  pulso.connect(mitad).connect(filtro);
  filtro.connect(salida).connect(efectos);
  const gomas = ac.createBufferSource();
  gomas.buffer = ruido;
  gomas.loop = true;
  const chillido = ac.createBiquadFilter();
  chillido.type = 'bandpass';
  chillido.Q.value = 7;
  const volumenGomas = ac.createGain();
  volumenGomas.gain.value = 0;
  gomas.connect(chillido).connect(volumenGomas).connect(efectos);
  for (const n of [grave, pulso, gomas]) n.start();
  const a = (p: AudioParam, v: number, t = 0.05) => p.setTargetAtTime(v, ac.currentTime, t);
  return {
    sonar: (k, volumen) => {
      if (!k) {
        a(salida.gain, 0);
        a(volumenGomas.gain, 0);
        return;
      }
      const v = Math.min(1.4, Math.abs(k.vel) / VEL_MAX);
      const acelera = k.antes.acelera || k.turbo > 0;
      // Tres cambios: sube, cae y vuelve a subir.
      const cambio = Math.min(2, Math.floor(v * 3));
      const hz = 46 + (v * 3 - cambio) * 34 + cambio * 20 + (k.turbo > 0 ? 26 : 0);
      a(grave.frequency, hz);
      a(pulso.frequency, hz * 0.5);
      a(filtro.frequency, 260 + v * 900 + (acelera ? 260 : 0));
      a(salida.gain, (acelera ? 0.085 : 0.045) * volumen);
      const patina = k.derrape && k.enPiso ? 0.16 + k.carga * 0.12 : k.trompo > 0 ? 0.2 : 0;
      a(chillido.frequency, 900 + k.carga * 700, 0.08);
      a(volumenGomas.gain, patina * volumen, 0.04);
    },
    callar: () => {
      a(salida.gain, 0);
      a(volumenGomas.gain, 0);
    },
    soltar: () => {
      a(salida.gain, 0, 0.03);
      a(volumenGomas.gain, 0, 0.03);
      for (const n of [grave, pulso, gomas]) n.stop(ac.currentTime + 0.2);
      setTimeout(() => {
        salida.disconnect();
        volumenGomas.disconnect();
      }, 300);
    },
  };
}
