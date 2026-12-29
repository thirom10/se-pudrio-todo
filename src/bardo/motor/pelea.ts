/**
 * Todos contra todos: el que queda en pie gana. Puro y sin relojes: con los mismos botones da siempre la
 * misma pelea, que es lo que permite jugarla online mandando solo botones (docs/ONLINE.md).
 *
 * Los golpes, las guardias, el daño y los combos son los del motor de siempre (`src/engine`), que resuelve
 * de a dos: acá se arma cada cruce y se junta lo que pasó. Ese motor no se toca, así que las peleas
 * clásicas, 3D y por equipos no se enteran de que esto existe.
 */
import { resolveAttack } from '../../engine/combat';
import {
  CRASH_DAMAGE,
  CRASH_HITSTUN,
  GRAVITY,
  WEAR_HEAVY,
  WEAR_LIGHT,
} from '../../engine/constants';
import { isCornered, isFree, separateOnFloor } from '../../engine/depth';
import {
  canBlock,
  createFighter,
  currentAttack,
  hitSegmentIndex,
  interruptAttack,
  markSegmentConsumed,
  resetHitConfirm,
} from '../../engine/fighter';
import type { ArenaBounds } from '../../engine/fighter';
import { addMeter } from '../../engine/meter';
import { NEUTRAL_INPUT } from '../../engine/types';
import type {
  AttackData,
  DepthArena,
  EngineEvent,
  FighterDefinition,
  PropSpawn,
} from '../../engine/types';
import { coseno as cos, seno as sen } from '../../carreras/motor/cuentas';
import { CPU } from '../bits';
import { agarrar, revisarAgarres, sostener, volar } from './agarres';
import {
  BARREN,
  BARRA_POR_CONTRA,
  CONTRAGOLPE,
  DANIO_ARMADO,
  LARGO_ARMADO,
  TICKS_AGARRADO_POR_LA_GENTE,
  TICKS_DE_AIRE,
  TICKS_DE_CONTRA,
  TICKS_ENTRE_COSAS,
  TICKS_POR_PUNTO,
  TIRON,
  VENTANA_DE_CONTRA,
  BARRA_POR_BAJAR,
  DEFENSA_DE_FURIA,
  EMPUJON_DE_GENTE,
  FUERZA_DE_FURIA,
  FUERZA_DEL_GRITO,
  GRITO,
  MAX_COMBO,
  PORRAZO,
  PORRAZO_CON_FURIA,
  SEGUNDOS,
  TICKS,
  TICKS_CUENTA,
  TICKS_DE_FURIA,
  TICKS_DEL_GRITO,
  TICKS_FIN,
  TICKS_TIRADO,
  VIDA_DE_MAS,
} from './constantes';
import {
  cosaDe,
  gastar,
  reponer,
  sacarle,
  gastarMuebles,
  moverCosas,
  pegarleAlMueble,
  resbalar,
  soltarCosas,
  usarManos,
} from './cosas';
import type { Machucon } from './cosas';
import { pilotear } from './cpu';
import {
  anotarDanio,
  avisar,
  cobrar,
  fichaDe,
  fichaDeGolpe,
  lastimar,
  pegaArmado,
  voltear,
} from './golpes';
import { NUNCA, mover } from './mover';
import { peligrar } from './peligros';
import { coseno, cuantosViven, distancia, mirada, mirarA, vive } from './sentidos';
import type { Peleador, Pelea } from './tipos';

export interface Participante {
  readonly id: string;
  readonly def: FighterDefinition;
  readonly humano: boolean;
}

export interface OpcionesDePelea {
  readonly arena: DepthArena;
  readonly conGente?: boolean;
  readonly cosas?: readonly PropSpawn[];
  readonly semilla: number;
  /** 0, sin límite. */
  readonly segundos?: number;
}

/** Con furia pega más y le duele menos. */
const enfurecer = (def: FighterDefinition): FighterDefinition => ({
  ...def,
  stats: {
    ...def.stats,
    strength: def.stats.strength + FUERZA_DE_FURIA,
    defense: (def.stats.defense ?? 5) + DEFENSA_DE_FURIA,
  },
});

