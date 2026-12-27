/** El piloto automático: maneja con los mismos volantes que una persona, sin trampas de física. */
import {
  ALTO_DE_TRUCO,
  AJUSTE_DERRAPE,
  GIRO_DERRAPE,
  TICKS,
  VEL_DERRAPE,
  ZONA_ROJA,
} from './constantes';
import { acotar, sortear, vueltaCorta } from './azar';
import { angulo } from './cuentas';
import { distancia, muestraEn, puntoEn } from './pista';
import { compite } from './kart';
import { elDeAdelante } from './poderes';
import type { Carrera, Dificultad, Kart, Poder, Volante } from './tipos';

interface Manejo {
  /** Tope de velocidad en proporción al de una persona. */
  tope: number;
  /** Con qué frecuencia saca turbo del derrape, de 0 a 1. */
  turbos: number;
  /** Segundos que guarda un poder, como mucho. */
  duda: number;
  /** Cuánto se corre de la línea ideal. */
  desprolijo: number;
}

export const MANEJO: Readonly<Record<Dificultad, Manejo>> = {
  facil: { tope: 0.86, turbos: 0.15, duda: 7, desprolijo: 0.8 },
  normal: { tope: 0.95, turbos: 0.55, duda: 4, desprolijo: 0.55 },
  dificil: { tope: 1, turbos: 0.95, duda: 2, desprolijo: 0.35 },
};

/** Curvatura media entre dos distancias adelante del kart. */
function curvaEntre(c: Carrera, s: number, desde: number, hasta: number): number {
  let suma = 0;
  let n = 0;
  for (let m = desde; m <= hasta; m += 3, n++) suma += muestraEn(c.pista, s + m).curva;
  return suma / n;
}

export function manejar(c: Carrera, k: Kart): Volante {
  const modo = MANEJO[c.dificultad];
  const mem = k.cpu;
  if (--mem.cambio <= 0) {
    mem.cambio = TICKS * (1.5 + sortear(c) * 3);
    mem.carril = (sortear(c) * 2 - 1) * modo.desprolijo;
    mem.punto = sortear(c) < modo.turbos ? ZONA_ROJA + 0.08 + sortear(c) * 0.3 : 2;
  }

  // --- A dónde apunta ---
  const mira = 6 + Math.max(0, k.vel) * 0.42;
  const m = muestraEn(c.pista, k.s + mira);
  let d = m.linea + mem.carril * m.mitad;
  if (!k.poder && k.ruleta === 0) d = haciaCaja(c, k, d);
  d = esquivar(c, k, d);
  d = acotar(d, -m.mitad + 1, m.mitad - 1);
  const punto = puntoEn(c.pista, k.s + mira, d);
  const error = vueltaCorta(angulo(punto.x - k.x, punto.z - k.z) - k.rumbo);

  // --- Trabado contra algo: marcha atrás un ratito ---
  mem.trabado = Math.abs(k.vel) < 2 && k.trompo === 0 && k.calado === 0 ? mem.trabado + 1 : 0;
  if (mem.trabado > 50) {
    mem.reversa = 45;
    mem.trabado = 0;
  }
  if (mem.reversa > 0) {
    mem.reversa -= 1;
    return {
      acelera: false,
      frena: true,
      giro: error > 0 ? -1 : 1,
      derrapa: false,
      turbo: false,
      poder: false,
      atras: false,
    };
  }

  // --- Volante y derrape ---
  let giro = acotar(error * 2.6, -1, 1);
  let derrapa = false;
  let turbo = false;
  if (k.derrape) {
    const viene = curvaEntre(c, k.s, 2, 16) * k.derrape;
    // Sigue mientras la curva siga para ese lado y no se esté cerrando de más.
    derrapa = viene > 0.012 && error * k.derrape > -0.3;
    const quiere = error * 3.4 * k.derrape;
    giro = acotar((quiere - GIRO_DERRAPE) / AJUSTE_DERRAPE, -1, 1) * k.derrape;
    turbo = derrapa && k.carga >= mem.punto && !k.antes.turbo;
  } else if (!k.enPiso) {
    // En el saltito previo se mantiene apretado para caer derrapando.
    derrapa = k.antes.derrapa;
    if (derrapa) giro = Math.sign(k.giro || error);
    // En una rampa, el truco: con la misma maña con la que saca turbos.
    if (k.alto > ALTO_DE_TRUCO && !k.truco && mem.punto < 2) derrapa = !k.antes.derrapa;
  } else if (k.vel > VEL_DERRAPE + 6 && k.trompo === 0) {
    const viene = curvaEntre(c, k.s, 8, 26);
    if (Math.abs(viene) > 0.026 && viene * error > 0) {
      derrapa = !k.antes.derrapa;
      giro = Math.sign(viene);
    }
  }
  const { poder, atras } = tiraPoder(c, k, modo.duda);
  const frena = !k.derrape && Math.abs(error) > 0.75 && k.vel > 14;

  return {
    acelera: true,
    frena,
    giro,
    derrapa,
    turbo,
    poder,
    atras,
  };
}

