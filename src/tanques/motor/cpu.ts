/**
 * Cómo maneja la CPU: va por los pasillos hacia el rival más cercano (o a una caja que le quede de paso), apunta
 * cuando lo ve, prueba tiros con rebote y esquiva lo que le viene. Contesta los mismos botones que una persona.
 */
import { acotar, sortear, vueltaCorta } from '../../carreras/motor/azar';
import { angulo, coseno, seno } from '../../carreras/motor/cuentas';
import { SUELTO, aBits } from '../bits';
import { BALA, CELDA, DT, GIRO, MINA, RADIO } from './constantes';
import { rayoCirculo, seVen, trazar } from './choques';
import { celdaDe, centroDe, pasosDesde, vecinas } from './laberinto';
import { TIROS } from './poderes';
import type { Dificultad, Partida, Punto, Tanque } from './tipos';

interface Mania {
  /** Ticks desde que lo ve hasta que tira. */
  reaccion: number;
  /** Cuánto le puede errar (radianes). */
  pulso: number;
  /** Si busca pegarle con rebotes, y cada cuántos ticks prueba. */
  rebotes: number;
  /** Con cuánta anticipación se corre de un tiro (m). */
  esquiva: number;
  /** Lo rápido que lleva la torreta a donde quiere (rad/s). */
  mano: number;
}
const MANIAS: Readonly<Record<Dificultad, Mania>> = {
  facil: { reaccion: 50, pulso: 0.2, rebotes: 0, esquiva: 4, mano: 1.8 },
  normal: { reaccion: 26, pulso: 0.1, rebotes: 24, esquiva: 10, mano: 2.7 },
  dificil: { reaccion: 12, pulso: 0.035, rebotes: 10, esquiva: 14, mano: 3.8 },
};

/** Hasta dónde se anima a tirar (m). */
const ALCANCE = 44;
/** Más cerca que esto deja de avanzar. */
const DISTANCIA = 12;

export function pilotear(s: Partida, n: number): number {
  const t = s.tanques[n]!;
  const p = t.piloto;
  if (!t.vive || s.fase === 'cuenta' || s.fase === 'fin') return SUELTO;
  const m = MANIAS[s.dificultad];
  // Cada uno piensa en un tick distinto: es menos trabajo junto.
  const turno = s.tick + n * 3;
  if (turno % 40 === 0) p.pulso = (sortear(s) * 2 - 1) * m.pulso;

  // Ganada la ronda, solo le queda cuidarse de lo que quedó rebotando.
  const anticipa = s.fase === 'definida' ? 16 : m.esquiva;
  if (turno % (s.fase === 'definida' ? 3 : 6) === 0) mirarSiViene(s, t, anticipa);
  const rival = elegirRival(s, t);
  if (p.escapa > 0) {
    p.escapa--;
    // Se corre sin dejar de apuntarle al que tiene a la vista.
    const mira =
      rival && seVen(s.lab, t, rival, BALA.radio)
        ? llevarMano(t, angulo(rival.x - t.x, rival.z - t.z) + p.pulso, m)
        : null;
    return ir(t, p.escapaX, p.escapaZ, true, mira);
  }

  // Con una granada en el aire, la hace estallar cuando pasa cerca de otro.
  if (t.granada !== null) {
    const g = s.tiros.find((x) => x.id === t.granada);
    const cerca = (q: Tanque) => g && (q.x - g.x) ** 2 + (q.z - g.z) ** 2 < 16;
    if (!t.apretaba && s.tanques.some((q) => q !== t && q.vive && cerca(q)) && !cerca(t))
      return aBits({ avanza: 0, gira: 0, dispara: true, mira: null });
  }

  if (!rival) return SUELTO;
  const lejos = Math.sqrt((rival.x - t.x) ** 2 + (rival.z - t.z) ** 2);
  const loVe = lejos < ALCANCE && seVen(s.lab, t, rival, BALA.radio);
  p.visto = loVe ? p.visto + 1 : 0;

  if (loVe) {
    // Apunta a donde va a estar.
    const demora = t.poder === 'laser' ? 0 : lejos / BALA.vel;
    const quiere = angulo(
      rival.x + seno(rival.rumbo) * rival.vel * demora * 0.7 - t.x,
      rival.z + coseno(rival.rumbo) * rival.vel * demora * 0.7 - t.z,
    );
    const falta = vueltaCorta(quiere + p.pulso - t.rumbo);
    const enMira =
      Math.abs(vueltaCorta(quiere + p.pulso - t.torreta)) <
      Math.max(0.03, Math.min(0.25, (RADIO * 0.8) / lejos));
    const tira = enMira && p.visto > m.reaccion && puedeTirar(s, t);
    const avanza =
      t.poder === 'minas' ? -1 : lejos > DISTANCIA ? 0.7 : lejos < DISTANCIA * 0.6 ? -0.8 : 0;
    return aBits({
      avanza: Math.abs(falta) < 0.7 ? avanza : 0,
      gira: girarHacia(falta),
      dispara: tira && suelta(t),
      mira: llevarMano(t, quiere + p.pulso, m),
    });
  }

  if (m.rebotes && turno % m.rebotes === 0) p.mira = buscarRebote(s, t, m);
  if (p.mira !== null) {
    const a = p.mira;
    const listo = Math.abs(vueltaCorta(a - t.torreta)) < 0.02;
    if (listo) p.mira = null;
    return aBits({
      avanza: 0,
      gira: girarHacia(vueltaCorta(a - t.rumbo)),
      dispara: listo && suelta(t),
      mira: llevarMano(t, a, m),
    });
  }
  // Una mina en el camino del que viene atrás.
  const deja = t.poder === 'minas' && turno % 90 === 0 && lejos < 22;

  const destino = elegirDestino(s, t, rival);
  const bits = ir(t, destino.x, destino.z, false);
  if (p.reversa > 0) {
    p.reversa--;
    return aBits({ avanza: -1, gira: n % 2 ? 0.6 : -0.6, dispara: false, mira: null });
  }
  p.trabado = Math.abs(t.x - t.previo.x) + Math.abs(t.z - t.previo.z) < 0.01 ? p.trabado + 1 : 0;
  // Dos frente a frente en un pasillo se quedarían empujando para siempre.
  if (p.trabado > 80) [p.trabado, p.reversa] = [0, 28];
  return deja ? bits | 1 : bits;
}

