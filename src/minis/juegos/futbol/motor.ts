/** Fútbol de oficina: dos equipos con los que haya, y al que mete tres se lo aplaude. */
import { QUIETO } from '../../mando';
import type { Entrada } from '../../mando';
import {
  DT,
  acotar,
  caminar,
  capricho,
  contar,
  cuerpo,
  distancia,
  empezarTick,
  encerrar,
  entre,
  haciaPunto,
  jugado,
  mover,
  partida,
  puestosPor,
  separar,
  terminar,
} from '../../motor/comun';
import type { Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';

export const CANCHA = { x: 7.4, z: 4.3 };
/** Medio ancho del arco, su alto y su fondo. */
export const ARCO = { z: 1.6, alto: 1.5, fondo: 0.9 };
export const PELOTA = 0.24;
const VELOCIDAD = 4;
export const PATADA = { alcance: 1.05, fuerza: 13, espera: 22 };
const DURA = 90 * TICKS;
const GANA = 3;
/** Empatados, un rato más: el que mete, gana. */
const ALARGUE = 30 * TICKS;
const FESTEJO = 100;

export interface Jugador extends Cuerpo {
  /** 0 ataca para la derecha. */
  equipo: 0 | 1;
  espera: number;
}
export interface Futbol extends Partida {
  gente: Jugador[];
  pelota: Cuerpo;
  goles: [number, number];
  /** Ticks de festejo que quedan antes de sacar. */
  festejo: number;
  /** De qué equipo fue el último gol. */
  ultimo: 0 | 1 | null;
  /** El último que la tocó. */
  toco: number | null;
  alargue: boolean;
}

function acomodar(s: Pick<Futbol, 'gente' | 'pelota'>): void {
  for (const equipo of [0, 1] as const) {
    const suyos = s.gente.filter((c) => c.equipo === equipo);
    const lado = equipo === 0 ? -1 : 1;
    suyos.forEach((c, k) => {
      const x = lado * (k === 0 ? 1.9 : k === 3 ? 5.8 : 3.6);
      const z = k === 0 || k === 3 ? 0 : k === 1 ? -1.8 : 1.8;
      Object.assign(c, {
        ...cuerpo(x, z, lado < 0 ? Math.PI / 2 : -Math.PI / 2),
        andado: c.andado,
      });
    });
  }
  Object.assign(s.pelota, cuerpo(0, 0));
}

function rebotar(s: Futbol): void {
  const p = s.pelota;
  const enArco = Math.abs(p.z) < ARCO.z - PELOTA * 0.5 && p.y < ARCO.alto;
  const topeZ = CANCHA.z - PELOTA;
  if (Math.abs(p.z) > topeZ) {
    p.z = Math.sign(p.z) * topeZ;
    p.vz *= -0.75;
  }
  const topeX = CANCHA.x - PELOTA;
  if (Math.abs(p.x) > topeX && !enArco && Math.abs(p.x) < CANCHA.x + 0.1) {
    if (Math.abs(Math.abs(p.z) - ARCO.z) < 0.3 && p.y < ARCO.alto)
      contar(s, { que: 'palo', fuerza: Math.min(1, Math.abs(p.vx) / 10) });
    p.x = Math.sign(p.x) * topeX;
    p.vx *= -0.75;
  }
}

function avanzar(s: Futbol, entradas: readonly Entrada[]): void {
  if (!empezarTick(s)) return;
  const p = s.pelota;
  if (s.festejo > 0) {
    // No corre el tiempo mientras se festeja.
    s.quedan = (s.quedan ?? 0) + 1;
    if (--s.festejo === 0) {
      if (s.goles.some((g) => g >= GANA) || s.alargue) return cerrar(s);
      acomodar(s);
      return;
    }
  }
  const cuantos = [0, 1].map((e) => s.gente.filter((c) => c.equipo === e).length);
  s.gente.forEach((c, i) => {
    const e = entradas[i] ?? QUIETO;
    c.espera = Math.max(0, c.espera - 1);
    // Con uno menos, corren un poco más.
    const menos = cuantos[c.equipo]! < cuantos[1 - c.equipo]! ? 1.12 : 1;
    caminar(c, e, VELOCIDAD * menos, 11);
    mover(c);
    encerrar(c, CANCHA.x, CANCHA.z);
    if (!e.tocoA || c.espera > 0) return;
    c.espera = PATADA.espera;
    contar(s, { que: 'patea', quien: i });
    if (distancia(c, p) > PATADA.alcance || p.y > 1.2) return;
    // Sale para donde mira, con algo de la dirección en que está la pelota.
    const hacia = Math.atan2(
      Math.sin(c.rumbo) * 1.6 + (p.x - c.x),
      Math.cos(c.rumbo) * 1.6 + (p.z - c.z),
    );
    p.vx = Math.sin(hacia) * PATADA.fuerza;
    p.vz = Math.cos(hacia) * PATADA.fuerza;
    p.vy = 2.6;
    s.toco = i;
    contar(s, { que: 'golpe', quien: i, fuerza: 0.7 });
  });
  separar(s.gente);
  // La pelota contra los pies: se la lleva empujando.
  s.gente.forEach((c, i) => {
    const [dx, dz] = [p.x - c.x, p.z - c.z];
    const lejos = Math.hypot(dx, dz);
    const junto = 0.36 + PELOTA;
    if (lejos >= junto || p.y > 1 || c.espera > PATADA.espera - 6) return;
    const [nx, nz] =
      lejos > 1e-4 ? [dx / lejos, dz / lejos] : [Math.sin(c.rumbo), Math.cos(c.rumbo)];
    p.x = c.x + nx * junto;
    p.z = c.z + nz * junto;
    const contra = (p.vx - c.vx) * nx + (p.vz - c.vz) * nz;
    if (contra < 0) {
      p.vx -= nx * contra * 1.35;
      p.vz -= nz * contra * 1.35;
    }
    s.toco = i;
  });
  p.vy -= 18 * DT;
  p.y += p.vy * DT;
  if (p.y < 0) {
    p.y = 0;
    p.vy = p.vy < -1.5 ? -p.vy * 0.5 : 0;
  }
  const roce = Math.exp(-(p.y > 0 ? 0.25 : 0.95) * DT);
  p.vx *= roce;
  p.vz *= roce;
  mover(p);
  if (Math.abs(p.x) > CANCHA.x + PELOTA) {
    // Adentro del arco: la red la frena.
    p.x = Math.sign(p.x) * Math.min(Math.abs(p.x), CANCHA.x + ARCO.fondo - PELOTA);
    p.z = acotar(p.z, -ARCO.z + PELOTA, ARCO.z - PELOTA);
    p.vx *= 0.8;
    if (s.festejo === 0) {
      const equipo = p.x > 0 ? 0 : 1;
      s.goles[equipo]++;
      s.ultimo = equipo;
      s.festejo = FESTEJO;
      contar(s, { que: 'gol', ...(s.toco === null ? {} : { quien: s.toco }), fuerza: 1 });
    }
  } else rebotar(s);
  if (s.quedan === 0 && s.festejo === 0) {
    if (s.goles[0] === s.goles[1] && !s.alargue) {
      s.alargue = true;
      s.quedan = ALARGUE;
      contar(s, { que: 'senal' });
    } else cerrar(s);
  }
}

const cerrar = (s: Futbol): void =>
  terminar(s, puestosPor(s.gente.map((c) => s.goles[c.equipo]! - s.goles[1 - c.equipo]!)));

function pilotear(s: Futbol, i: number): Entrada {
  const yo = s.gente[i]!;
  const p = s.pelota;
  const lado = yo.equipo === 0 ? 1 : -1;
  const suyos = s.gente.flatMap((c, j) => (c.equipo === yo.equipo ? [j] : []));
  const orden = [...suyos].sort((a, b) => distancia(s.gente[a]!, p) - distancia(s.gente[b]!, p));
  const arco = { x: lado * CANCHA.x, z: (capricho(s, i, 60) - 0.5) * ARCO.z * 1.4 };
  if (orden[0] === i) {
    // Se pone detrás de la pelota, mirando al arco, y le pega.
    const lejos = Math.hypot(arco.x - p.x, arco.z - p.z) || 1;
    const [ax, az] = [(arco.x - p.x) / lejos, (arco.z - p.z) / lejos];
    const atras = { x: p.x + p.vx * 0.12 - ax * 0.6, z: p.z + p.vz * 0.12 - az * 0.6 };
    const detras = (p.x - yo.x) * ax + (p.z - yo.z) * az > 0.25;
    const e =
      detras && distancia(yo, p) < 1
        ? haciaPunto(yo, arco.x, arco.z)
        : haciaPunto(yo, atras.x, atras.z);
    const toca = detras && distancia(yo, p) < 1 && capricho(s, i, 8) < 0.6;
    return { ...e, tocoA: toca };
  }
  // El último se queda atrás; los demás acompañan.
  const atajar = orden.at(-1) === i && suyos.length > 1;
  const k = suyos.indexOf(i);
  return atajar
    ? haciaPunto(yo, -lado * (CANCHA.x - 1), acotar(p.z, -ARCO.z, ARCO.z), 0.9)
    : haciaPunto(yo, p.x - lado * 1.6 + k * 0.4, p.z * 0.4 + (k % 2 ? 1.8 : -1.8), 0.85);
}

export const futbol: Mini<Futbol> = {
  id: 'futbol',
  nombre: 'Fútbol de oficina',
  lema: 'Dos equipos y una pelota. A tres goles o al que vaya ganando.',
  como: [
    'Palanca: correr y llevarla',
    'PATEAR: sale para donde mirás',
    'El aro del piso dice de qué equipo sos',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  mando: { palanca: true, a: 'Patear' },
  crear: (n, semilla) => {
    const s = partida(semilla, DURA);
    // Quién va con quién cambia cada vez.
    const orden = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(entre(s, 0, i + 1));
      [orden[i], orden[j]] = [orden[j]!, orden[i]!];
    }
    const gente = Array.from({ length: n }, (_, i): Jugador => ({
      ...cuerpo(0, 0),
      equipo: orden.indexOf(i) % 2 === 0 ? 0 : 1,
      espera: 0,
    }));
    const todo: Futbol = {
      ...s,
      gente,
      pelota: cuerpo(0, 0),
      goles: [0, 0],
      festejo: 0,
      ultimo: null,
      toco: null,
      alargue: false,
    };
    acomodar(todo);
    return todo;
  },
  avanzar,
  pilotear,
  celular: (s, i) => ({
    detalle: `Equipo ${NOMBRES[s.gente[i]!.equipo]} · ${s.goles[0]} a ${s.goles[1]}${jugado(s) > 0 && s.alargue ? ' · gol gana' : ''}`,
  }),
};
export const NOMBRES = ['rojo', 'azul'] as const;
