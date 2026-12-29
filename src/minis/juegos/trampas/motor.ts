/** Uno contra todos: uno tira cosas desde arriba con su mira, y el resto aguanta como puede. */
import { QUIETO } from '../../mando';
import type { Entrada } from '../../mando';
import {
  CON_AIRE,
  acotar,
  caminar,
  capricho,
  contar,
  correr,
  cuerpo,
  direccion,
  distancia,
  empezarTick,
  encerrar,
  haciaPunto,
  jugado,
  mover,
  partida,
  puestosPor,
  separar,
  sortear,
  terminar,
  volar,
  DT,
} from '../../motor/comun';
import { conBollos } from '../../motor/bollos';
import type { ConAire, Cuerpo } from '../../motor/comun';
import { TICKS } from '../../motor/tipos';
import type { Mini, Partida } from '../../motor/tipos';

export const SALON = { x: 6.4, z: 3.9 };
const VELOCIDAD = 3.7;
const CORRIENDO = 1.55;
const MIRA = 6.6;
const DURA = 45 * TICKS;
/** Siendo pocos hay menos a quien apuntarle: aguantan uno más. */
export const vidasPara = (n: number): number => (n <= 4 ? 3 : 2);
/** Y al malo le cuesta más cargar: con siete enfrente tira el doble de seguido que con uno. */
export const cargaPara = (n: number): number =>
  ({ 2: 80, 3: 76, 4: 54, 5: 46, 6: 38, 7: 26 })[n] ?? 18;
/** El archivador: cuánto avisa antes de caer (ticks), hasta dónde aplasta y cada cuánto se tira. */
export const ARCHIVADOR = { cae: 36, radio: 1.2, queda: 40 };
/** El cable pelado: barre una fila entera. */
export const CABLE = { avisa: 55, dura: 12, medio: 0.55, espera: 7 * TICKS };
/** Recién golpeado, no le pegan de nuevo. */
const A_SALVO = 100;

export interface Trampa {
  tipo: 'archivador' | 'cable';
  x: number;
  z: number;
  /** Ticks desde que se tiró. */
  hace: number;
}
export interface Corredor extends Cuerpo, ConAire {
  vidas: number;
  aSalvo: number;
  tumbado: number;
}
export interface Trampas extends Partida {
  /** Quién maneja las trampas: su cuerpo es la mira. */
  malo: number;
  gente: Corredor[];
  trampas: Trampa[];
  espera: { archivador: number; cable: number };
}

export const pega = (t: Trampa): boolean =>
  t.tipo === 'archivador'
    ? t.hace === ARCHIVADOR.cae
    : t.hace >= CABLE.avisa && t.hace < CABLE.avisa + CABLE.dura;
const alcanza = (t: Trampa, c: Cuerpo): boolean =>
  t.tipo === 'archivador'
    ? distancia(t, c) < ARCHIVADOR.radio
    : // Al cable se lo salta.
      Math.abs(t.z - c.z) < CABLE.medio && c.y < 0.35;

function avanzar(s: Trampas, entradas: readonly Entrada[]): void {
  if (!empezarTick(s)) return;
  s.espera.archivador = Math.max(0, s.espera.archivador - 1);
  s.espera.cable = Math.max(0, s.espera.cable - 1);
  s.gente.forEach((c, i) => {
    const e = entradas[i] ?? QUIETO;
    if (i === s.malo) {
      const d = direccion(e);
      c.vx = d.x * MIRA;
      c.vz = d.z * MIRA;
      mover(c);
      c.x = acotar(c.x, -SALON.x, SALON.x);
      c.z = acotar(c.z, -SALON.z, SALON.z);
      if (e.tocoA && s.espera.archivador === 0) {
        s.trampas.push({ tipo: 'archivador', x: c.x, z: c.z, hace: 0 });
        s.espera.archivador = cargaPara(s.gente.length);
        contar(s, { que: 'embiste', quien: i });
      }
      if (e.tocoB && s.espera.cable === 0) {
        s.trampas.push({ tipo: 'cable', x: 0, z: c.z, hace: 0 });
        s.espera.cable = CABLE.espera;
        contar(s, { que: 'aviso', quien: i });
      }
      return;
    }
    if (c.afuera !== null) return;
    c.aSalvo = Math.max(0, c.aSalvo - 1);
    c.tumbado = Math.max(0, c.tumbado - 1);
    const puede = c.tumbado === 0;
    if (puede && e.tocoA && c.y === 0) {
      c.vy = 5.6;
      contar(s, { que: 'salta', quien: i });
    }
    const corre = correr(c, puede && e.b && Math.hypot(e.x, e.y) > 0.18);
    caminar(c, puede ? e : QUIETO, VELOCIDAD * (corre ? CORRIENDO : 1), c.y === 0 ? 13 : 4);
    mover(c);
    volar(c);
    encerrar(c, SALON.x, SALON.z);
  });
  separar(s.gente.filter((_, i) => i !== s.malo));
  for (const t of s.trampas) {
    t.hace++;
    if (!pega(t)) continue;
    if (t.tipo === 'archivador') contar(s, { que: 'choque', x: t.x, z: t.z, fuerza: 1 });
    else if (t.hace === CABLE.avisa) contar(s, { que: 'explota', x: 0, z: t.z, fuerza: 0.4 });
    s.gente.forEach((c, i) => {
      if (i === s.malo || c.afuera !== null || c.aSalvo > 0 || !alcanza(t, c)) return;
      c.vidas--;
      c.aSalvo = A_SALVO;
      c.tumbado = 34;
      if (c.vidas === 0) {
        c.afuera = s.tick;
        contar(s, { que: 'cae', quien: i });
      } else contar(s, { que: 'golpe', quien: i, fuerza: 0.9 });
    });
  }
  s.trampas = s.trampas.filter(
    (t) =>
      t.hace <
      (t.tipo === 'archivador' ? ARCHIVADOR.cae + ARCHIVADOR.queda : CABLE.avisa + CABLE.dura),
  );
  const vivos = s.gente.filter((c, i) => i !== s.malo && c.afuera === null).length;
  if (vivos > 0 && s.quedan !== 0) return;
  // Los que aguantaron van adelante del malo; a los que cayeron, los mira de arriba.
  terminar(
    s,
    puestosPor(s.gente.map((c, i) => (i === s.malo ? 1e7 : c.afuera === null ? 2e7 : c.afuera))),
  );
}

