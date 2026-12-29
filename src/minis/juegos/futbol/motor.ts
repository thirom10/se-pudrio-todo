/** Fútbol de oficina: dos equipos con los que haya, y al que mete tres se lo aplaude. */
import { QUIETO } from '../../mando';
import type { Entrada } from '../../mando';
import {
  CON_AIRE,
  DT,
  RADIO,
  acotar,
  caminar,
  capricho,
  contar,
  correr,
  cuerpo,
  despedir,
  direccion,
  distancia,
  empezarTick,
  encerrar,
  enfrente,
  entre,
  esforzarse,
  haciaPunto,
  jugado,
  mover,
  partida,
  puestosPor,
  separar,
  terminar,
} from '../../motor/comun';
import type { ConAire, Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';

export const CANCHA = { x: 9.8, z: 5.7 };
/** Las esquinas son redondas: la pelota sigue de largo en vez de quedarse. */
export const ESQUINA = 1.9;
/** Medio ancho del arco, su alto y su fondo. */
export const ARCO = { z: 1.75, alto: 1.5, fondo: 0.9 };
export const PELOTA = 0.24;
const VELOCIDAD = 4.1;
/** Con aire, manteniendo CORRER. */
const CORRIENDO = 1.5;
export const PATADA = { alcance: 1.15, fuerza: 14.5, espera: 22 };
/** Patear a un rival: cuánto lo despide, cuánto queda en el piso y cuánto aire cuesta. */
export const FALTA = { alcance: 1.15, fuerza: 6.5, tumba: 48, cuesta: 0.35, aSalvo: 80 };
/** Si queda trabada contra una pared, el árbitro la devuelve al medio. */
const TRABADA = 100;
const DURA = 90 * TICKS;
const GANA = 3;
/** Empatados, un rato más: el que mete, gana. */
const ALARGUE = 30 * TICKS;
const FESTEJO = 100;

export interface Jugador extends Cuerpo, ConAire {
  /** 0 ataca para la derecha. */
  equipo: 0 | 1;
  espera: number;
  corre: boolean;
  /** Ticks que le quedan en el piso, y sin que lo puedan tirar de nuevo. */
  tumbado: number;
  aSalvo: number;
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
  /** Ticks que lleva la pelota sin salir de contra una pared. */
  trabada: number;
}

function acomodar(s: Pick<Futbol, 'gente' | 'pelota'>): void {
  for (const equipo of [0, 1] as const) {
    const suyos = s.gente.filter((c) => c.equipo === equipo);
    const lado = equipo === 0 ? -1 : 1;
    suyos.forEach((c, k) => {
      const x = lado * (k === 0 ? 2.1 : k === 3 ? 7.8 : 4.6);
      const z = k === 0 || k === 3 ? 0 : k === 1 ? -2.4 : 2.4;
      Object.assign(c, {
        ...cuerpo(x, z, lado < 0 ? Math.PI / 2 : -Math.PI / 2),
        andado: c.andado,
        tumbado: 0,
        aSalvo: 0,
      });
    });
  }
  Object.assign(s.pelota, cuerpo(0, 0));
}

/** Si se pasó de una esquina redonda, lo vuelve a poner adentro. Devuelve para dónde está la pared. */
function redondear(c: Cuerpo, gordo: number): { nx: number; nz: number } | null {
  const [cx, cz] = [CANCHA.x - ESQUINA, CANCHA.z - ESQUINA];
  const [dx, dz] = [Math.abs(c.x) - cx, Math.abs(c.z) - cz];
  const lejos = Math.hypot(dx, dz);
  if (dx <= 0 || dz <= 0 || lejos <= ESQUINA - gordo) return null;
  const [nx, nz] = [(Math.sign(c.x) * dx) / lejos, (Math.sign(c.z) * dz) / lejos];
  c.x = Math.sign(c.x) * cx + nx * (ESQUINA - gordo);
  c.z = Math.sign(c.z) * cz + nz * (ESQUINA - gordo);
  return { nx, nz };
}

/**
 * Para dónde sale la pelota: para donde apunta la palanca o, si está suelta, para donde mira. Contra una pared
 * no puede salir para afuera: en vez de rebotar en el lugar, vuelve hacia la cancha.
 */
export function haciaDonde(c: Cuerpo, p: Cuerpo, e: Entrada): { x: number; z: number } {
  const d = direccion(e);
  let [x, z] =
    d.largo > 0 ? [d.x / d.largo, d.z / d.largo] : [Math.sin(c.rumbo), Math.cos(c.rumbo)];
  const cerca = 1;
  const haciaElArco = Math.abs(p.z) < ARCO.z;
  if (CANCHA.x - Math.abs(p.x) < cerca && x * p.x > 0 && !haciaElArco) x *= -0.7;
  if (CANCHA.z - Math.abs(p.z) < cerca && z * p.z > 0) z *= -0.7;
  const largo = Math.hypot(x, z) || 1;
  return { x: x / largo, z: z / largo };
}

function rebotar(s: Futbol): void {
  const p = s.pelota;
  const curva = redondear(p, PELOTA);
  if (curva) {
    const contra = p.vx * curva.nx + p.vz * curva.nz;
    if (contra > 0) {
      p.vx -= curva.nx * contra * 1.75;
      p.vz -= curva.nz * contra * 1.75;
    }
    return;
  }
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
    c.tumbado = Math.max(0, c.tumbado - 1);
    c.aSalvo = Math.max(0, c.aSalvo - 1);
    c.corre = correr(c, e.b && c.tumbado === 0 && Math.hypot(e.x, e.y) > 0.18);
    if (c.tumbado > 0) {
      // En el piso se desliza un poco y no puede hacer nada.
      caminar(c, QUIETO, 0, 4);
    } else {
      // Con uno menos, corren un poco más; sin aire, un poco menos.
      const menos = cuantos[c.equipo]! < cuantos[1 - c.equipo]! ? 1.12 : 1;
      const ritmo = c.corre ? CORRIENDO : c.agotado ? 0.8 : 1;
      caminar(c, e, VELOCIDAD * menos * ritmo, 11);
    }
    mover(c);
    encerrar(c, CANCHA.x, CANCHA.z);
    redondear(c, RADIO);
    if (!e.tocoA || c.espera > 0 || c.tumbado > 0) return;
    c.espera = PATADA.espera;
    contar(s, { que: 'patea', quien: i });
    if (distancia(c, p) <= PATADA.alcance && p.y <= 1.2) {
      const d = haciaDonde(c, p, e);
      p.vx = d.x * PATADA.fuerza;
      p.vz = d.z * PATADA.fuerza;
      p.vy = 2.6;
      s.toco = i;
      return contar(s, { que: 'golpe', quien: i, fuerza: 0.7 });
    }
    // Sin la pelota cerca, le pega al rival que tenga adelante.
    const rival = enfrente(
      s.gente,
      i,
      FALTA.alcance,
      (j) => s.gente[j]!.equipo !== c.equipo && s.gente[j]!.aSalvo === 0,
    );
    if (rival === null || !esforzarse(c, FALTA.cuesta)) return;
    const otro = s.gente[rival]!;
    despedir(c, otro, FALTA.fuerza);
    otro.tumbado = FALTA.tumba;
    otro.aSalvo = FALTA.tumba + FALTA.aSalvo;
    contar(s, { que: 'choque', quien: rival, fuerza: 0.6 });
  });
  separar(s.gente);
  // La pelota contra los pies: se la lleva empujando.
  s.gente.forEach((c, i) => {
    const [dx, dz] = [p.x - c.x, p.z - c.z];
    const lejos = Math.hypot(dx, dz);
    const junto = 0.36 + PELOTA;
    if (lejos >= junto || p.y > 1 || c.tumbado > 0 || c.espera > PATADA.espera - 6) return;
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
  } else {
    rebotar(s);
    destrabar(s);
  }
  if (s.quedan === 0 && s.festejo === 0) {
    if (s.goles[0] === s.goles[1] && !s.alargue) {
      s.alargue = true;
      s.quedan = ALARGUE;
      contar(s, { que: 'senal' });
    } else cerrar(s);
  }
}

