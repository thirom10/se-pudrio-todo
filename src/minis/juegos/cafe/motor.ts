/**
 * Llevá el café: cada uno lleva una taza llena en una bandeja, y la bandeja es el celular. Caminar hace olas; si se
 * van de la taza, se vuelca. Al que se le termina, vuelve a la máquina. Son dos cafés cada uno.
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
  entre,
  mover,
  partida,
  puestosPor,
  terminar,
} from '../../motor/comun';
import type { Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';

/** De la máquina de café a la mesa de la reunión. */
export const PASILLO = { salida: -7.2, meta: 6.6, z: 3.5 };
/** Los cables del piso: cuanto más rápido se pisan, más salta el café. */
export const CABLES = [-3.6, 0.4, 3.8] as const;
const CAMINA = 1.05;
const CORRE = 1.95;
/** De vuelta a la máquina, sin taza. */
const VUELVE = 4.6;
export const ENTREGAS = 2;
/** Lo que mueve la bandeja el andar de cada uno: quieto, caminando y apurado. */
const OLEAJE = { quieto: 0.12, camina: 0.88, corre: 1.5 };
/** El café va y viene como un resorte flojo. */
const RESORTE = { fuerza: 46, freno: 6 };
/** Lo que se pierde por segundo por cada tanto que pasa del borde. */
const SE_VUELCA = 1.15;
const LLENAR = 75;
const DURA = 80 * TICKS;
const LLEGAN = 3;
/** Los que ya llegaron distraen a los demás: cada cuánto y con qué fuerza. */
const DISTRAE = { espera: 170, fuerza: 6.5 };

export interface Mozo extends Cuerpo {
  /** Lo que queda en la taza, de 0 a 1. */
  cafe: number;
  /** Para dónde se fue el café; más de 1 desde el medio, se vuelca. */
  olaX: number;
  olaZ: number;
  velX: number;
  velZ: number;
  /** Cómo está la bandeja: sigue al celular. */
  bandejaX: number;
  bandejaZ: number;
  /** Ticks llenando la taza en la máquina. */
  llena: number;
  corre: boolean;
  /** Los cafés que ya entregó, y si está volviendo a buscar otro. */
  entrego: number;
  vuelve: boolean;
  llego: number | null;
  /** Hasta poder distraer de nuevo. */
  espera: number;
  /** El andar de cada uno es distinto: de acá salen sus olas. */
  andar: readonly number[];
}
export interface Cafe extends Partida {
  gente: Mozo[];
}

const ola = (c: Mozo): number => Math.hypot(c.olaX, c.olaZ);

/** Para dónde tira el andar en este momento: lo que hay que compensar inclinando para el otro lado. */
function tiron(s: Cafe, c: Mozo): { x: number; z: number } {
  const t = s.tick / TICKS;
  const rapidez = Math.hypot(c.vx, c.vz);
  const fuerte =
    rapidez <= CAMINA
      ? OLEAJE.quieto + (OLEAJE.camina - OLEAJE.quieto) * (rapidez / CAMINA)
      : OLEAJE.camina + ((OLEAJE.corre - OLEAJE.camina) * (rapidez - CAMINA)) / (CORRE - CAMINA);
  const [a, b, d, e] = c.andar as [number, number, number, number];
  return {
    x: fuerte * (0.65 * Math.sin(t * 2.3 + a) + 0.45 * Math.sin(t * 3.9 + b)),
    z: fuerte * (0.65 * Math.sin(t * 2 + d) + 0.45 * Math.sin(t * 4.3 + e)),
  };
}

function servir(c: Mozo): void {
  Object.assign(c, { cafe: 0, llena: LLENAR, olaX: 0, olaZ: 0, velX: 0, velZ: 0, vx: 0 });
  c.x = PASILLO.salida;
}

function llevar(s: Cafe, c: Mozo, i: number, e: Entrada): void {
  if (c.vuelve) {
    c.vx = -VUELVE;
    c.rumbo = -Math.PI / 2;
    mover(c);
    if (c.x > PASILLO.salida) return;
    c.vuelve = false;
    c.rumbo = Math.PI / 2;
    return servir(c);
  }
  if (c.llena > 0) {
    c.cafe = 1 - --c.llena / LLENAR;
    return;
  }
  c.corre = e.b;
  const quiere = e.b ? CORRE : e.a ? CAMINA : 0;
  c.vx += (quiere - c.vx) * (1 - Math.exp(-6 * DT));
  const antes = c.x;
  mover(c);
  const t = tiron(s, c);
  const k = 1 - Math.exp(-11 * DT);
  c.bandejaX += (acotar(e.x, -1, 1) - c.bandejaX) * k;
  c.bandejaZ += (acotar(e.y, -1, 1) - c.bandejaZ) * k;
  c.velX += ((t.x + c.bandejaX - c.olaX) * RESORTE.fuerza - c.velX * RESORTE.freno) * DT;
  c.velZ += ((t.z + c.bandejaZ - c.olaZ) * RESORTE.fuerza - c.velZ * RESORTE.freno) * DT;
  for (const x of CABLES)
    if (antes < x && c.x >= x) {
      c.velX += c.vx * 2.1;
      c.velZ += c.vx * (i % 2 ? 1 : -1);
      contar(s, { que: 'aviso' });
    }
  c.olaX += c.velX * DT;
  c.olaZ += c.velZ * DT;
  const pasa = ola(c) - 1;
  if (pasa > 0) {
    c.cafe = Math.max(0, c.cafe - Math.min(0.9, pasa) * SE_VUELCA * DT);
    if (s.tick % 14 === 0) contar(s, { que: 'vuelca', quien: i });
  }
  if (c.cafe === 0) {
    contar(s, { que: 'atrapado', quien: i, x: c.x, z: c.z });
    servir(c);
  } else if (c.x >= PASILLO.meta && ++c.entrego < ENTREGAS) {
    c.vuelve = true;
    contar(s, { que: 'acierto', quien: i });
  } else if (c.x >= PASILLO.meta) {
    c.llego = s.tick;
    c.espera = 30;
    contar(s, { que: 'llega', quien: i });
  }
}

