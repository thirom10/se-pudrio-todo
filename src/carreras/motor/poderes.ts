/**
 * Los poderes de las cajas: cuál toca según el puesto y qué hace cada uno. Con las diez empanadas
 * salen recargados.
 */
import { DT, MAX_EMPANADAS, RADIO_KART, TICKS } from './constantes';
import { acotar, sortear, vueltaCorta } from './azar';
import { coseno, cuadrado, seno } from './cuentas';
import { adentro, compite, darTurbo, golpear } from './kart';
import { alturaEn, distancia, puntoEn, ubicar } from './pista';
import type { Carrera, Charco, Kart, Poder, Tiro } from './tipos';

export const PODERES: Readonly<
  Record<Poder, { nombre: string; detalle: string; recargado: string }>
> = {
  hotfix: {
    nombre: 'Hotfix',
    detalle: 'Un turbo directo a producción',
    recargado: 'Dura el doble',
  },
  bug: {
    nombre: 'Bug',
    detalle: 'Persigue al que va adelante hasta encontrarlo',
    recargado: 'Va más rápido',
  },
  barril: {
    nombre: 'Barril',
    detalle: 'Rueda derecho y rebota en las paredes',
    recargado: 'Salen tres',
  },
  charco: {
    nombre: 'Birra derramada',
    detalle: 'Queda en el piso: el que la pisa, patina',
    recargado: 'Quedan tres',
  },
  firewall: {
    nombre: 'Firewall',
    detalle: 'Frena el próximo golpe',
    recargado: 'Dura más y da turbo',
  },
  lag: {
    nombre: 'Lag',
    detalle: 'A todos los demás se les cae la conexión',
    recargado: 'Dura más',
  },
};

/** Peso de cada poder para el que va primero, en el medio y último. */
const PESOS: Readonly<Record<Poder, readonly [number, number, number]>> = {
  charco: [5, 2, 0],
  firewall: [4, 2, 1],
  barril: [2, 3, 1],
  hotfix: [1, 3, 5],
  bug: [0, 3, 3],
  lag: [0, 0.3, 2],
};

/** `lugar` va de 0 (primero) a 1 (último). */
export function pesoDe(poder: Poder, lugar: number): number {
  const [a, b, c] = PESOS[poder];
  return lugar < 0.5 ? a + (b - a) * lugar * 2 : b + (c - b) * (lugar - 0.5) * 2;
}

export function sortearPoder(c: Carrera, k: Kart): Poder {
  const lugar = c.karts.length > 1 ? (k.puesto - 1) / (c.karts.length - 1) : 0;
  const todos = Object.keys(PESOS) as Poder[];
  const total = todos.reduce((t, p) => t + pesoDe(p, lugar), 0);
  let r = sortear(c) * total;
  for (const p of todos) if ((r -= pesoDe(p, lugar)) < 0) return p;
  return 'hotfix';
}

export function usarPoder(c: Carrera, k: Kart, atras = false): void {
  const { poder } = k;
  if (!poder) return;
  k.poder = null;
  const lleno = k.empanadas >= MAX_EMPANADAS;
  c.sucesos.push({ tipo: 'usa', kart: k.n, poder });
  switch (poder) {
    case 'hotfix':
      darTurbo(k, lleno ? 170 : 85, 'poder', c.sucesos);
      break;
    case 'bug':
      tirar(c, k, 'bug', 0, lleno ? 46 : 38);
      break;
    case 'barril':
      for (const a of lleno ? [-0.13, 0, 0.13] : [0])
        tirar(c, k, 'barril', atras ? Math.PI + a : a, atras ? VEL_DE_ATRAS : 40);
      break;
    case 'charco':
      for (const lado of lleno ? [-2.6, 0, 2.6] : [0]) derramar(c, k, lado);
      break;
    case 'firewall':
      k.escudo = TICKS * (lleno ? 14 : 8);
      if (lleno) darTurbo(k, 60, 'poder', c.sucesos);
      break;
    case 'lag':
      for (const otro of c.karts)
        if (otro !== k && compite(otro)) {
          if (otro.escudo > 0) golpear(otro, c.sucesos);
          else otro.lag = Math.max(otro.lag, TICKS * (lleno ? 5 : 3.5));
        }
      break;
  }
}

/** El que va justo adelante, si no terminó. */
export function elDeAdelante(c: Carrera, k: Kart): Kart | null {
  const otro = c.karts[c.orden[k.puesto - 2] ?? -1];
  return otro && compite(otro) ? otro : null;
}

/** El barril para atrás va más lento: queda rodando en el camino de los que vienen. */
const VEL_DE_ATRAS = 14;

function tirar(c: Carrera, k: Kart, tipo: Tiro['tipo'], angulo: number, vel: number): void {
  const rumbo = vueltaCorta(k.rumbo + angulo);
  const lugar = ubicar(c.pista, k.x + seno(rumbo) * 2.4, k.z + coseno(rumbo) * 2.4, k.i);
  c.tiros.push({
    id: ++c.correlativo,
    tipo,
    duenio: k.n,
    blanco: tipo === 'bug' ? (elDeAdelante(c, k)?.n ?? null) : null,
    x: k.x + seno(rumbo) * 2.4,
    z: k.z + coseno(rumbo) * 2.4,
    y: k.y,
    rumbo,
    vel: vel === VEL_DE_ATRAS ? vel : Math.max(vel, k.vel + 8),
    s: lugar.s,
    d: lugar.d,
    i: lugar.i,
    hecho: 0,
    vida: TICKS * (tipo === 'bug' ? 12 : 5),
  });
}

/** Charcos que puede haber a la vez: el más viejo se seca. */
const MAX_CHARCOS = 14;

