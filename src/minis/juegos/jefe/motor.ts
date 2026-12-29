/** Viene el jefe: se corre mientras está de espaldas. Al que ve moviéndose lo manda al principio. */
import { QUIETO } from '../../mando';
import type { Entrada } from '../../mando';
import {
  acotar,
  caminar,
  capricho,
  contar,
  cuerpo,
  despedir,
  empezarTick,
  enfrente,
  entre,
  mover,
  partida,
  puestosPor,
  separar,
  sortear,
  terminar,
} from '../../motor/comun';
import type { Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';

/** De la salida a la meta, y medio ancho del pasillo. */
export const PASILLO = { salida: -7.4, meta: 7, z: 3.6 };
const CAMINA = 0.95;
const CORRE = 1.75;
/** Caminando frena en seco; corriendo se resbala. */
const FRENO = { camina: 16, corre: 4.5 };
/** Más rápido que esto, se nota (m/s). */
const SE_NOTA = 0.4;
/** Al darse vuelta tarda un instante en ver: es lo que demora el celular más lento. */
const PARPADEO = 14;
/** Empujar a otro para que lo vean: hasta dónde llega, cuánto lo despide, cuánto patina y cada cuánto. */
export const EMPUJON = { alcance: 1.3, fuerza: 3.6, patina: 40, espera: 150 };
/** Cada cuántas veces gira y al final no mira. */
const AMAGA = 0.3;
const DURA = 80 * TICKS;
/** Cuántos llegan antes de que se termine. */
const LLEGAN = 3;

export interface Empleado extends Cuerpo {
  corre: boolean;
  llego: number | null;
  /** Recién mandado al principio: mira el piso un ratito. */
  reto: number;
  /** Ticks que patina por un empujón, y hasta poder empujar de nuevo. */
  patina: number;
  espera: number;
}
export interface Jefe extends Partida {
  gente: Empleado[];
  /** `lleva` y `quedan`: ticks en lo que está haciendo. */
  jefe: { mira: 'espaldas' | 'girando' | 'mirando'; lleva: number; quedan: number; amaga: boolean };
}

const filaDe = (i: number, n: number) => (n === 1 ? 0 : (i / (n - 1) - 0.5) * PASILLO.z * 1.7);

function turnar(s: Jefe): void {
  const { jefe } = s;
  jefe.lleva++;
  if (--jefe.quedan > 0) return;
  jefe.lleva = 0;
  if (jefe.mira === 'espaldas') {
    Object.assign(jefe, { mira: 'girando', quedan: Math.round(entre(s, 0.42, 0.85) * TICKS) });
    contar(s, { que: 'aviso' });
    jefe.amaga = sortear(s) < AMAGA;
  } else if (jefe.mira === 'girando' && jefe.amaga) {
    // Hizo como que se daba vuelta, y siguió con el mate.
    Object.assign(jefe, { mira: 'espaldas', amaga: false });
    jefe.quedan = Math.round(entre(s, 0.5, 1.6) * TICKS);
  } else if (jefe.mira === 'girando') {
    Object.assign(jefe, {
      mira: 'mirando',
      quedan: Math.round(entre(s, 1, 2.2) * TICKS) + PARPADEO,
    });
    contar(s, { que: 'senal' });
  } else Object.assign(jefe, { mira: 'espaldas', quedan: Math.round(entre(s, 1.3, 3.8) * TICKS) });
}

function avanzar(s: Jefe, entradas: readonly Entrada[]): void {
  if (!empezarTick(s)) return;
  turnar(s);
  const viendo = s.jefe.mira === 'mirando' && s.jefe.lleva > PARPADEO;
  s.gente.forEach((c, i) => {
    const e = c.llego === null && c.reto === 0 ? (entradas[i] ?? QUIETO) : QUIETO;
    c.reto = Math.max(0, c.reto - 1);
    c.patina = Math.max(0, c.patina - 1);
    c.espera = Math.max(0, c.espera - 1);
    if (c.llego !== null) {
      // Ya llegó: se acomoda detrás de la puerta.
      c.vx = Math.max(0, PASILLO.meta + 0.9 - c.x) * 3;
      c.vz *= 0.8;
      return mover(c);
    }
    if (e.tocoB && c.espera === 0 && c.patina === 0) {
      const j = enfrente(s.gente, i, EMPUJON.alcance, (k) => {
        const o = s.gente[k]!;
        return o.llego === null && o.reto === 0;
      });
      if (j !== null) {
        c.espera = EMPUJON.espera;
        // Si lo hace cuando el jefe mira, lo ven a él también.
        if (viendo) c.vx += 1;
        despedir(c, s.gente[j]!, EMPUJON.fuerza);
        s.gente[j]!.patina = EMPUJON.patina;
        contar(s, { que: 'choque', quien: j, fuerza: 0.3 });
      }
    }
    c.corre = e.a && Math.hypot(e.x, e.y) > 0.18;
    const quieto = Math.hypot(e.x, e.y) < 0.18;
    const venia = Math.hypot(c.vx, c.vz) > CAMINA * 1.1;
    const agarre = quieto && venia ? FRENO.corre : c.corre ? 7 : FRENO.camina;
    if (c.patina > 0) caminar(c, QUIETO, 0, 2.6);
    else caminar(c, e, c.corre ? CORRE : CAMINA, agarre);
    mover(c);
    c.x = Math.max(PASILLO.salida, c.x);
    c.z = acotar(c.z, -PASILLO.z, PASILLO.z);
  });
  // Entre ellos se estorban, pero no se empujan: que nadie haga caer a otro.
  separar(s.gente.filter((c) => c.llego === null));
  s.gente.forEach((c, i) => {
    if (c.llego !== null) return;
    if (c.x >= PASILLO.meta) {
      c.llego = s.tick;
      c.rumbo = 0;
      return contar(s, { que: 'llega', quien: i });
    }
    if (viendo && Math.hypot(c.vx, c.vz) > SE_NOTA && c.x > PASILLO.salida + 0.3) {
      contar(s, { que: 'atrapado', quien: i, x: c.x, z: c.z });
      Object.assign(c, { x: PASILLO.salida, z: filaDe(i, s.gente.length), vx: 0, vz: 0, reto: 50 });
      c.rumbo = Math.PI / 2;
    }
  });
  const llegaron = s.gente.filter((c) => c.llego !== null).length;
  if (llegaron >= Math.min(LLEGAN, Math.max(1, s.gente.length - 1)) || s.quedan === 0)
    terminar(
      s,
      puestosPor(
        s.gente.map((c) => (c.llego !== null ? 1e6 - c.llego : Math.round(c.x * 10) / 10)),
      ),
    );
}

function pilotear(s: Jefe, i: number): Entrada {
  const yo = s.gente[i]!;
  // Cada uno se anima distinto, y a veces reacciona tarde.
  const tarde = 6 + Math.floor(capricho(s, i, 200) * 55);
  // De vez en cuando se confía y lo agarran.
  const seConfia = capricho(s, i + 5, 240) < 0.16;
  if (s.jefe.mira === 'mirando' && !(seConfia && s.jefe.lleva < 24)) return QUIETO;
  if (s.jefe.mira === 'girando' && s.jefe.lleva > tarde && !seConfia) {
    // Un empujón justo antes de que mire.
    const maldad = yo.espera === 0 && capricho(s, i + 11, 90) < 0.14;
    return { ...QUIETO, tocoB: maldad };
  }
  const corre = capricho(s, i, 70) < 0.35;
  return { ...QUIETO, x: 1, y: (filaDe(i, s.gente.length) - yo.z) * 0.4, a: corre };
}

export const jefe: Mini<Jefe> = {
  id: 'jefe',
  nombre: 'Viene el jefe',
  lema: 'Llegá a la puerta sin que te vea moverte.',
  como: [
    'Palanca a la derecha: avanzar',
    'Mantené CORRER: más rápido, pero cuesta frenar',
    'Si te mira y te movés, volvés al principio',
    'EMPUJAR: si lo hacés justo antes de que mire, lo ven al otro',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  mando: { palanca: true, a: 'Correr', b: 'Empujar' },
  crear: (n, semilla) => ({
    ...partida(semilla, DURA),
    gente: Array.from({ length: n }, (_, i) => ({
      ...cuerpo(PASILLO.salida, filaDe(i, n), Math.PI / 2),
      corre: false,
      llego: null,
      reto: 0,
      patina: 0,
      espera: 0,
    })),
    jefe: { mira: 'espaldas', lleva: 0, quedan: 2 * TICKS, amaga: false },
  }),
  avanzar,
  pilotear,
  celular: (s, i) => (s.gente[i]!.llego !== null ? { titulo: '¡Llegaste!', mando: null } : {}),
};
