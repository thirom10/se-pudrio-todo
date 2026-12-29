/** El bug caliente: el que lo tiene se lo pasa a otro tocándolo, antes de que explote. */
import { QUIETO } from '../../mando';
import type { Entrada } from '../../mando';
import {
  CON_AIRE,
  caminar,
  capricho,
  contar,
  correr,
  despedir,
  distancia,
  empezarTick,
  enRonda,
  encerrar,
  enfrente,
  entre,
  esforzarse,
  haciaPunto,
  mover,
  partida,
  puestosPorCaida,
  separar,
  siguen,
  sortear,
  terminar,
} from '../../motor/comun';
import { conBollos } from '../../motor/bollos';
import { conCosas } from '../../motor/cosas';
import type { ConAire, Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';

export const PISO = { x: 6.6, z: 4.1 };
/** Escritorios en el medio, para dar vueltas alrededor: x, z y medio ancho y fondo. */
export const MUEBLES = [
  { x: -2.9, z: -0.9, mx: 0.95, mz: 0.5 },
  { x: 2.9, z: -0.9, mx: 0.95, mz: 0.5 },
  { x: 0, z: 1.3, mx: 1.1, mz: 0.5 },
] as const;
const VELOCIDAD = 4;
/** El que lo tiene corre más: si no, no alcanzaría a nadie. */
const APURO = 1.16;
export const PIQUE = { dura: 22, espera: 150, mas: 1.75 };
/** El empujón: hasta dónde llega, cuánto despide, cuánto tarda en recuperarse el otro y qué aire cuesta. */
export const EMPUJON = { alcance: 1.35, fuerza: 8, tropieza: 24, cuesta: 0.45 };
/** Recién pasado, no se lo pueden devolver. */
const DEVOLVER = 40;
/** Entre una explosión y el próximo bug. */
const RESPIRO = 80;
/** A partir de cuántos van dos bugs a la vez. */
const CON_DOS = 6;

export interface Programador extends Cuerpo, ConAire {
  /** Ticks tropezando después de un empujón: no maneja. */
  tropieza: number;
  /** Ticks desde que empujó, para la pose. */
  empuja: number;
  pique: number;
  espera: number;
  /** No se lo pueden pasar por este ratito. */
  aSalvo: number;
}
export interface Bicho {
  /** Quién lo tiene. */
  de: number;
  /** Ticks hasta que explota, y cuánto tenía al empezar. */
  mecha: number;
  largo: number;
}
export interface Bug extends Partida {
  gente: Programador[];
  bichos: Bicho[];
  respiro: number;
  /** Cuántas explosiones van: cada vez dura menos. */
  ronda: number;
}

function repartir(s: Bug): void {
  const quedan = siguen(s.gente);
  const cuantos = quedan.length >= CON_DOS ? 2 : 1;
  s.bichos = [];
  for (let k = 0; k < cuantos; k++) {
    const [de] = quedan.splice(Math.floor(sortear(s) * quedan.length), 1);
    // No se sabe cuándo explota: varía bastante.
    const largo = Math.round(entre(s, 8, 14) * TICKS * Math.max(0.6, 1 - s.ronda * 0.08));
    s.bichos.push({ de: de!, mecha: largo, largo });
    contar(s, { que: 'turno', quien: de! });
  }
}

function sacarDeMuebles(c: Cuerpo): void {
  for (const m of MUEBLES) {
    const [dx, dz] = [c.x - m.x, c.z - m.z];
    const [px, pz] = [m.mx + 0.36 - Math.abs(dx), m.mz + 0.36 - Math.abs(dz)];
    if (px <= 0 || pz <= 0) continue;
    if (px < pz) {
      c.x += px * (Math.sign(dx) || 1);
      c.vx = 0;
    } else {
      c.z += pz * (Math.sign(dz) || 1);
      c.vz = 0;
    }
  }
}

function avanzar(s: Bug, entradas: readonly Entrada[]): void {
  if (!empezarTick(s)) return;
  if (s.bichos.length === 0 && s.respiro-- <= 0) repartir(s);
  s.gente.forEach((c, i) => {
    if (c.afuera !== null) return;
    const e = entradas[i] ?? QUIETO;
    c.espera = Math.max(0, c.espera - 1);
    c.pique = Math.max(0, c.pique - 1);
    c.aSalvo = Math.max(0, c.aSalvo - 1);
    if (e.tocoA && c.espera === 0) {
      c.pique = PIQUE.dura;
      c.espera = PIQUE.espera;
      contar(s, { que: 'embiste', quien: i });
    }
    correr(c, false);
    c.tropieza = Math.max(0, c.tropieza - 1);
    c.empuja = Math.max(0, c.empuja - 1);
    if (e.tocoB && c.tropieza === 0 && c.empuja === 0) {
      const j = enfrente(s.gente, i, EMPUJON.alcance);
      if (j !== null && esforzarse(c, EMPUJON.cuesta)) {
        c.empuja = 16;
        despedir(c, s.gente[j]!, EMPUJON.fuerza);
        s.gente[j]!.tropieza = EMPUJON.tropieza;
        contar(s, { que: 'choque', quien: j, fuerza: 0.35 });
      }
    }
    const tiene = s.bichos.some((b) => b.de === i);
    const rapido = VELOCIDAD * (tiene ? APURO : 1) * (c.pique > 0 ? PIQUE.mas : 1);
    if (c.tropieza > 0) caminar(c, QUIETO, 0, 3);
    else caminar(c, e, rapido, 12);
    mover(c);
  });
  const tocados: [number, number][] = [];
  separar(s.gente, (i, j) => tocados.push([i, j]));
  // Rozarse alcanza, aunque vayan para el mismo lado.
  for (const b of s.bichos)
    for (const j of siguen(s.gente))
      if (j !== b.de && distancia(s.gente[b.de]!, s.gente[j]!) < 0.82) tocados.push([b.de, j]);
  for (const c of s.gente) {
    if (c.afuera !== null) continue;
    sacarDeMuebles(c);
    encerrar(c, PISO.x, PISO.z);
  }
  for (const b of s.bichos) {
    const con = tocados.find(([i, j]) => i === b.de || j === b.de);
    const otro = con && (con[0] === b.de ? con[1] : con[0]);
    // Uno que ya tiene el otro bug no puede con los dos.
    if (otro !== undefined && s.gente[otro]!.aSalvo === 0 && !s.bichos.some((o) => o.de === otro)) {
      s.gente[b.de]!.aSalvo = DEVOLVER;
      b.de = otro;
      contar(s, { que: 'pasa', quien: otro });
    }
    b.mecha--;
  }
  const explotan = s.bichos.filter((b) => b.mecha <= 0);
  if (explotan.length === 0) return;
  for (const b of explotan) {
    const c = s.gente[b.de]!;
    c.afuera = s.tick;
    contar(s, { que: 'explota', quien: b.de, x: c.x, z: c.z, fuerza: 1 });
  }
  s.bichos = s.bichos.filter((b) => b.mecha > 0);
  s.ronda++;
  s.respiro = RESPIRO;
  const quedan = siguen(s.gente).length;
  if (quedan <= 1) terminar(s, puestosPorCaida(s.gente));
}

function pilotear(s: Bug, i: number): Entrada {
  const yo = s.gente[i]!;
  if (yo.afuera !== null) return QUIETO;
  const otros = siguen(s.gente).filter((j) => j !== i);
  const mio = s.bichos.find((b) => b.de === i);
  const cerca = (lista: number[]) =>
    lista.sort((a, b) => distancia(yo, s.gente[a]!) - distancia(yo, s.gente[b]!))[0];
  if (mio) {
    const presa = cerca(otros.filter((j) => s.gente[j]!.aSalvo === 0));
    if (presa === undefined) return QUIETO;
    const p = s.gente[presa]!;
    const e = haciaPunto(yo, p.x + p.vx * 0.25, p.z + p.vz * 0.25);
    return { ...e, tocoA: distancia(yo, p) < 2.4 && capricho(s, i, 15) < 0.3 };
  }
  const peligro = cerca(s.bichos.map((b) => b.de));
  if (peligro === undefined || distancia(yo, s.gente[peligro]!) > 4.2)
    // Tranquilo, da vueltas.
    return haciaPunto(
      yo,
      (capricho(s, i, 90) - 0.5) * PISO.x * 1.6,
      (capricho(s, i + 50, 90) - 0.5) * PISO.z * 1.6,
      0.6,
    );
  const p = s.gente[peligro]!;
  // Se escapa para el otro lado, sin quedarse contra la pared.
  const lejos = distancia(yo, p) || 1;
  const x = yo.x + ((yo.x - p.x) / lejos) * 2 - (yo.x / PISO.x) * 1.7;
  const z = yo.z + ((yo.z - p.z) / lejos) * 2 - (yo.z / PISO.z) * 1.7;
  return {
    ...haciaPunto(yo, x, z),
    tocoA: lejos < 1.6 && capricho(s, i, 20) < 0.3,
    tocoB: lejos < 1.25 && capricho(s, i + 20, 12) < 0.12,
  };
}

const reglas: Mini<Bug> = {
  id: 'bug',
  nombre: 'El bug caliente',
  lema: 'Pasáselo a otro antes de que explote.',
  como: [
    'Palanca: correr',
    'PIQUE: un arranque corto',
    'EMPUJAR: se saca de encima al que te persigue. Cuesta aire',
    'Si tenés el bug, tocá a otro para pasárselo',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  mando: { palanca: true, a: 'Pique', b: 'Empujar' },
  crear: (n, semilla) => ({
    ...partida(semilla),
    gente: enRonda(n, 4.6, 3.1).map((c) => ({
      ...c,
      pique: 0,
      espera: 0,
      aSalvo: 0,
      tropieza: 0,
      empuja: 0,
      ...CON_AIRE,
    })),
    bichos: [],
    respiro: 0,
    ronda: 0,
  }),
  avanzar,
  pilotear,
  celular: (s, i) =>
    s.bichos.some((b) => b.de === i)
      ? { titulo: '¡Tenés el bug!', detalle: 'Pasáselo a otro' }
      : {},
};
export const bug: Mini<Bug> = conBollos(
  conCosas(reglas, (_, a, b) => {
    const [x, z] = [(a - 0.5) * PISO.x * 1.7, (b - 0.5) * PISO.z * 1.7];
    const tapado = MUEBLES.some(
      (m) => Math.abs(x - m.x) < m.mx + 0.5 && Math.abs(z - m.z) < m.mz + 0.5,
    );
    return tapado ? null : { x, z };
  }),
  PISO,
);
