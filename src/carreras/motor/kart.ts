/**
 * Cómo se mueve un kart: acelerar, doblar, saltar, derrapar con la barra del turbo, volar en las
 * rampas y rebotar contra las paredes. Cambia el kart en el lugar.
 */
import {
  ACELERACION,
  AFUERA,
  AJUSTE_DERRAPE,
  CON_LAG,
  DT,
  EMPANADAS_POR_GOLPE,
  EMPUJE_TURBO,
  FRENO,
  GIRO,
  GIRO_DERRAPE,
  GRAVEDAD,
  MAX_CADENA,
  MAX_TURBO,
  RADIO_PARED,
  REVERSA,
  ROCE,
  SALTITO,
  TICKS_CARGA,
  VEL_DERRAPE,
  VEL_MAX,
  VEL_POR_EMPANADA,
  ZONA_ROJA,
  ALTO_DE_TRUCO,
  ENTRE_FLECHAS,
  FLECHA_ANCHO,
  FLECHA_LARGO,
  NIVEL_MAXIMO,
  PARED_FUERTE,
  TICKS_DE_TRUCO,
  TURBO_CAIDA,
  TURBO_FLECHA,
  TURBO_TRUCO,
  VUELO_LARGO,
} from './constantes';
import { acotar, vueltaCorta } from './azar';
import { coseno, cuadrado, seno } from './cuentas';
import { alturaEn, distancia, puntoEn, ubicar } from './pista';
import { VOLANTE_SUELTO } from './tipos';
import type { Corredor, Kart, OrigenDeTurbo, Pista, Suceso, Volante } from './tipos';

export function crearKart(c: Corredor, n: number, pista: Pista, s: number, d: number): Kart {
  const p = puntoEn(pista, s, d);
  const desde5 = (v: number) => v - 5;
  return {
    id: c.id,
    n,
    humano: c.humano,
    x: p.x,
    y: p.y,
    z: p.z,
    rumbo: p.rumbo,
    vel: 0,
    vy: 0,
    enPiso: true,
    ex: 0,
    ez: 0,
    desvio: 0,
    avance: s,
    record: s,
    previoRecord: s,
    s: p.s,
    d,
    i: p.i,
    afuera: false,
    giro: 0,
    derrape: 0,
    carga: 0,
    cadena: 0,
    ahogado: false,
    turbo: 0,
    nivel: 0,
    rebufo: 0,
    flecha: 0,
    alto: 0,
    truco: 0,
    aire: 0,
    trompo: 0,
    intocable: 0,
    escudo: 0,
    lag: 0,
    calado: 0,
    previa: 0,
    poder: null,
    ruleta: 0,
    empanadas: 0,
    puesto: n + 1,
    llegada: null,
    fuera: null,
    desdeVuelta: 0,
    mejorVuelta: null,
    contramano: 0,
    // El rápido tiene más punta, el fuerte sale mejor y empuja, y el aguantador se repone antes.
    tope: 1 + desde5(c.stats.velocidad) * 0.007,
    arranque: 1 + desde5(c.stats.fuerza) * 0.045,
    masa: 1 + desde5(c.stats.fuerza) * 0.09,
    flojera: 1 - desde5(c.stats.aguante) * 0.05,
    antes: VOLANTE_SUELTO,
    cpu: { carril: 0, cambio: 0, conPoder: 0, punto: 0.8, trabado: 0, reversa: 0 },
    previo: { x: p.x, y: p.y, z: p.z, rumbo: p.rumbo, desvio: 0 },
  };
}

export function darTurbo(k: Kart, ticks: number, de: OrigenDeTurbo, sucesos: Suceso[]): void {
  k.nivel = k.turbo > 0 ? Math.min(NIVEL_MAXIMO, k.nivel + 1) : 1;
  k.turbo = Math.min(MAX_TURBO, k.turbo + Math.round(ticks));
  sucesos.push({ tipo: 'turbo', kart: k.n, de, cadena: k.cadena });
}