/** Los poderes salen al apretar, no con el botón mantenido. */
const suelta = (t: Tanque): boolean => t.poder === 'rafaga' || !t.poder || !t.apretaba;

/** Más despacio cuanto menos falta, para no pasarse. */
const girarHacia = (falta: number): number => acotar((falta * 7) / GIRO, -1, 1);

/** A dónde pide la torreta en este tick: va de a poco, como una mano. */
const llevarMano = (t: Tanque, a: number, m: Mania): number =>
  t.torreta + acotar(vueltaCorta(a - t.torreta), -m.mano * DT, m.mano * DT);

function ir(t: Tanque, x: number, z: number, apurado: boolean, mira: number | null = null): number {
  const falta = vueltaCorta(angulo(x - t.x, z - t.z) - t.rumbo);
  // Para esquivar da lo mismo salir para atrás.
  if (apurado && Math.abs(falta) > Math.PI / 2)
    return aBits({
      avanza: -1,
      gira: girarHacia(vueltaCorta(falta - Math.PI)),
      dispara: false,
      mira,
    });
  const avanza = Math.abs(falta) < 0.35 ? 1 : Math.abs(falta) < 0.9 ? 0.45 : 0;
  return aBits({ avanza, gira: girarHacia(falta), dispara: false, mira });
}

/** El más cercano por los pasillos. */
function elegirRival(s: Partida, t: Tanque): Tanque | null {
  const pasos = pasosDesde(s.lab, celdaDe(s.lab, t.x, t.z));
  let [mejor, cual] = [Infinity, null as Tanque | null];
  for (const q of s.tanques) {
    if (q === t || !q.vive) continue;
    const d = pasos[celdaDe(s.lab, q.x, q.z)]!;
    if (d < mejor) [mejor, cual] = [d, q];
  }
  return cual;
}

/** El próximo lugar a pisar: el medio de la celda que sigue, camino a una caja cercana o al rival. */
function elegirDestino(s: Partida, t: Tanque, rival: Tanque): { x: number; z: number } {
  const aca = celdaDe(s.lab, t.x, t.z);
  const pasos = pasosDesde(s.lab, aca);
  const hastaRival = pasos[celdaDe(s.lab, rival.x, rival.z)]!;
  const caja = t.poder
    ? undefined
    : s.cajas.find((c) => pasos[celdaDe(s.lab, c.x, c.z)]! < Math.min(6, hastaRival + 1));
  const meta = caja ?? rival;
  const hacia = pasosDesde(s.lab, celdaDe(s.lab, meta.x, meta.z));
  if (hacia[aca] === 0) return meta;
  const minada = (celda: number) =>
    s.minas.some((m) => m.duenio === t.n && celdaDe(s.lab, m.x, m.z) === celda);
  const opciones = vecinas(s.lab, aca).filter((v) => hacia[v]! < hacia[aca]!);
  const sigue = opciones.find((v) => !minada(v)) ?? opciones[0];
  return sigue === undefined ? meta : centroDe(s.lab, sigue);
}