/** Si hay cajas cerca y no tiene poder, va a la que le queda más a mano. */
function haciaCaja(c: Carrera, k: Kart, d: number): number {
  let mejor = d;
  let menos = Infinity;
  for (const caja of c.cajas) {
    const falta = distancia(c.pista, k.s, caja.s);
    if (falta < 4 || falta > 34 || caja.vuelve > c.tick) continue;
    const corrida = Math.abs(caja.d - (k.d + d) / 2);
    if (corrida < menos) {
      menos = corrida;
      mejor = caja.d;
    }
  }
  return mejor;
}

/** Corre el destino si adelante hay un charco. */
function esquivar(c: Carrera, k: Kart, d: number): number {
  for (const o of c.charcos) {
    const falta = distancia(c.pista, k.s, o.s);
    if (falta < 0 || falta > 24 || Math.abs(o.d - d) > 2) continue;
    return o.d + (d >= o.d ? 2.6 : -2.6);
  }
  return d;
}

/** Cuándo conviene tirar lo que tiene; si no se da, igual lo tira a los pocos segundos. */
function tiraPoder(c: Carrera, k: Kart, duda: number): { poder: boolean; atras: boolean } {
  const atras = seDefiende(c, k);
  return { poder: atras || conviene(c, k, duda), atras };
}

const CON_QUE_TAPARSE = new Set<Poder | null>(['barril', 'charco']);

/** Un bug que lo persigue ya está cerca y tiene con qué frenarlo, o alguien se le pegó atrás. */
function seDefiende(c: Carrera, k: Kart): boolean {
  if (!CON_QUE_TAPARSE.has(k.poder) || k.trompo > 0 || k.antes.poder) return false;
  const viene = c.tiros.some((t) => {
    const falta = distancia(c.pista, t.s, k.s);
    return t.tipo === 'bug' && t.blanco === k.n && falta > 3 && falta < 16;
  });
  if (viene) return true;
  const pegado = c.karts[c.orden[k.puesto] ?? -1];
  return (
    k.poder === 'barril' &&
    k.puesto === 1 &&
    !!pegado &&
    compite(pegado) &&
    k.avance - pegado.avance < 12 &&
    Math.abs(pegado.d - k.d) < 1.2
  );
}

function conviene(c: Carrera, k: Kart, duda: number): boolean {
  if (!k.poder) {
    k.cpu.conPoder = 0;
    return false;
  }
  if (k.trompo > 0) return false;
  k.cpu.conPoder += 1;
  if (k.antes.poder || k.cpu.conPoder < 40) return false;
  if (k.cpu.conPoder > TICKS * duda * 2.5) return true;
  const adelante = elDeAdelante(c, k);
  const falta = adelante ? adelante.avance - k.avance : Infinity;
  const recto = Math.abs(curvaEntre(c, k.s, 0, 30)) < 0.008;
  switch (k.poder) {
    case 'hotfix':
      return recto && !k.afuera;
    case 'bug':
      return falta < 70 && k.cpu.conPoder > TICKS * duda * 0.4;
    case 'barril':
      return recto && falta < 32 && !!adelante && Math.abs(adelante.d - k.d) < 1.6;
    case 'charco': {
      const atras = c.karts[c.orden[k.puesto] ?? -1];
      return !!atras && k.avance - atras.avance < 16;
    }
    case 'firewall':
      return c.tiros.some((t) => t.blanco === k.n) || k.cpu.conPoder > TICKS * duda;
    case 'lag':
      return k.puesto > 1;
  }
}
