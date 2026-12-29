/**
 * La carrera entera, tick a tick (1/60 s). `avanzarCarrera` cambia el estado en el lugar, para no
 * crear basura en cada cuadro; con la misma semilla y los mismos volantes da siempre lo mismo.
 */
import {
  LARGADA_JUSTA,
  LARGADA_PASADA,
  MAX_EMPANADAS,
  RADIO_KART,
  REBUFO_ANCHO,
  REBUFO_DESDE,
  REBUFO_HASTA,
  REBUFO_VEL,
  TICKS,
  TICKS_LARGADA,
  TICKS_REBUFO,
  TICKS_RULETA,
  TURBO_REBUFO,
  VUELVE_CAJA,
  VUELVE_EMPANADA,
} from './constantes';
import { acotar } from './azar';
import { coseno, cuadrado, hipotenusa, seno } from './cuentas';
import { MANEJO, manejar } from './cpu';
import { adentro, compite, crearKart, darTurbo, moverKart } from './kart';
import { distancia } from './pista';
import { mojar, moverTiros, sortearPoder, usarPoder } from './poderes';
import type { Carrera, Corredor, Dificultad, Kart, Modo, Pista, Volante } from './tipos';
import { VOLANTE_SUELTO } from './tipos';

export interface Opciones {
  vueltas?: number;
  dificultad?: Dificultad;
  semilla?: number;
  modo?: Modo;
}

/** `corredores` va en el orden de la grilla: el primero larga adelante. */
export function crearCarrera(
  pista: Pista,
  corredores: readonly Corredor[],
  { vueltas = 3, dificultad = 'normal', semilla = 1, modo = 'carrera' }: Opciones = {},
): Carrera {
  const karts = corredores.map((c, n) =>
    // De a dos por fila y corridos, con la fila de la derecha un poco más atrás.
    crearKart(c, n, pista, -5 - n * 3.4, n % 2 ? -2.3 : 2.3),
  );
  return {
    tick: 0,
    fase: 'largada',
    pista,
    // Se va uno por vuelta, hasta que queda el que gana.
    vueltas: modo === 'eliminacion' ? Math.max(1, corredores.length - 1) : vueltas,
    dificultad,
    modo,
    corte: 1,
    karts,
    orden: karts.map((k) => k.n),
    // Contra el reloj no hay poderes: la vuelta sale del manejo.
    cajas: modo === 'contrarreloj' ? [] : pista.cajas.map((c) => ({ ...c, vuelve: 0 })),
    empanadas: pista.empanadas.map((e) => ({ ...e, vuelve: 0 })),
    tiros: [],
    charcos: [],
    sucesos: [],
    azar: semilla,
    correlativo: 0,
  };
}

/** En qué vuelta va, de 1 a `vueltas`. */
export const vueltaDe = (c: Pick<Carrera, 'pista' | 'vueltas'>, k: Kart): number =>
  acotar(Math.floor(k.record / c.pista.largo) + 1, 1, c.vueltas);

/** Ticks desde el verde. */
export const relojDe = (c: Pick<Carrera, 'tick'>): number => Math.max(0, c.tick - TICKS_LARGADA);

/**
 * El de cada kart manejado por una persona, por índice; a los demás los lleva la CPU. Con `'cpu'` también
 * al de una persona: online, al que se le cortó.
 */
export type Volantes = Readonly<Record<number, Volante | 'cpu' | undefined>>;

const deLaPersona = (volantes: Volantes, k: Kart): Volante => {
  const v = volantes[k.n];
  return v === undefined || v === 'cpu' ? VOLANTE_SUELTO : v;
};

export function avanzarCarrera(c: Carrera, volantes: Volantes): void {
  c.tick += 1;
  c.sucesos = [];
  if (c.fase === 'largada') return largar(c, volantes);

  for (const k of c.karts) {
    if (!adentro(k)) continue;
    // El que ya llegó sigue solo, paseando.
    const propio = k.humano && k.llegada === null && volantes[k.n] !== 'cpu';
    const v = propio ? deLaPersona(volantes, k) : manejar(c, k);
    const apretoPoder = v.poder && !k.antes.poder;
    moverKart(k, v, c.pista, c.sucesos, propio ? 1 : ayudaDe(c, k));
    if (apretoPoder && k.trompo === 0 && k.llegada === null) usarPoder(c, k, v.atras);
  }
  for (const k of c.karts) rebufar(c, k);
  chocarEntreEllos(c);
  juntar(c);
  moverTiros(c);
  mojar(c);
  for (const k of c.karts) if (adentro(k)) contarVuelta(c, k);
  ordenar(c);
  if (c.modo === 'eliminacion') eliminar(c);
}