function derramar(c: Carrera, k: Kart, lado: number): void {
  const m = c.pista.muestras[k.i]!;
  const d = acotar(k.d + lado, -m.mitad - m.der + 1, m.mitad + m.izq - 1);
  const p = puntoEn(c.pista, k.s - 2.6, d);
  c.charcos.push({
    id: ++c.correlativo,
    duenio: k.n,
    x: p.x,
    y: p.y,
    z: p.z,
    s: p.s,
    d,
    vida: TICKS * 40,
    seguro: 50,
  });
  if (c.charcos.length > MAX_CHARCOS) c.charcos.shift();
}

const RADIO_TIRO = 0.75;
const RADIO_CHARCO = 1.15;

function toca(k: Kart, o: { x: number; y: number; z: number }, radio: number, alto: number) {
  return cuadrado(k.x - o.x) + cuadrado(k.z - o.z) < radio * radio && Math.abs(k.y - o.y) < alto;
}

export function moverTiros(c: Carrera): void {
  frenarTiros(c);
  c.tiros = c.tiros.filter((t) => {
    t.vida -= 1;
    if (t.vida <= 0) return false;
    if (t.tipo === 'bug') seguirPista(c, t);
    else rodar(c, t);
    t.hecho += t.vel * DT;
    for (const k of c.karts) {
      if (!adentro(k)) continue;
      if (k.n === t.duenio && (t.tipo === 'bug' || t.hecho < 12)) continue;
      if (!toca(k, t, RADIO_KART + RADIO_TIRO, 1.6)) continue;
      if (k.intocable > 0) continue;
      if (golpear(k, c.sucesos))
        c.sucesos.push({ tipo: 'golpe', kart: k.n, autor: t.duenio, con: t.tipo });
      return false;
    }
    return true;
  });
}

const RADIO_DE_FRENADO = 1.9;

/** Un barril o la birra en el camino frenan al tiro que venga: es la forma de defenderse. */
function frenarTiros(c: Carrera): void {
  const gastados = new Set<number>();
  const cerca = (a: { x: number; y: number; z: number }, b: Tiro) =>
    cuadrado(a.x - b.x) + cuadrado(a.z - b.z) < cuadrado(RADIO_DE_FRENADO) &&
    Math.abs(a.y - b.y) < 1.6;
  for (const t of c.tiros) {
    if (gastados.has(t.id)) continue;
    const otro = c.tiros.find(
      (o) => o.tipo === 'barril' && o.duenio !== t.duenio && !gastados.has(o.id) && cerca(o, t),
    );
    const charco = otro
      ? undefined
      : c.charcos.find((o) => o.duenio !== t.duenio && !gastados.has(o.id) && cerca(o, t));
    const freno = otro ?? charco;
    if (!freno) continue;
    gastados.add(t.id).add(freno.id);
    c.sucesos.push({
      tipo: 'frenado',
      autor: freno.duenio,
      de: t.duenio,
      con: otro ? 'barril' : 'charco',
      x: t.x,
      y: t.y,
      z: t.z,
    });
  }
  if (!gastados.size) return;
  c.tiros = c.tiros.filter((t) => !gastados.has(t.id));
  c.charcos = c.charcos.filter((o) => !gastados.has(o.id));
}

/** El bug corre por la pista y se le va encima al blanco cuando lo tiene cerca. */
function seguirPista(c: Carrera, t: Tiro): void {
  const quien = t.blanco === null ? undefined : c.karts[t.blanco];
  // Si lo eliminaron, sigue de largo.
  const blanco = quien && adentro(quien) ? quien : null;
  const falta = blanco ? distancia(c.pista, t.s, blanco.s) : Infinity;
  const m = c.pista.muestras[t.i]!;
  const quiere = blanco && falta > -4 && falta < 45 ? blanco.d : m.linea;
  t.d += acotar(quiere - t.d, -11 * DT, 11 * DT);
  // Nunca lo pasa de largo.
  const paso = blanco && falta > 0 ? Math.min(t.vel * DT, falta + 0.2) : t.vel * DT;
  const p = puntoEn(c.pista, t.s + paso, t.d);
  Object.assign(t, { x: p.x, y: p.y, z: p.z, s: p.s, i: p.i, rumbo: p.rumbo });
}

function rodar(c: Carrera, t: Tiro): void {
  t.x += seno(t.rumbo) * t.vel * DT;
  t.z += coseno(t.rumbo) * t.vel * DT;
  const lugar = ubicar(c.pista, t.x, t.z, t.i);
  const { mitad, izq, der } = lugar.muestra;
  const borde = mitad + (lugar.d > 0 ? izq : der) - RADIO_TIRO;
  if (Math.abs(lugar.d) > borde) {
    const p = puntoEn(c.pista, lugar.s, Math.sign(lugar.d) * borde);
    t.x = p.x;
    t.z = p.z;
    // Rebota como una bola de billar.
    t.rumbo = vueltaCorta(2 * lugar.rumbo - t.rumbo);
  }
  t.s = lugar.s;
  t.d = lugar.d;
  t.i = lugar.i;
  t.y = alturaEn(c.pista, t.s, t.d);
}

export function mojar(c: Carrera): void {
  c.charcos = c.charcos.filter((o: Charco) => {
    o.vida -= 1;
    if (o.seguro > 0) o.seguro -= 1;
    if (o.vida <= 0) return false;
    for (const k of c.karts) {
      if (!adentro(k) || !k.enPiso || (k.n === o.duenio && o.seguro > 0)) continue;
      if (!toca(k, o, RADIO_CHARCO + 0.35, 0.6) || k.intocable > 0) continue;
      if (golpear(k, c.sucesos, true))
        c.sucesos.push({ tipo: 'golpe', kart: k.n, autor: o.duenio, con: 'charco' });
      return false;
    }
    return true;
  });
}