/** Con algo en la mano: los puños llegan más lejos, duelen más y rematan. */
const armar = (def: FighterDefinition): FighterDefinition => {
  const mejor = (a: AttackData): AttackData => ({
    ...a,
    damage: Math.round(a.damage * DANIO_ARMADO),
    pushback: a.pushback + 0.3,
    heavy: true,
    hitboxes: a.hitboxes.map((h) => ({ ...h, box: { ...h.box, w: h.box.w + LARGO_ARMADO } })),
  });
  return {
    ...def,
    attacks: {
      ...def.attacks,
      punch_light: mejor(def.attacks.punch_light),
      punch_heavy: { ...mejor(def.attacks.punch_heavy), knockdown: true },
    },
  };
};

const CUADRO = { halfWidth: 0, gravity: GRAVITY } as const;

export function crearPelea(quienes: readonly Participante[], o: OpcionesDePelea): Pelea {
  const { arena } = o;
  const medio = medioDe(arena);
  const limites: ArenaBounds = { ...CUADRO, depth: arena };
  return {
    tick: 0,
    fase: 'cuenta',
    faseTicks: 0,
    limite: (o.segundos ?? SEGUNDOS) * TICKS,
    peleadores: quienes.map(({ id, def, humano }, i): Peleador => {
      const f = createFighter(def, 0, 1, limites);
      Object.assign(f, lugarDe(i, quienes.length, arena, medio));
      mirarA(f, medio);
      f.maxHealth = f.health = Math.round(f.maxHealth * VIDA_DE_MAS);
      return {
        id,
        def,
        furioso: enfurecer(def),
        armado: armar(def),
        armadoFurioso: armar(enfurecer(def)),
        humano,
        f,
        antes: 0,
        blanco: null,
        fijo: false,
        toque: { dir: 0, ticks: 0 },
        corre: false,
        salto: 0,
        agarre: null,
        preso: null,
        vuelo: null,
        furia: 0,
        ultimo: null,
        puesto: null,
        bajados: 0,
        hecho: 0,
        piloto: { plan: 'ir', hasta: 0, lado: 1, calma: 0 },
        techo: f.maxHealth,
        entero: 0,
        guardia: NUNCA,
        cubierto: NUNCA,
        gente: 0,
      };
    }),
    arena,
    conGente: o.conGente ?? false,
    cosas: (o.cosas ?? []).map(cosaDe),
    manchas: [],
    peligros: [],
    proximaCosa: TICKS_ENTRE_COSAS,
    proximaTanda: 0,
    proximoRegalo: 0,
    cambio: 0,
    serie: 0,
    azar: o.semilla | 0,
    ganador: null,
    sucesos: [],
  };
}

/** En ronda, todos mirando al medio. Si ahí hay un mueble, un poco más adentro. */
function lugarDe(i: number, n: number, arena: DepthArena, medio: { x: number; z: number }) {
  const giro = (2 * Math.PI * (i + 0.5)) / n;
  const [x, z] = [cos(giro), sen(giro)];
  for (let k = 1; k > 0.2; k -= 0.1) {
    const p = { x: medio.x + x * 3.9 * k, z: medio.z + z * 3 * k };
    if (isFree(arena, p, 0.6)) return p;
  }
  return { x: medio.x + x, z: medio.z + z };
}

/** Terminó de mostrarse el final. */
export const terminada = (s: Pelea): boolean => s.fase === 'fin' && s.faseTicks >= TICKS_FIN;

/** Ya lo sacaron del piso: ni ocupa lugar ni hay que moverlo. */
export const seFue = (p: Peleador): boolean => p.f.state === 'ko' && p.f.stateTicks > TICKS_TIRADO;