function destrabar(s: Futbol): void {
  const p = s.pelota;
  const pared = CANCHA.x - Math.abs(p.x) < 1.5 || CANCHA.z - Math.abs(p.z) < 1.5;
  s.trabada = pared && s.festejo === 0 && Math.hypot(p.vx, p.vz) < 3.5 ? s.trabada + 1 : 0;
  if (s.trabada < TRABADA) return;
  s.trabada = 0;
  const lejos = Math.hypot(p.x, p.z) || 1;
  p.vx = (-p.x / lejos) * 9;
  p.vz = (-p.z / lejos) * 9;
  p.vy = 6.5;
  contar(s, { que: 'senal' });
}

const cerrar = (s: Futbol): void =>
  terminar(s, puestosPor(s.gente.map((c) => s.goles[c.equipo]! - s.goles[1 - c.equipo]!)));

function pilotear(s: Futbol, i: number): Entrada {
  const yo = s.gente[i]!;
  const p = s.pelota;
  const lado = yo.equipo === 0 ? 1 : -1;
  const suyos = s.gente.flatMap((c, j) => (c.equipo === yo.equipo ? [j] : []));
  const orden = [...suyos].sort((a, b) => distancia(s.gente[a]!, p) - distancia(s.gente[b]!, p));
  if (yo.tumbado > 0) return QUIETO;
  const duda = capricho(s, i, 50) - 0.5;
  const arco = { x: lado * CANCHA.x, z: duda * ARCO.z * 1.7 };
  if (orden[0] === i) {
    if (distancia(yo, p) > PATADA.alcance * 0.85) {
      const e = haciaPunto(yo, p.x + p.vx * 0.2, p.z + p.vz * 0.2);
      const rival = enfrente(s.gente, i, 1, (j) => s.gente[j]!.equipo !== yo.equipo);
      const tira = rival !== null && yo.aire > 0.7 && capricho(s, i, 24) < 0.12;
      return { ...e, tocoA: tira, b: yo.aire > 0.5 && capricho(s, i, 70) < 0.6 };
    }
    // Con la pelota: de lejos la lleva un poco y de cerca le pega, sin tanta puntería.
    const cerca = Math.abs(arco.x - p.x) < 6.5;
    const mira = Math.atan2(arco.z - p.z, arco.x - p.x) + (capricho(s, i + 7, 35) - 0.5) * 0.9;
    return {
      ...QUIETO,
      x: Math.cos(mira),
      y: Math.sin(mira),
      tocoA: capricho(s, i, 10) < (cerca ? 0.5 : 0.2),
    };
  }
  // El último se queda atrás; los demás acompañan.
  const atajar = orden.at(-1) === i && suyos.length > 1;
  const k = suyos.indexOf(i);
  return atajar
    ? haciaPunto(yo, -lado * (CANCHA.x - 1), acotar(p.z, -ARCO.z, ARCO.z), 0.85)
    : haciaPunto(yo, p.x - lado * 2.2 + k * 0.6, p.z * 0.4 + (k % 2 ? 2.4 : -2.4), 0.85);
}

export const futbol: Mini<Futbol> = {
  id: 'futbol',
  nombre: 'Fútbol de oficina',
  lema: 'Dos equipos y una pelota. A tres goles o al que vaya ganando.',
  como: [
    'PATEAR: la pelota sale para donde apuntás',
    'Sin la pelota, PATEAR tira al piso al rival que tengas adelante',
    'CORRER gasta aire: si te quedás sin, vas más lento',
    'El aro del piso dice de qué equipo sos',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  mando: { palanca: true, a: 'Patear', b: 'Correr' },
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
      ...CON_AIRE,
      corre: false,
      tumbado: 0,
      aSalvo: 0,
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
      trabada: 0,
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