/** Por dónde pasaría un tiro propio y a quién le pega primero. */
function aQuien(
  s: Partida,
  t: Tanque,
  rumbo: number,
  largo: number,
  rebotes: number,
): Tanque | null {
  let quien: Tanque | null = null;
  trazar(
    s.lab,
    t,
    seno(rumbo),
    coseno(rumbo),
    { largo, rebotes, radio: BALA.radio },
    (x, z, dx, dz, hasta, tramo) => {
      let cerca = hasta;
      for (const q of s.tanques) {
        if (!q.vive || (tramo === 0 && q === t)) continue;
        const d = rayoCirculo(x, z, dx, dz, q, RADIO * 0.9);
        if (d !== null && d < cerca) [cerca, quien] = [d, q];
      }
      return quien ? cerca : null;
    },
  );
  return quien;
}

/** Que el tiro no le vuelva encima. */
function puedeTirar(s: Partida, t: Tanque): boolean {
  if (t.poder === 'misil' || t.poder === 'minas') return true;
  return aQuien(s, t, t.torreta, 46, 2) !== t;
}

const PRUEBAS = 20;

function buscarRebote(s: Partida, t: Tanque, m: Mania): number | null {
  if (t.poder === 'minas' || t.poder === 'misil' || t.granada !== null) return null;
  // Con tres balas dando vueltas alcanza: guarda para cuando lo vea.
  if (s.tiros.filter((b) => b.duenio === t.n).length >= 3) return null;
  const corrido = sortear(s) * Math.PI * 2;
  for (let i = 0; i < PRUEBAS; i++) {
    const rumbo = vueltaCorta(corrido + (i / PRUEBAS) * Math.PI * 2);
    const quien = aQuien(s, t, rumbo, 40, 2);
    if (quien && quien !== t) return vueltaCorta(rumbo + p(m, s));
  }
  return null;
}
const p = (m: Mania, s: Partida): number => ((sortear(s) * 2 - 1) * m.pulso) / 2;

/** Si algo le va a pasar por encima, elige para qué costado correrse. */
function mirarSiViene(s: Partida, t: Tanque, anticipa: number): void {
  for (const b of s.tiros) {
    if (b.duenio === t.n && b.edad < 20) continue;
    if ((b.x - t.x) ** 2 + (b.z - t.z) ** 2 > (anticipa + 6) ** 2) continue;
    const { vel, radio } = TIROS[b.tipo];
    const camino = trazar(s.lab, b, b.vx / vel, b.vz / vel, {
      largo: anticipa,
      rebotes: 2,
      radio,
    });
    const pasa = tramoQuePega(camino, t, RADIO + radio + 0.25);
    if (!pasa) continue;
    // Para el costado del que ya está, si hay lugar.
    const [ex, ez] = [-pasa.dz * pasa.lado, pasa.dx * pasa.lado];
    const libre = (k: number) => {
      const a = { x: t.x + ex * k, z: t.z + ez * k };
      return seVen(s.lab, t, a, RADIO * 0.9) ? a : null;
    };
    const va = libre(2.6) ?? libre(-2.6);
    // Sin lugar al costado, se aleja por el pasillo.
    const { x, z } = va ?? { x: t.x + pasa.dx * CELDA, z: t.z + pasa.dz * CELDA };
    Object.assign(t.piloto, { escapa: 16, escapaX: x, escapaZ: z, mira: null });
    return;
  }
  const mina = s.minas.find((x) => (x.x - t.x) ** 2 + (x.z - t.z) ** 2 < (MINA.pisa + 2) ** 2);
  if (mina && mina.duenio === t.n)
    Object.assign(t.piloto, {
      ...{ escapa: 10, escapaX: t.x * 2 - mina.x, escapaZ: t.z * 2 - mina.z },
    });
}

function tramoQuePega(camino: readonly Punto[], t: Tanque, radio: number) {
  for (let i = 1; i < camino.length; i++) {
    const [[ax, az], [bx, bz]] = [camino[i - 1]!, camino[i]!];
    const largo = Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2);
    if (largo < 1e-6) continue;
    const [dx, dz] = [(bx - ax) / largo, (bz - az) / largo];
    const k = acotar((t.x - ax) * dx + (t.z - az) * dz, 0, largo);
    const [fx, fz] = [t.x - (ax + dx * k), t.z - (az + dz * k)];
    if (fx * fx + fz * fz > radio * radio) continue;
    // De qué lado de la línea está: por ahí le falta menos para salir.
    return { dx, dz, lado: fx * -dz + fz * dx >= 0 ? 1 : -1 };
  }
  return null;
}
