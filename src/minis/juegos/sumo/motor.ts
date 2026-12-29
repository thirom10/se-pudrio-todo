/** Sumo de escritorio: todos arriba de una mesa que se achica, y gana el último que no se cae. */
import { QUIETO } from '../../mando';
import type { Entrada } from '../../mando';
import {
  CON_AIRE,
  DT,
  caminar,
  capricho,
  contar,
  correr,
  direccion,
  distancia,
  empezarTick,
  enRonda,
  haciaPunto,
  jugado,
  mover,
  partida,
  puestosPorCaida,
  separar,
  siguen,
  terminar,
  volar,
} from '../../motor/comun';
import { conBollos } from '../../motor/bollos';
import { conCosas } from '../../motor/cosas';
import type { ConAire, Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';

/** Medio ancho y medio fondo de la mesa entera (m). */
export const MESA = { x: 5.2, z: 3.5 };
/** Desde cuándo se achica, hasta cuándo, y a cuánto. */
const ACHICA = { desde: 18 * TICKS, hasta: 65 * TICKS, a: 0.3 };
const VELOCIDAD = 3.7;
const AGARRE = 5.5;
export const EMBESTIDA = { impulso: 8.5, dura: 14, espera: 66 };

export interface Luchador extends Cuerpo, ConAire {
  /** Plantado: casi no camina, pero tampoco lo mueven. */
  aguanta: boolean;
  /** Ticks que le quedan de embestida, y hasta la próxima. */
  embiste: number;
  espera: number;
  /** Lo sacudieron: casi no maneja. */
  mareo: number;
}
export interface Sumo extends Partida {
  gente: Luchador[];
  /** De 1 a `ACHICA.a`. */
  mesa: number;
}

export const arribaDeLaMesa = (s: Sumo, x: number, z: number): boolean =>
  Math.abs(x) <= MESA.x * s.mesa && Math.abs(z) <= MESA.z * s.mesa;

function avanzar(s: Sumo, entradas: readonly Entrada[]): void {
  const juega = empezarTick(s);
  if (juega) {
    const k = (jugado(s) - ACHICA.desde) / (ACHICA.hasta - ACHICA.desde);
    s.mesa = 1 - Math.min(1, Math.max(0, k)) * (1 - ACHICA.a);
  }
  s.gente.forEach((c, i) => {
    if (c.afuera !== null) {
      // Sigue de largo hasta el piso.
      if (s.tick - c.afuera < 90) {
        c.vy -= 20 * DT;
        c.y += c.vy * DT;
        mover(c);
      }
      return;
    }
    if (s.fase !== 'juego') return;
    const e = entradas[i] ?? QUIETO;
    c.espera = Math.max(0, c.espera - 1);
    c.mareo = Math.max(0, c.mareo - 1);
    c.aguanta = correr(c, e.b && c.embiste === 0 && c.mareo === 0);
    if (e.tocoA && c.espera === 0 && c.mareo === 0 && !c.aguanta) {
      const d = direccion(e);
      const [x, z] =
        d.largo > 0 ? [d.x / d.largo, d.z / d.largo] : [Math.sin(c.rumbo), Math.cos(c.rumbo)];
      c.vx = x * EMBESTIDA.impulso;
      c.vz = z * EMBESTIDA.impulso;
      c.rumbo = Math.atan2(x, z);
      c.embiste = EMBESTIDA.dura;
      c.espera = EMBESTIDA.espera;
      contar(s, { que: 'embiste', quien: i });
    }
    if (c.embiste > 0) c.embiste--;
    else if (c.aguanta) caminar(c, e, VELOCIDAD * 0.25, 14);
    else caminar(c, e, VELOCIDAD, c.mareo > 0 ? 2.4 : AGARRE);
    mover(c);
    volar(c);
  });
  if (!juega) return;
  separar(s.gente, (i, j, venianDe, nx, nz) => {
    // Dos embestidas de frente no se suman del todo.
    const venian = Math.min(venianDe, 9);
    const [a, b] = [s.gente[i] as Luchador, s.gente[j] as Luchador];
    // El que embiste empuja más y casi no rebota.
    const [ea, eb] = [a.embiste > 0, b.embiste > 0];
    let [haciaB, haciaA] = ea === eb ? [0.8, 0.8] : ea ? [0.95, 0.35] : [0.35, 0.95];
    // Contra uno plantado, el que rebota es el otro.
    if (b.aguanta) [haciaB, haciaA] = [0.12, 1.1];
    if (a.aguanta) [haciaA, haciaB] = [0.12, b.aguanta ? 0.12 : 1.1];
    a.vx -= nx * venian * haciaA;
    a.vz -= nz * venian * haciaA;
    b.vx += nx * venian * haciaB;
    b.vz += nz * venian * haciaB;
    if (ea) (b.aguanta ? a : b).mareo = 16;
    if (eb) (a.aguanta ? b : a).mareo = 16;
    if (ea || eb) {
      a.embiste = b.embiste = 0;
      const fuerza = Math.min(1, venian / 9);
      if (ea) contar(s, { que: 'golpe', quien: j, fuerza });
      if (eb) contar(s, { que: 'golpe', quien: i, fuerza });
    } else if (venian > 2.5) contar(s, { que: 'choque', quien: i, fuerza: venian / 9 });
  });
  s.gente.forEach((c, i) => {
    if (c.afuera !== null || arribaDeLaMesa(s, c.x, c.z)) return;
    c.afuera = s.tick;
    contar(s, { que: 'cae', quien: i });
  });
  if (siguen(s.gente).length <= 1) terminar(s, puestosPorCaida(s.gente));
}

function pilotear(s: Sumo, i: number): Entrada {
  const yo = s.gente[i]!;
  if (yo.afuera !== null) return QUIETO;
  const borde = Math.max(Math.abs(yo.x) / (MESA.x * s.mesa), Math.abs(yo.z) / (MESA.z * s.mesa));
  if (borde > 0.72) return haciaPunto(yo, 0, 0);
  const rivales = siguen(s.gente).filter((j) => j !== i);
  const cerca = rivales.sort((a, b) => distancia(yo, s.gente[a]!) - distancia(yo, s.gente[b]!))[0];
  if (cerca === undefined) return QUIETO;
  const otro = s.gente[cerca]!;
  const e = haciaPunto(yo, otro.x, otro.z, 0.55 + capricho(s, i) * 0.45);
  // Si le vienen encima, a veces se planta.
  if (otro.embiste > 0 && distancia(yo, otro) < 2.4 && yo.aire > 0.3 && capricho(s, i, 40) < 0.45)
    return { ...QUIETO, b: true };
  const alcanza = distancia(yo, otro) < 1.9 && yo.espera === 0;
  return { ...e, tocoA: alcanza && capricho(s, i, 9) < 0.12 };
}

const reglas: Mini<Sumo> = {
  id: 'sumo',
  nombre: 'Sumo de escritorio',
  lema: 'Tiralos de la mesa. Gana el último que queda arriba.',
  como: [
    'Palanca: moverte',
    'EMBESTIR: empujón fuerte, pero después hay que esperar',
    'AGUANTAR: te plantás y el que te choca rebota, mientras te dé el aire',
    'La mesa se va achicando',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  mando: { palanca: true, a: 'Embestir', b: 'Aguantar' },
  crear: (n, semilla) => ({
    ...partida(semilla),
    mesa: 1,
    gente: enRonda(n, MESA.x * 0.62, MESA.z * 0.62).map((c) => ({
      ...c,
      embiste: 0,
      espera: 0,
      mareo: 0,
      ...CON_AIRE,
      aguanta: false,
    })),
  }),
  avanzar,
  pilotear,
};
export const sumo: Mini<Sumo> = conBollos(
  conCosas(reglas, (s, a, b) => ({
    x: (a - 0.5) * MESA.x * s.mesa * 1.5,
    z: (b - 0.5) * MESA.z * s.mesa * 1.5,
  })),
  MESA,
);