/** Juega un tick, cambiando `s` en el lugar. `bits[i]` son los botones de cada uno; `CPU`, que lo maneje. */
export function avanzarPelea(s: Pelea, bits: readonly number[]): void {
  s.tick += 1;
  s.faseTicks += 1;
  s.sucesos = [];
  if (s.fase === 'cuenta') {
    if (s.faseTicks < TICKS_CUENTA) return;
    s.fase = 'pelea';
    s.faseTicks = 0;
    // Lo que venía apretado de antes no cuenta como un toque nuevo.
    s.peleadores.forEach((p, i) => (p.antes = (bits[i] ?? 0) & CPU ? 0 : (bits[i] ?? 0)));
    avisar(s, { tipo: 'arranca', de: 0 });
    return;
  }
  if (terminada(s)) return;
  const botones = s.peleadores.map((p, i) => {
    if (s.fase === 'fin' || !vive(p)) return 0;
    const b = bits[i] ?? CPU;
    return b & CPU ? pilotear(s, i) : b;
  });
  const limites: ArenaBounds = { ...CUADRO, depth: s.arena };
  const machucones: Machucon[] = [];

  s.peleadores.forEach((p, i) => {
    if (seFue(p)) return;
    soltarseDeLaGente(s, i, botones[i]!);
    mover(s, i, botones[i]!, limites);
    chocar(s, i, machucones);
    if (p.f.specialSignal) avisar(s, { tipo: 'especial', de: i });
    if (p.f.xrayRequest) enfurecerse(s, i);
    usarManos(s, i);
  });
  sostener(s, botones);
  s.peleadores.forEach((_, i) => {
    pegar(s, i);
    pegarleAlMueble(s, i, machucones);
  });
  // Recién ahora, para que dos que se pegan a la vez se peguen los dos.
  for (const { f } of s.peleadores)
    if (f.state === 'hit' || f.state === 'knockdown' || f.state === 'ko') interruptAttack(f);
  revisarAgarres(s);
  volar(s);
  moverCosas(s, machucones);
  resbalar(s);
  soltarCosas(s);
  separar(s);
  gastarMuebles(s, machucones);
  if (s.fase === 'pelea') reponer(s);
  peligrar(s);

  s.peleadores.forEach((p, i) => {
    reponerse(p);
    p.antes = botones[i]!;
    if (p.furia > 0) p.furia -= 1;
    if (p.ultimo) p.ultimo.ticks += 1;
  });
  cerrar(s);
}

/** Si lo dejan en paz un rato recupera algo, pero nunca lo que ya perdió para siempre. */
function reponerse(p: Peleador): void {
  const { f } = p;
  if (!vive(p)) return;
  p.entero += 1;
  if (p.entero <= TICKS_DE_AIRE || p.entero % TICKS_POR_PUNTO !== 0) return;
  if (f.health < p.techo) f.health += 1;
}

/* ---------- Los golpes ---------- */

/** Vida prestada mientras el motor de a dos resuelve: quién cae lo decide `cobrar`. */
const COLCHON = 10_000;