/** Cuánto lleva hecho, contando los cafés que ya entregó. */
export const avance = (c: Mozo): number =>
  c.entrego * 100 + (c.vuelve || c.llena > 0 ? PASILLO.salida : c.x);

/** Al que va más adelante de los que faltan. */
function distraer(s: Cafe, i: number): void {
  const faltan = s.gente.filter((c) => c.llego === null && c.llena === 0 && !c.vuelve);
  if (faltan.length === 0) return;
  const presa = faltan.reduce((a, b) => (avance(b) > avance(a) ? b : a));
  const lado = capricho(s, i, 7) * Math.PI * 2;
  presa.velX += Math.sin(lado) * DISTRAE.fuerza;
  presa.velZ += Math.cos(lado) * DISTRAE.fuerza;
  s.gente[i]!.espera = DISTRAE.espera;
  contar(s, { que: 'golpe', quien: s.gente.indexOf(presa), fuerza: 0.2 });
}

function avanzar(s: Cafe, entradas: readonly Entrada[]): void {
  if (!empezarTick(s)) return;
  s.gente.forEach((c, i) => {
    const e = entradas[i] ?? QUIETO;
    if (c.llego === null) return llevar(s, c, i, e);
    // Ya llegó: se acomoda detrás de la meta.
    c.vx = Math.max(0, PASILLO.meta + 0.9 - c.x) * 3;
    c.olaX *= 0.95;
    c.olaZ *= 0.95;
    mover(c);
    c.espera = Math.max(0, c.espera - 1);
    if (e.tocoA && c.espera === 0) distraer(s, i);
  });
  const llegaron = s.gente.filter((c) => c.llego !== null).length;
  if (llegaron >= Math.min(LLEGAN, Math.max(1, s.gente.length - 1)) || s.quedan === 0)
    terminar(
      s,
      puestosPor(
        s.gente.map((c) => (c.llego !== null ? 1e6 - c.llego : Math.round(avance(c) * 10) / 10)),
      ),
    );
}

function pilotear(s: Cafe, i: number): Entrada {
  const c = s.gente[i]!;
  if (c.llego !== null) return { ...QUIETO, tocoA: capricho(s, i, 40) < 0.03 };
  // Compensa lo que ve, con un pulso que cambia y nunca es perfecto.
  const t = tiron(s, c);
  const pulso = 0.1 + capricho(s, i, 100) * 0.7;
  const x = acotar(-t.x * pulso - c.olaX * 0.15, -1, 1);
  const y = acotar(-t.z * pulso - c.olaZ * 0.15, -1, 1);
  const cable = CABLES.some((k) => k > c.x && k - c.x < 0.7);
  const seAnima = capricho(s, i + 3, 130) > 0.62;
  return { ...QUIETO, x, y, a: true, b: ola(c) < 0.6 && !cable && seAnima };
}

export const cafe: Mini<Cafe> = {
  id: 'cafe',
  nombre: 'Llevá el café',
  lema: 'Llevá dos cafés a la reunión sin volcarlos.',
  como: [
    'El celular es la bandeja: tenelo acostado, con la pantalla para arriba',
    'Mantené CAMINAR, y si el café se va para un lado, inclinalo para el otro',
    'APURARSE va más rápido y hace más olas, y los cables del piso las empeoran',
    'Si se vuelca todo, volvés a la máquina. El que llega distrae a los demás',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  sensor: 'movimiento',
  mando: { palanca: true, a: 'Caminar', b: 'Apurarse', gesto: 'inclinar' },
  crear: (n, semilla) => {
    const p = partida(semilla, DURA);
    const gente = Array.from({ length: n }, (_, i): Mozo => {
      const z = n === 1 ? 0 : (i / (n - 1) - 0.5) * PASILLO.z * 2 * Math.min(1, n / 5);
      return {
        ...cuerpo(PASILLO.salida, z, Math.PI / 2),
        cafe: 1,
        olaX: 0,
        olaZ: 0,
        velX: 0,
        velZ: 0,
        bandejaX: 0,
        bandejaZ: 0,
        llena: 0,
        corre: false,
        entrego: 0,
        vuelve: false,
        llego: null,
        espera: 0,
        andar: Array.from({ length: 4 }, () => entre(p, 0, Math.PI * 2)),
      };
    });
    return { ...p, gente };
  },
  avanzar,
  pilotear,
  celular: (s, i) => {
    const c = s.gente[i]!;
    if (c.llego !== null)
      return {
        titulo: '¡Llegaste!',
        detalle: 'Distraé al que va más adelante',
        mando: { palanca: false, a: 'Distraer' },
      };
    const cual = `Café ${c.entrego + 1} de ${ENTREGAS}`;
    if (c.vuelve) return { titulo: '¡Entregado!', detalle: 'Volvés a buscar otro' };
    if (c.llena > 0) return { titulo: 'Llenando la taza', detalle: cual };
    return { titulo: `Te queda ${Math.ceil(c.cafe * 10) * 10} %`, detalle: cual };
  },
};