function largar(c: Carrera, volantes: Volantes): void {
  const falta = TICKS_LARGADA - c.tick;
  for (const luz of [1, 2, 3] as const)
    if (falta === (4 - luz) * 60) c.sucesos.push({ tipo: 'semaforo', luz });
  for (const k of c.karts) {
    const v = k.humano ? deLaPersona(volantes, k) : VOLANTE_SUELTO;
    k.previa = v.acelera ? k.previa + 1 : 0;
    k.antes = v;
    k.previo = { x: k.x, y: k.y, z: k.z, rumbo: k.rumbo, desvio: 0 };
  }
  if (falta > 0) return;
  c.fase = 'carrera';
  c.sucesos.push({ tipo: 'verde' });
  for (const k of c.karts) {
    k.desdeVuelta = c.tick;
    if (k.previa >= LARGADA_JUSTA[0] && k.previa <= LARGADA_JUSTA[1])
      darTurbo(k, 70, 'largada', c.sucesos);
    else if (k.previa > LARGADA_PASADA) {
      k.calado = 45;
      c.sucesos.push({ tipo: 'ahogado', kart: k.n });
    }
  }
}

/** La CPU corre según la dificultad, y afloja o aprieta un poco para no perderse de vista. */
function ayudaDe(c: Carrera, k: Kart): number {
  const base = MANEJO[c.dificultad].tope;
  const personas = c.karts.filter((o) => o.humano && compite(o));
  if (k.humano || personas.length === 0) return base;
  const adelanto = k.avance - Math.max(...personas.map((o) => o.avance));
  return base * (1 - acotar((adelanto - 15) / 900, -0.045, 0.07));
}

/** Pegado atrás de otro se corta el viento: a la larga sale un empujón. */
function rebufar(c: Carrera, k: Kart): void {
  const puede = compite(k) && k.enPiso && k.trompo === 0 && !k.afuera && k.vel > REBUFO_VEL;
  const tapado =
    puede &&
    c.karts.some((o) => {
      if (o === k || !adentro(o) || o.vel < REBUFO_VEL || Math.abs(o.d - k.d) > REBUFO_ANCHO)
        return false;
      const lejos = distancia(c.pista, k.s, o.s);
      return lejos > REBUFO_DESDE && lejos < REBUFO_HASTA;
    });
  // Correrse un instante no lo pierde todo.
  k.rebufo = tapado ? k.rebufo + 1 : Math.max(0, k.rebufo - 3);
  if (k.rebufo < TICKS_REBUFO) return;
  k.rebufo = 0;
  darTurbo(k, TURBO_REBUFO, 'rebufo', c.sucesos);
}

function chocarEntreEllos(c: Carrera): void {
  for (let i = 0; i < c.karts.length; i++)
    for (let j = i + 1; j < c.karts.length; j++) {
      const [a, b] = [c.karts[i]!, c.karts[j]!];
      if (!adentro(a) || !adentro(b)) continue;
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const lejos = hipotenusa(dx, dz);
      if (lejos >= RADIO_KART * 2 || lejos < 1e-6 || Math.abs(a.y - b.y) > 1.2) continue;
      const [nx, nz] = [dx / lejos, dz / lejos];
      const encima = RADIO_KART * 2 - lejos;
      const parteA = b.masa / (a.masa + b.masa);
      // Se separan enseguida y se llevan un empujón, más fuerte cuanto más liviano.
      a.x -= nx * encima * parteA;
      a.z -= nz * encima * parteA;
      b.x += nx * encima * (1 - parteA);
      b.z += nz * encima * (1 - parteA);
      const va = (k: Kart) => seno(k.rumbo) * k.vel * nx + coseno(k.rumbo) * k.vel * nz;
      const choque = va(a) - va(b);
      if (choque <= 0.5) continue;
      const fuerza = Math.min(6, 1 + choque * 0.5);
      a.ex -= nx * fuerza * parteA;
      a.ez -= nz * fuerza * parteA;
      b.ex += nx * fuerza * (1 - parteA);
      b.ez += nz * fuerza * (1 - parteA);
      if (choque > 1.5) c.sucesos.push({ tipo: 'choque', kart: a.n, otro: b.n });
    }
}