/** El golpe que está tirando `yo`, contra todos los que alcance. */
function pegar(s: Pelea, yo: number): void {
  const p = s.peleadores[yo]!;
  const { f } = p;
  const ataque = currentAttack(f, p.def);
  if (ataque === null) return resetHitConfirm(f);
  if (f.state === 'ko' || f.holding !== null) return;
  const tramo = hitSegmentIndex(f, p.def);
  if (tramo < 0) return;
  const agarra = f.attackSlot === 'grab';
  // El golpe al levantarse no tiene ranura, y también barre: es para salir de una ronda.
  const barre = f.attackSlot === null || BARREN.has(f.attackSlot);
  // Primero al que le apunta; después, de más cerca a más lejos.
  const otros = s.peleadores
    .map((o, j) => ({ o, j, lejos: j === p.blanco ? -1 : distancia(f, o.f) }))
    .filter(({ o, j }) => j !== yo && vive(o) && distancia(f, o.f) < 3.4)
    .sort((a, b) => a.lejos - b.lejos || a.j - b.j);
  const [linea, mira] = [f.line, f.facing];
  let toco = false;
  let primero: { linea: typeof linea; mira: typeof mira; vx: number } | null = null;
  for (const { o, j } of otros) {
    if (agarra && (o.preso !== null || o.agarre !== null)) continue;
    const eventos: EngineEvent[] = [];
    // De espaldas no se cubre nadie.
    const deEspaldas = canBlock(o.f) && coseno(o.f, f, mirada(o.f)) < 0;
    const guardia = o.f.state;
    const vida = o.f.health;
    const antes = { ...o.f.guard };
    o.f.health += COLCHON;
    if (deEspaldas) o.f.state = 'idle';
    o.f.cornered = isCornered(s.arena, o.f, f);
    resolveAttack(
      f,
      1,
      fichaDeGolpe(p),
      o.f,
      fichaDe(o),
      { tick: s.tick, round: 1, defenderInput: NEUTRAL_INPUT, guardPressure: 1 },
      eventos,
    );
    o.f.cornered = false;
    o.f.health = vida;
    if (deEspaldas && o.f.state === 'idle') o.f.state = guardia;
    if (f.holding !== null) return agarrar(s, yo, j);
    if (f.consumed.size === 0) continue;
    if (eventos.some((e) => e.type === 'block') && o.guardia <= VENTANA_DE_CONTRA) {
      Object.assign(o.f.guard, antes);
      return devolver(s, j, yo);
    }
    const remata =
      ataque.heavy || f.attackSlot === 'special' || f.attackSlot === null || p.furia > 0;
    contar(s, yo, j, eventos, remata || pegaArmado(p));
    // Entre uno o entre varios, a la larga cae: nadie se queda parado comiendo golpes para siempre.
    if (o.f.state === 'hit' && o.f.comboCount >= MAX_COMBO) voltear(o.f, 0.12);
    if (!barre) return;
    toco = true;
    primero ??= { linea: f.line, mira: f.facing, vx: f.vx };
    // El que sigue recibe el mismo golpe, como si fuera el primero.
    f.consumed.clear();
    f.line = linea;
    f.facing = mira;
    f.vx = 0;
  }
  if (!toco || !primero) return;
  markSegmentConsumed(f, tramo);
  f.line = primero.linea;
  f.facing = primero.mira;
  f.vx = primero.vx;
}

/** Se cubrió justo: el que pegaba queda grogui, y si tenía algo en la mano, se lo saca. */
function devolver(s: Pelea, yo: number, a: number): void {
  const [p, otro] = [s.peleadores[yo]!, s.peleadores[a]!];
  sacarle(s, a, yo);
  p.guardia = NUNCA;
  p.f.blockstun = 0;
  p.f.vx = 0;
  p.f.meter = addMeter(p.f.meter, BARRA_POR_CONTRA);
  interruptAttack(otro.f);
  mirarA(otro.f, p.f);
  const danio = lastimar(s, yo, a, CONTRAGOLPE);
  otro.f.state = 'hit';
  otro.f.stateTicks = 0;
  otro.f.hitstun = TICKS_DE_CONTRA;
  otro.f.vx = -otro.f.facing * 0.07;
  avisar(s, { tipo: 'contra', de: yo, a, danio });
}

/** Pasa lo que dijo el motor de a dos a lo de todos. Cubrirse cuesta vida, pero nunca la última. */
function contar(
  s: Pelea,
  de: number,
  a: number,
  eventos: readonly EngineEvent[],
  remata: boolean,
): void {
  for (const ev of eventos) {
    if (ev.type !== 'hit' && ev.type !== 'block' && ev.type !== 'guard_break') continue;
    const { f } = s.peleadores[a]!;
    const danio = cobrar(s, de, a, ev.damage ?? 0, remata && ev.type !== 'block');
    if (!vive(s.peleadores[a]!)) f.vy = 0.12;
    if (pegaArmado(s.peleadores[de]!)) gastar(s, de);
    avisar(s, {
      tipo: ev.type === 'hit' ? 'golpe' : ev.type === 'block' ? 'bloqueo' : 'guardia_rota',
      de,
      a,
      danio,
      ...(ev.slot ? { slot: ev.slot } : {}),
      ...(ev.quality ? { calidad: ev.quality } : {}),
    });
  }
}