/** Sigue en la pista, aunque ya haya llegado y esté paseando. */
export const adentro = (k: Kart): boolean => k.fuera === null;
/** Todavía está corriendo. */
export const compite = (k: Kart): boolean => k.fuera === null && k.llegada === null;

/** Tick en el que terminó, por llegar o porque lo eliminaron. */
export const finDe = (k: Kart): number | null => k.llegada ?? k.fuera;

function perderTurbo(k: Kart): void {
  k.turbo = 0;
  k.nivel = 0;
}

function soltarDerrape(k: Kart): void {
  k.derrape = 0;
  k.carga = 0;
  k.cadena = 0;
  k.ahogado = false;
}

/** Lo que pide el piloto, si está en condiciones de manejar. */
function pedido(k: Kart, v: Volante): Volante {
  return k.trompo > 0 ? VOLANTE_SUELTO : k.calado > 0 ? { ...v, acelera: false } : v;
}

/** Barra del derrape: se llena sola y en la zona roja da turbo, hasta tres seguidos. */
function derrapar(k: Kart, v: Volante, sucesos: Suceso[]): void {
  const tocoTurbo = v.turbo && !k.antes.turbo;
  if (!v.derrapa || k.vel < VEL_DERRAPE * 0.8) {
    // Soltar en rojo también vale: así sale sin apretar otra cosa.
    if (k.carga >= ZONA_ROJA) premiar(k, sucesos);
    soltarDerrape(k);
    return;
  }
  if (k.ahogado) return;
  // Cerrando la curva carga más rápido que abriéndola.
  k.carga += (1 + 0.25 * v.giro * k.derrape) / TICKS_CARGA;
  if (tocoTurbo) {
    if (k.carga >= ZONA_ROJA) premiar(k, sucesos);
    k.carga = 0;
    if (k.cadena >= MAX_CADENA) k.ahogado = true;
  } else if (k.carga >= 1) {
    k.carga = 0;
    k.ahogado = true;
    sucesos.push({ tipo: 'ahogado', kart: k.n });
  }
}

function premiar(k: Kart, sucesos: Suceso[]): void {
  const justo = (k.carga - ZONA_ROJA) / (1 - ZONA_ROJA);
  k.cadena += 1;
  darTurbo(k, 34 + 32 * justo + 6 * k.cadena, 'derrape', sucesos);
}

/** Cuánto puede correr ahora mismo. `ayuda` es para la CPU: la dificultad y no quedar muy lejos. */
export function topeDe(k: Kart, ayuda = 1): number {
  let tope = (VEL_MAX * k.tope + k.empanadas * VEL_POR_EMPANADA) * ayuda;
  if (k.turbo > 0) tope *= EMPUJE_TURBO[k.nivel] ?? 1;
  else if (k.afuera && k.enPiso) tope *= AFUERA;
  if (k.lag > 0) tope *= CON_LAG;
  return tope;
}