function juntar(c: Carrera): void {
  for (const k of c.karts) {
    if (!adentro(k)) continue;
    if (k.ruleta > 0 && --k.ruleta === 0) {
      k.poder = sortearPoder(c, k);
      c.sucesos.push({ tipo: 'poder', kart: k.n, poder: k.poder });
    }
    const cerca = (o: { x: number; y: number; z: number }, r: number) =>
      cuadrado(k.x - o.x) + cuadrado(k.z - o.z) < r * r && Math.abs(k.y - o.y) < 1.8;
    for (const o of c.cajas)
      if (o.vuelve <= c.tick && cerca(o, 1.55)) {
        o.vuelve = c.tick + VUELVE_CAJA;
        c.sucesos.push({ tipo: 'caja', kart: k.n, x: o.x, y: o.y, z: o.z });
        if (!k.poder && k.ruleta === 0) k.ruleta = TICKS_RULETA;
      }
    if (k.empanadas >= MAX_EMPANADAS) continue;
    for (const o of c.empanadas)
      if (o.vuelve <= c.tick && k.empanadas < MAX_EMPANADAS && cerca(o, 1.4)) {
        o.vuelve = c.tick + VUELVE_EMPANADA;
        k.empanadas += 1;
        c.sucesos.push({ tipo: 'empanada', kart: k.n });
      }
  }
}

function contarVuelta(c: Carrera, k: Kart): void {
  const { largo } = c.pista;
  if (k.llegada !== null) return;
  // Se cuenta con lo más lejos que llegó: retroceder y volver a cruzar la línea no suma otra.
  const antes = Math.floor(k.previoRecord / largo);
  const ahora = Math.floor(k.record / largo);
  k.previoRecord = k.record;
  if (ahora <= antes || ahora < 1) return;
  const ticks = c.tick - k.desdeVuelta;
  const mejor = k.mejorVuelta === null || ticks < k.mejorVuelta;
  if (mejor) k.mejorVuelta = ticks;
  k.desdeVuelta = c.tick;
  c.sucesos.push({ tipo: 'vuelta', kart: k.n, vuelta: ahora, ticks, mejor });
  if (ahora < c.vueltas) return;
  k.llegada = c.tick;
  k.poder = null;
  k.ruleta = 0;
  c.sucesos.push({
    tipo: 'llegada',
    kart: k.n,
    puesto: c.karts.filter((o) => o.llegada !== null).length,
  });
}

/** Cuando todos menos uno pasaron la vuelta que toca, ese queda afuera. */
function eliminar(c: Carrera): void {
  for (;;) {
    const quedan = c.orden.map((n) => c.karts[n]!).filter(adentro);
    if (quedan.length < 2) return;
    const pasaron = quedan.filter((k) => k.record >= c.corte * c.pista.largo).length;
    if (pasaron < quedan.length - 1) return;
    const k = quedan.at(-1)!;
    c.corte += 1;
    k.fuera = c.tick;
    k.poder = null;
    k.ruleta = 0;
    k.turbo = 0;
    k.nivel = 0;
    c.sucesos.push({ tipo: 'eliminado', kart: k.n, quedan: quedan.length - 1 });
  }
}

function ordenar(c: Carrera): void {
  c.orden.sort((i, j) => {
    const [a, b] = [c.karts[i]!, c.karts[j]!];
    // Los eliminados van al fondo: el último en salir, más arriba.
    if (a.fuera !== null || b.fuera !== null)
      return (b.fuera ?? Infinity) - (a.fuera ?? Infinity) || b.avance - a.avance;
    if (a.llegada !== null || b.llegada !== null)
      return (a.llegada ?? Infinity) - (b.llegada ?? Infinity) || b.avance - a.avance;
    return b.avance - a.avance || a.n - b.n;
  });
  c.orden.forEach((n, i) => {
    c.karts[n]!.puesto = i + 1;
  });
}

/** Todos los que faltan llegaron o ya no hace falta esperarlos. */
export const terminaronLasPersonas = (c: Carrera): boolean =>
  c.karts.every((k) => !k.humano || !compite(k));

/** Segundos de una cantidad de ticks, como `1:23.45`. */
export function formatoTiempo(ticks: number): string {
  const centesimas = Math.round((ticks / TICKS) * 100);
  const minutos = Math.floor(centesimas / 6000);
  const resto = (centesimas % 6000) / 100;
  return `${minutos}:${resto.toFixed(2).padStart(5, '0')}`;
}