/** La barra llena y los dos fuertes juntos: pega más, aguanta más y se saca a todos de encima. */
function enfurecerse(s: Pelea, yo: number): void {
  const p = s.peleadores[yo]!;
  p.f.xrayRequest = false;
  p.f.meter = 0;
  p.furia = TICKS_DE_FURIA;
  avisar(s, { tipo: 'furia', de: yo });
  s.peleadores.forEach((o, j) => {
    if (j === yo || !vive(o) || o.f.y > 0 || distancia(p.f, o.f) > GRITO) return;
    if (o.f.state === 'knockdown' || o.f.state === 'getup' || o.preso !== null) return;
    interruptAttack(o.f);
    mirarA(o.f, p.f);
    o.f.state = 'hit';
    o.f.stateTicks = 0;
    o.f.blockstun = 0;
    o.f.hitstun = TICKS_DEL_GRITO;
    o.f.vx = -o.f.facing * FUERZA_DEL_GRITO;
  });
}

/* ---------- Contra las cosas ---------- */

/** Lo que pasa cuando un golpe o un lanzamiento lo manda contra algo. */
function chocar(s: Pelea, yo: number, machucones: Machucon[]): void {
  const p = s.peleadores[yo]!;
  const { f, vuelo } = p;
  if (f.ramSignal !== null) machucones.push({ id: f.ramSignal, fuerza: WEAR_LIGHT, de: yo });
  f.ramSignal = null;
  const contra = f.crashSignal;
  f.crashSignal = null;
  if (contra === null) return;
  const autor = vuelo?.de ?? (p.ultimo && p.ultimo.ticks < TICKS * 2 ? p.ultimo.quien : yo);
  if (contra.id === null && s.conGente) {
    // La gente lo ataja, lo tiene un ratito servido y lo manda de vuelta.
    p.vuelo = null;
    if (!vive(p)) return;
    f.y = 0;
    f.vy = 0;
    f.vx = 0;
    f.state = 'hit';
    f.stateTicks = 0;
    f.hitstun = TICKS_AGARRADO_POR_LA_GENTE;
    f.crashed = true;
    f.comboCount = 0;
    // Lo dan vuelta, de frente a la pelea.
    mirarA(f, medioDe(s.arena));
    p.gente = TICKS_AGARRADO_POR_LA_GENTE;
    avisar(s, { tipo: 'gente', de: autor, a: yo });
    return;
  }
  if (contra.id !== null)
    machucones.push({
      id: contra.id,
      fuerza: f.state === 'knockdown' ? Infinity : WEAR_HEAVY,
      de: autor,
      cuerpo: { quien: yo, vx: contra.vx },
    });
  const conFuria = vuelo && s.peleadores[vuelo.de]!.furia > 0;
  const danio = vuelo
    ? lastimar(s, autor, yo, conFuria ? PORRAZO_CON_FURIA : PORRAZO, true)
    : raspar(s, autor, yo);
  if (f.state === 'hit') f.hitstun += CRASH_HITSTUN;
  avisar(s, { tipo: 'choque', de: autor, a: yo, danio, que: contra.name });
}

const medioDe = (a: DepthArena) => ({ x: (a.xMin + a.xMax) / 2, z: (a.zMin + a.zMax) / 2 });