export function moverKart(
  k: Kart,
  crudo: Volante,
  pista: Pista,
  sucesos: Suceso[],
  ayuda = 1,
): void {
  const v = pedido(k, crudo);
  k.previo = { x: k.x, y: k.y, z: k.z, rumbo: k.rumbo, desvio: k.desvio };
  for (const reloj of [
    'turbo',
    'trompo',
    'intocable',
    'escudo',
    'lag',
    'calado',
    'flecha',
  ] as const)
    if (k[reloj] > 0) k[reloj] -= 1;
  if (k.turbo === 0) k.nivel = 0;

  // --- Velocidad ---
  const tope = topeDe(k, ayuda) * (1 - 0.05 * Math.abs(v.giro) * (k.derrape ? 0.4 : 1));
  if (k.enPiso) {
    if (v.frena && !v.acelera) {
      perderTurbo(k);
      k.vel = k.vel > 0 ? Math.max(0, k.vel - FRENO * DT) : Math.max(-REVERSA, k.vel - 12 * DT);
    } else if ((v.acelera || k.turbo > 0) && k.vel <= tope) {
      const falta = 1 - 0.72 * cuadrado(Math.max(0, k.vel) / tope);
      const fuerza = k.turbo > 0 ? 42 : ACELERACION * k.arranque * falta;
      k.vel = Math.min(tope, k.vel + fuerza * DT);
      // Los dos pedales juntos: frena sin parar, para cerrar una curva.
      if (v.frena) k.vel = Math.max(0, k.vel - FRENO * 0.8 * DT);
    } else {
      const roce = k.vel > tope ? 15 : ROCE;
      const piso = v.acelera ? tope : 0;
      k.vel = k.vel > 0 ? Math.max(Math.min(k.vel, piso), k.vel - roce * DT) : k.vel + roce * DT;
      if (!v.acelera && Math.abs(k.vel) < 0.12) k.vel = 0;
    }
  }

  // --- Dirección ---
  k.giro += (v.giro - k.giro) * 0.28;
  if (k.derrape && k.enPiso) derrapar(k, v, sucesos);
  const agarre = Math.min(1, Math.abs(k.vel) / 7) * (k.enPiso ? 1 : 0.4) * Math.sign(k.vel);
  const dobla = k.derrape
    ? k.derrape * GIRO_DERRAPE + k.giro * AJUSTE_DERRAPE
    : k.giro * GIRO * (1 - 0.18 * Math.min(1, Math.max(0, k.vel) / VEL_MAX));
  k.rumbo = vueltaCorta(k.rumbo + dobla * agarre * DT);
  const cruce = k.derrape ? k.derrape * 0.48 + k.giro * 0.16 : k.giro * 0.09 * agarre;
  k.desvio += (cruce - k.desvio) * 0.16;

  // --- Salto ---
  if (v.derrapa && !k.antes.derrapa && k.enPiso && !k.derrape) {
    k.vy = Math.max(0, k.vy) + SALTITO;
    k.enPiso = false;
    k.aire = 0;
    sucesos.push({ tipo: 'salto', kart: k.n });
  } else if (v.derrapa && !k.antes.derrapa && k.alto > ALTO_DE_TRUCO && !k.truco && !k.trompo) {
    k.truco = 1;
    sucesos.push({ tipo: 'truco', kart: k.n });
  } else if (k.truco) k.truco += 1;

  // --- Avanzar ---
  const antesDe = { s: k.s, y: k.y };
  k.x += (seno(k.rumbo) * k.vel + k.ex) * DT;
  k.z += (coseno(k.rumbo) * k.vel + k.ez) * DT;
  k.ex *= 0.9;
  k.ez *= 0.9;
  let lugar = ubicar(pista, k.x, k.z, k.i);
  const { muestra } = lugar;
  const borde = (lugar.d > 0 ? muestra.izq : muestra.der) + muestra.mitad - RADIO_PARED;
  if (Math.abs(lugar.d) > borde) {
    chocarPared(k, lugar.d, lugar.d - Math.sign(lugar.d) * borde, lugar.rumbo, sucesos);
    lugar = ubicar(pista, k.x, k.z, lugar.i);
  }
  k.i = lugar.i;
  k.s = lugar.s;
  k.d = lugar.d;
  k.avance += distancia(pista, antesDe.s, k.s);
  k.record = Math.max(k.record, k.avance);
  k.afuera = Math.abs(k.d) > lugar.muestra.mitad + 0.2;

  // --- Altura ---
  const piso = alturaEn(pista, k.s, k.d);
  if (k.enPiso) {
    const cae = k.vy - GRAVEDAD * DT;
    const vuela = k.y + cae * DT;
    if (piso < vuela - 0.015) {
      k.enPiso = false;
      k.aire = 0;
      k.vy = cae;
      k.y = vuela;
    } else {
      k.vy = acotar((piso - k.y) / DT, -9, 8);
      k.y = piso;
    }
  } else {
    k.aire += 1;
    k.vy -= GRAVEDAD * DT;
    k.y += k.vy * DT;
    if (k.y <= piso) aterrizar(k, v, piso, sucesos);
  }
  k.alto = k.y - piso;
  if (k.enPiso && k.flecha === 0 && k.trompo === 0 && pisaFlecha(pista, k)) {
    k.flecha = ENTRE_FLECHAS;
    darTurbo(k, TURBO_FLECHA, 'flecha', sucesos);
  }

  const alReves = coseno(k.rumbo - lugar.rumbo) * k.vel < -2;
  k.contramano = alReves ? k.contramano + 1 : 0;
  k.antes = crudo;
}

