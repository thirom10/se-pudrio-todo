/**
 * Carrera de sillas: dos vueltas en silla de oficina. Se acelera y se frena con los botones, y se dobla inclinando el
 * celular. Frenando hasta parar, va marcha atrás.
 */
import { QUIETO } from '../../mando';
import type { Entrada } from '../../mando';
import {
  DT,
  acotar,
  capricho,
  contar,
  cuerpo,
  empezarTick,
  partida,
  puestosPor,
  separar,
  terminar,
  vueltaCorta,
} from '../../motor/comun';
import type { Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';
import { LARGO, MITAD, PISTA, cercano, costado, lugarEn } from './pista';

export const VUELTAS = 2;
const RAPIDEZ = { tope: 4.7, atras: 1.7, acelera: 3.6, frena: 8, suelta: 1.6 };
/** Lo que dobla por segundo, y lo que tarda la silla en ir para donde apunta: patina un poco. */
const DOBLA = 2.7;
const AGARRE = 5.5;
/** Charcos de café y tiras de aire comprimido, a tantos metros de la largada y corridos del medio. */
export const CHARCOS = [
  { s: 0.3 * LARGO, corrido: 0.55 },
  { s: 0.52 * LARGO, corrido: -0.6 },
  { s: 0.83 * LARGO, corrido: 0.5 },
].map((c) => ({ ...lugarEn(c.s, c.corrido), radio: 0.55 }));
export const SOPLIDOS = [
  { s: 0.13 * LARGO, corrido: -0.6 },
  { s: 0.68 * LARGO, corrido: 0.6 },
].map((c) => ({ ...lugarEn(c.s, c.corrido), radio: 0.6 }));
const TROMPO = 48;
const EMPUJON = { dura: 42, suma: 2.6 };
/** Se corta cuando pasó este tiempo desde que llegó el primero, o si nadie llega nunca. */
const ESPERA = 14 * TICKS;
const DURA = 110 * TICKS;

export interface Sillero extends Cuerpo {
  /** Para adelante; negativa, marcha atrás. */
  rapidez: number;
  /** El volante, para girar las rueditas. */
  dobla: number;
  punto: number;
  /** Metros hechos desde la largada, contando las vueltas. */
  hizo: number;
  /** Ticks dando vueltas por un charco, y con el envión del aire. */
  trompo: number;
  envion: number;
  llego: number | null;
}
export interface Carrera extends Partida {
  gente: Sillero[];
}

export const vueltaDe = (c: Sillero): number =>
  acotar(Math.floor(Math.max(0, c.hizo) / LARGO) + 1, 1, VUELTAS);
const pisa = (c: Sillero, que: { x: number; z: number; radio: number }) =>
  Math.hypot(c.x - que.x, c.z - que.z) < que.radio;

function manejar(s: Carrera, c: Sillero, i: number, e: Entrada): void {
  c.trompo = Math.max(0, c.trompo - 1);
  c.envion = Math.max(0, c.envion - 1);
  const tope = RAPIDEZ.tope + (c.envion > 0 ? EMPUJON.suma : 0);
  if (c.trompo > 0) c.rapidez *= 1 - 1.6 * DT;
  // El freno manda, aunque se tengan los dos apretados.
  else if (e.b)
    c.rapidez = Math.max(
      -RAPIDEZ.atras,
      c.rapidez - (c.rapidez > 0 ? RAPIDEZ.frena : RAPIDEZ.acelera) * DT,
    );
  else if (e.a) c.rapidez += (c.rapidez < 0 ? RAPIDEZ.frena : RAPIDEZ.acelera) * DT;
  else c.rapidez -= Math.sign(c.rapidez) * Math.min(Math.abs(c.rapidez), RAPIDEZ.suelta * DT);
  if (c.envion > 0) c.rapidez = Math.max(c.rapidez, tope);
  // Al terminar el envión no frena de golpe.
  if (c.rapidez > tope) c.rapidez = Math.max(tope, c.rapidez - 4 * DT);

  c.dobla += (acotar(e.x, -1, 1) - c.dobla) * (1 - Math.exp(-14 * DT));
  // Parado no gira; marcha atrás, dobla al revés, como un auto.
  const gira = acotar(c.rapidez / 1.4, -1, 1);
  if (c.trompo === 0) c.rumbo -= c.dobla * DOBLA * gira * DT;

  const k = 1 - Math.exp(-(c.trompo > 0 ? 0.8 : AGARRE) * DT);
  c.vx += (Math.sin(c.rumbo) * c.rapidez - c.vx) * k;
  c.vz += (Math.cos(c.rumbo) * c.rapidez - c.vz) * k;
  c.x += c.vx * DT;
  c.z += c.vz * DT;
  c.andado += c.rapidez * DT;

  if (c.trompo === 0 && c.rapidez > 1.5 && CHARCOS.some((x) => pisa(c, x))) {
    c.trompo = TROMPO;
    c.envion = 0;
    contar(s, { que: 'vuelca', quien: i });
  }
  if (c.envion < EMPUJON.dura - 10 && c.rapidez > 0 && SOPLIDOS.some((x) => pisa(c, x))) {
    c.envion = EMPUJON.dura;
    contar(s, { que: 'embiste', quien: i });
  }
}

/** Contra el borde: no se sale, pero pierde velocidad. */
function contener(s: Carrera, c: Sillero, i: number): void {
  const antes = PISTA[c.punto]!;
  c.punto = cercano(c.x, c.z, c.punto);
  const p = PISTA[c.punto]!;
  c.hizo += vueltaDeMetros(p.s - antes.s);
  const corrido = costado(p, c.x, c.z);
  const borde = MITAD - 0.32;
  if (Math.abs(corrido) <= borde) return;
  const sobra = corrido - Math.sign(corrido) * borde;
  c.x += p.tz * sobra;
  c.z -= p.tx * sobra;
  const contra = (-c.vx * p.tz + c.vz * p.tx) * Math.sign(corrido);
  if (contra <= 0) return;
  c.vx += p.tz * contra * Math.sign(corrido);
  c.vz -= p.tx * contra * Math.sign(corrido);
  if (contra > 1.3) {
    c.rapidez *= 0.72;
    contar(s, { que: 'choque', quien: i, fuerza: 0.15 });
  } else c.rapidez *= 1 - 1.1 * DT;
}
/** Al pasar por la largada, de 40 a 0 es un metro y no menos cuarenta. */
const vueltaDeMetros = (d: number): number =>
  d > LARGO / 2 ? d - LARGO : d < -LARGO / 2 ? d + LARGO : d;

function avanzar(s: Carrera, entradas: readonly Entrada[]): void {
  if (!empezarTick(s)) return;
  s.gente.forEach((c, i) => {
    // El que llegó sigue de largo despacito, manejado solo.
    const e = c.llego === null ? (entradas[i] ?? QUIETO) : { ...guiar(s, i, 0.3), b: false };
    manejar(s, c, i, c.llego !== null && c.rapidez > 1.5 ? { ...e, a: false } : e);
  });
  separar(s.gente, (i, j, venian, nx, nz) => {
    const [a, b] = [s.gente[i]!, s.gente[j]!];
    a.vx -= nx * venian * 0.7;
    a.vz -= nz * venian * 0.7;
    b.vx += nx * venian * 0.7;
    b.vz += nz * venian * 0.7;
    if (venian > 1.6) contar(s, { que: 'choque', quien: j, fuerza: 0.1 });
  });
  s.gente.forEach((c, i) => {
    const antes = vueltaDe(c);
    contener(s, c, i);
    if (c.llego !== null) return;
    if (c.hizo >= VUELTAS * LARGO) {
      c.llego = s.tick;
      contar(s, { que: 'llega', quien: i });
      if (s.gente.filter((o) => o.llego !== null).length === 1)
        s.quedan = Math.min(s.quedan!, ESPERA);
    } else if (vueltaDe(c) > antes) contar(s, { que: 'turno', quien: i });
  });
  const faltan = s.gente.filter((c) => c.llego === null).length;
  if (faltan <= (s.gente.length > 2 ? 1 : 0) || s.quedan === 0)
    terminar(
      s,
      puestosPor(
        s.gente.map((c) => (c.llego !== null ? 1e6 - c.llego : Math.round(c.hizo * 10) / 10)),
      ),
    );
}

/** Mira un poco más adelante y dobla para ahí. `corrido`: por qué lado de la pista va. */
function guiar(s: Carrera, i: number, corrido: number): Entrada {
  const c = s.gente[i]!;
  const donde = lugarEn(PISTA[c.punto]!.s + 1.5 + Math.max(0, c.rapidez) * 0.32, corrido);
  const falta = vueltaCorta(Math.atan2(donde.x - c.x, donde.z - c.z) - c.rumbo);
  return {
    ...QUIETO,
    x: acotar(-falta * 2.2, -1, 1),
    a: true,
    b: Math.abs(falta) > 1.1 && c.rapidez > 2,
  };
}

function pilotear(s: Carrera, i: number): Entrada {
  const c = s.gente[i]!;
  // Cada uno va por su lado, lo cambia cada tanto, y a veces levanta el pie.
  const lado = (capricho(s, i, 150) - 0.5) * 1.5;
  const e = guiar(s, i, lado);
  const apurado = 0.72 + capricho({ ...s, tick: 0 }, i, 1) * 0.2;
  return { ...e, a: c.rapidez < RAPIDEZ.tope * apurado && !e.b };
}

export const carrera: Mini<Carrera> = {
  id: 'carrera',
  nombre: 'Carrera de sillas',
  lema: 'Dos vueltas en silla de oficina: gana el primero.',
  como: [
    'Agarrá el celular como un volante: para doblar, bajá el lado para donde querés ir',
    'ACELERAR y FRENAR van con los pulgares; si frenás parado, va marcha atrás',
    'El café del piso te hace dar un trompo, y el aire comprimido te empuja',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  sensor: 'movimiento',
  mando: { palanca: true, a: 'Acelerar', b: 'Frenar', gesto: 'volante' },
  crear: (n, semilla) => ({
    ...partida(semilla, DURA),
    gente: Array.from({ length: n }, (_, i) => {
      // De a dos por fila, detrás de la línea.
      const s = -0.9 - Math.floor(i / 2) * 1.1;
      const { x, z, rumbo } = lugarEn(s, i % 2 ? 0.55 : -0.55);
      return {
        ...cuerpo(x, z, rumbo),
        rapidez: 0,
        dobla: 0,
        punto: cercano(x, z, 0, PISTA.length >> 1),
        hizo: s,
        trompo: 0,
        envion: 0,
        llego: null,
      };
    }),
  }),
  avanzar,
  pilotear,
  celular: (s, i) => {
    const c = s.gente[i]!;
    if (c.llego !== null)
      return {
        titulo: '¡Llegaste!',
        detalle: `${s.gente.filter((o) => o.llego !== null && o.llego < c.llego!).length + 1}º`,
        mando: { palanca: false },
      };
    return { titulo: `Vuelta ${vueltaDe(c)} de ${VUELTAS}`, detalle: '' };
  },
};