/** Lo tiene la gente: tironeando se suelta antes, y al final lo empujan al medio. */
function soltarseDeLaGente(s: Pelea, yo: number, bits: number): void {
  const p = s.peleadores[yo]!;
  const { f } = p;
  if (p.gente === 0) return;
  if (f.state !== 'hit') {
    p.gente = 0;
    return;
  }
  const nuevos = bits & ~p.antes & ~CPU;
  p.gente = Math.max(0, p.gente - 1 - (nuevos ? TIRON : 0));
  if (p.gente > 0) {
    f.vx = 0;
    f.hitstun = Math.max(f.hitstun, 2);
    return;
  }
  mirarA(f, medioDe(s.arena));
  f.hitstun = 10;
  f.vx = f.facing * EMPUJON_DE_GENTE;
}

/** Un golpe común lo llevó hasta ahí: duele un poco, pero no baja a nadie. */
function raspar(s: Pelea, de: number, a: number): number {
  const { f } = s.peleadores[a]!;
  const danio = Math.min(CRASH_DAMAGE, Math.max(0, f.health - 1));
  f.health -= danio;
  anotarDanio(s, de, a, danio);
  return danio;
}

/** Nadie se atraviesa. En el aire o tirados en el piso, sí: se les pasa por arriba. */
function separar(s: Pelea): void {
  const n = s.peleadores.length;
  for (let vuelta = 0; vuelta < 2; vuelta++)
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const [a, b] = [s.peleadores[i]!, s.peleadores[j]!];
        if (a.f.y > 0 || b.f.y > 0 || !ocupa(a) || !ocupa(b)) continue;
        if (a.preso === j || b.preso === i) continue;
        const lugar = a.f.pushBox.halfWidth + b.f.pushBox.halfWidth;
        const lejos = distancia(a.f, b.f);
        if (lejos >= lugar) continue;
        // Se abren de a poco, así el que se levanta entre otros no los hace saltar.
        separateOnFloor(a.f, b.f, Math.min(lugar, lejos + 0.12), s.arena);
        for (const [f, otro] of [
          [a.f, b.f],
          [b.f, a.f],
        ] as const)
          if (f.dash?.kind === 'run' && coseno(f, otro, mirada(f)) > 0.6) f.dash = null;
      }
}
const ocupa = (p: Peleador): boolean => p.f.state !== 'knockdown' && p.f.state !== 'ko';

/* ---------- Quién queda ---------- */

/** Reparte los puestos de los que cayeron en este tick y mira si ya terminó. */
function cerrar(s: Pelea): void {
  const quedan = cuantosViven(s);
  s.peleadores.forEach((p, i) => {
    if (vive(p) || p.puesto !== null) return;
    // Los que caen juntos comparten el puesto.
    p.puesto = quedan + 1;
    const autor = p.ultimo && p.ultimo.quien !== i ? p.ultimo.quien : null;
    if (autor !== null) {
      const a = s.peleadores[autor]!;
      a.bajados += 1;
      a.f.meter = addMeter(a.f.meter, BARRA_POR_BAJAR);
    }
    avisar(s, { tipo: 'eliminado', de: autor ?? i, a: i });
  });
  if (s.fase !== 'pelea') return;
  const porTiempo = s.limite > 0 && s.faseTicks >= s.limite;
  if (quedan > 1 && !porTiempo) return;
  if (quedan > 1) ordenarPorVida(s);
  const ganador = s.peleadores.findIndex((p) => vive(p) && (p.puesto === null || p.puesto === 1));
  s.ganador = ganador < 0 ? null : ganador;
  if (ganador >= 0) s.peleadores[ganador]!.puesto = 1;
  s.fase = 'fin';
  s.faseTicks = 0;
  avisar(s, { tipo: 'fin', de: Math.max(0, ganador), calidad: porTiempo ? 'tiempo' : 'ko' });
}

/** Se acabó el tiempo: primero el más entero y, si están iguales, el que más pegó. */
function ordenarPorVida(s: Pelea): void {
  s.peleadores
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => vive(p))
    .sort(
      (a, b) =>
        b.p.f.health * a.p.f.maxHealth - a.p.f.health * b.p.f.maxHealth ||
        b.p.hecho - a.p.hecho ||
        a.i - b.i,
    )
    .forEach(({ p }, k) => (p.puesto = k + 1));
}