function pisaFlecha(pista: Pista, k: Kart): boolean {
  for (const f of pista.flechas) {
    const hecho = distancia(pista, f.s, k.s);
    if (hecho >= 0 && hecho <= FLECHA_LARGO && Math.abs(k.d - f.d) < FLECHA_ANCHO) return true;
  }
  return false;
}

function aterrizar(k: Kart, v: Volante, piso: number, sucesos: Suceso[]): void {
  k.y = piso;
  k.vy = 0;
  k.enPiso = true;
  sucesos.push({ tipo: 'aterriza', kart: k.n, aire: k.aire });
  // Los vuelos largos (no el saltito) devuelven un turbo; con un truco terminado, uno grande.
  if (k.aire > VUELO_LARGO && k.trompo === 0) {
    if (k.truco > TICKS_DE_TRUCO) darTurbo(k, TURBO_TRUCO, 'truco', sucesos);
    else darTurbo(k, TURBO_CAIDA, 'salto', sucesos);
  }
  k.truco = 0;
  if (v.derrapa && Math.abs(v.giro) > 0.3 && k.vel > VEL_DERRAPE && !k.derrape) {
    soltarDerrape(k);
    k.derrape = v.giro > 0 ? 1 : -1;
  }
}

/** Lo devuelve a la pista y lo endereza de a poco: rozar cuesta casi nada y de frente, bastante. */
function chocarPared(
  k: Kart,
  d: number,
  sobra: number,
  rumboPista: number,
  sucesos: Suceso[],
): void {
  const lado = Math.sign(d);
  // Hacia afuera del lado del choque.
  const [nx, nz] = [coseno(rumboPista) * lado, -seno(rumboPista) * lado];
  k.x -= nx * Math.abs(sobra);
  k.z -= nz * Math.abs(sobra);
  const haciaAfuera = (seno(k.rumbo) * nx + coseno(k.rumbo) * nz) * Math.sign(k.vel || 1);
  if (haciaAfuera <= 0) return;
  const deFrente = coseno(k.rumbo - rumboPista) >= 0 ? rumboPista : rumboPista + Math.PI;
  const torcido = vueltaCorta(k.rumbo - deFrente);
  k.rumbo = vueltaCorta(k.rumbo - torcido * 0.32);
  const fuerza = haciaAfuera * Math.min(1, Math.abs(k.vel) / VEL_MAX);
  k.vel *= 1 - 0.2 * haciaAfuera * haciaAfuera - 0.012;
  if (fuerza > 0.3) {
    k.ex = -nx * 5 * fuerza;
    k.ez = -nz * 5 * fuerza;
    if (fuerza > PARED_FUERTE) {
      soltarDerrape(k);
      perderTurbo(k);
    }
    sucesos.push({ tipo: 'pared', kart: k.n, fuerza });
  }
}

/** Le pegan: sale en trompo y pierde empanadas. `false` si lo salvó el firewall o recién le pegaron. */
export function golpear(k: Kart, sucesos: Suceso[], suave = false): boolean {
  if (k.intocable > 0) return false;
  if (k.escudo > 0) {
    k.escudo = 0;
    k.intocable = 45;
    sucesos.push({ tipo: 'escudo', kart: k.n });
    return false;
  }
  k.trompo = Math.round((suave ? 52 : 72) * k.flojera);
  k.intocable = k.trompo + 80;
  k.vel *= suave ? 0.45 : 0.22;
  perderTurbo(k);
  soltarDerrape(k);
  k.rebufo = 0;
  k.truco = 0;
  k.empanadas = Math.max(0, k.empanadas - EMPANADAS_POR_GOLPE);
  if (!suave) {
    k.vy = 5.5;
    k.enPiso = false;
    k.aire = 0;
  }
  return true;
}