function pilotear(s: Trampas, i: number): Entrada {
  const yo = s.gente[i]!;
  if (i === s.malo) {
    const presas = s.gente.filter((c, j) => j !== i && c.afuera === null);
    const p = presas[Math.floor(capricho(s, i, 150) * presas.length)];
    if (!p) return QUIETO;
    // Tira adonde va a estar, con algo de error.
    const [x, z] = [
      p.x + p.vx * ARCHIVADOR.cae * DT * 0.85 + (capricho(s, i, 40) - 0.5) * 1.1,
      p.z + p.vz * ARCHIVADOR.cae * DT * 0.85 + (capricho(s, i + 9, 40) - 0.5) * 1.1,
    ];
    const cerca = Math.hypot(yo.x - x, yo.z - z) < 0.6;
    return {
      ...haciaPunto(yo, x, z, 0.8),
      tocoA: cerca && capricho(s, i, 12) < 0.6,
      tocoB: capricho(s, i + 3, 40) < 0.06,
    };
  }
  if (yo.afuera !== null) return QUIETO;
  for (const t of s.trampas) {
    if (t.tipo === 'cable' && Math.abs(t.z - yo.z) < 1 && t.hace < CABLE.avisa + CABLE.dura)
      return {
        ...haciaPunto(yo, yo.x, t.z + Math.sign(yo.z - t.z || 1) * 1.6),
        tocoA: t.hace > CABLE.avisa - 6 && capricho(s, i, 60) < 0.7,
      };
    const peligro = t.tipo === 'archivador' && t.hace < ARCHIVADOR.cae && distancia(t, yo) < 1.5;
    if (peligro && t.hace > 8 + capricho(s, i, 80) * 22)
      return {
        ...haciaPunto(yo, yo.x + (yo.x - t.x || 0.3) * 3, yo.z + (yo.z - t.z || 0.2) * 3),
        b: capricho(s, i + 60, 80) < 0.5,
      };
  }
  const [a, b] = [capricho(s, i, 70), capricho(s, i + 40, 70)];
  return haciaPunto(yo, (a - 0.5) * SALON.x * 1.6, (b - 0.5) * SALON.z * 1.6, 0.8);
}

const MANDO_DEL_MALO = { palanca: true, a: 'Tirar', b: 'Cable' };

const reglas: Mini<Trampas> = {
  id: 'trampas',
  nombre: 'Uno contra todos',
  lema: 'Uno maneja las trampas y el resto tiene que aguantar 45 segundos.',
  como: [
    'Los que escapan: SALTAR, y CORRER mientras les dé el aire',
    'El de las trampas: mueve la mira y toca TIRAR',
    'CABLE electrifica toda una fila: hay que saltarlo',
  ],
  min: 2,
  max: 8,
  conCpu: true,
  mando: { palanca: true, a: 'Saltar', b: 'Correr' },
  crear: (n, semilla) => {
    const s = partida(semilla, DURA);
    const malo = Math.floor(sortear(s) * n);
    let k = 0;
    return {
      ...s,
      malo,
      gente: Array.from({ length: n }, (_, i) => {
        const vidas = vidasPara(n);
        if (i === malo) return { ...cuerpo(0, 0), vidas, aSalvo: 0, tumbado: 0, ...CON_AIRE };
        const a = (k++ / Math.max(1, n - 1)) * Math.PI * 2;
        return {
          ...cuerpo(Math.cos(a) * 3.4, Math.sin(a) * 2.2),
          vidas,
          aSalvo: 0,
          tumbado: 0,
          ...CON_AIRE,
        };
      }),
      trampas: [],
      espera: { archivador: 0, cable: 3 * TICKS },
    };
  },
  avanzar,
  pilotear,
  celular: (s, i) =>
    i === s.malo
      ? {
          titulo: 'Vos tirás las trampas',
          detalle: 'Movés la mira en la pantalla',
          mando: MANDO_DEL_MALO,
        }
      : {
          detalle: `${s.gente[i]!.vidas} ${s.gente[i]!.vidas === 1 ? 'vida' : 'vidas'}${jugado(s) > 0 ? '' : ' · ¡escapá!'}`,
        },
};
export const trampas: Mini<Trampas> = conBollos(reglas, SALON);
