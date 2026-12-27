/**
 * De los botones de cada uno a lo que entiende el motor de siempre. Allá se pelea sobre una línea, con el
 * rival siempre de frente; acá cada uno camina para donde quiere y se da vuelta solo al pegar. Por eso
 * "adelante" se arma en cada tick: primero se lo gira, después se le dice que avance.
 */
import { GROUND_FRICTION, INPUT_BUFFER_TICKS, DASH_TAP_TICKS } from '../../engine/constants';
import { advanceFighter, attackPhase, beginAttack, currentAttack } from '../../engine/fighter';
import type { ArenaBounds, Fighter, GrabAction } from '../../engine/fighter';
import { NEUTRAL_INPUT } from '../../engine/types';
import type { FloorVector, InputFrame } from '../../engine/types';
import { deBits } from '../../online/entradas';
import {
  ALCANCE_DE_AGARRE,
  ALCANCE_DE_APUNTAR,
  PASO_DESDE,
  ENTRE_CONTRAS,
  PASO_MAXIMO,
  TICKS_DE_RESPIRO,
} from './constantes';
import { aMano, pedir, puedePedir } from './cosas';
import { fichaDe } from './golpes';
import {
  apuntar,
  cambiarDeBlanco,
  coseno,
  direccionDe,
  distancia,
  mirada,
  mirarA,
  mirarHacia,
  numeroDe,
  vive,
} from './sentidos';
import type { Peleador, Pelea } from './tipos';

type Entrada = { -readonly [K in keyof InputFrame]: InputFrame[K] };

const GOLPES = ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy'] as const;

/** Parado o caminando: puede hacer lo que quiera. */
export const libre = (f: Fighter): boolean =>
  (f.state === 'idle' || f.state === 'walk' || f.state === 'block' || f.state === 'crouch') &&
  f.y === 0 &&
  f.attackSlot === null &&
  f.hitstun === 0 &&
  f.blockstun === 0 &&
  !f.grabbed &&
  f.holding === null;

/** "Hace mucho", para los relojes que no hace falta seguir contando. */
export const NUNCA = 9999;

/** ¿Lo puede agarrar ya? */
const agarrable = (p: Peleador, otro: Peleador): boolean =>
  vive(otro) &&
  otro.preso === null &&
  otro.agarre === null &&
  otro.f.y === 0 &&
  otro.f.safeTicks === 0 &&
  otro.f.state !== 'knockdown' &&
  otro.f.state !== 'getup' &&
  distancia(p.f, otro.f) <= ALCANCE_DE_AGARRE;

/** Dos toques para el mismo lado, o el botón de correr, y corre hasta que suelte. */
function leerCorrida(p: Peleador, d: FloorVector | null, boton: boolean): void {
  const dir = numeroDe(d);
  const antes = numeroDe(direccionDe(deBits(p.antes)));
  p.toque.ticks += 1;
  if (dir === 0) p.corre = false;
  else if (antes === 0) {
    if (p.toque.dir === dir && p.toque.ticks <= DASH_TAP_TICKS) p.corre = true;
    p.toque = { dir, ticks: 0 };
  }
  if (dir !== 0 && boton) p.corre = true;
}

/** Arriba o abajo de la línea del que está en el piso, para elegir para dónde rueda. */
function rodar(f: Fighter, d: FloorVector, e: Entrada): void {
  const l = f.line!;
  const largo = d.x * l.x + d.z * l.z;
  const costado = d.x * l.z - d.z * l.x;
  if (Math.abs(largo) >= Math.abs(costado)) {
    e.right = largo > 0;
    e.left = largo < 0;
  } else {
    e.sideIn = costado > 0;
    e.sideOut = costado < 0;
  }
}

/** El especial con un solo botón: se arma acá la secuencia que pide la ficha. */
function especial(p: Peleador, cual: number, e: Entrada, antes: Entrada): void {
  const extra = p.def.extraSpecials?.[cual]?.input;
  const pide = extra ?? p.def.specialInput;
  if (!pide || p.f.y > 0) return;
  p.f.motionHistory = [...pide.motion];
  const boton =
    pide.button === 'punch' ? 'punchHeavy' : pide.button === 'kick' ? 'kickHeavy' : pide.button;
  e[boton] = true;
  antes[boton] = false;
}

/** Cuánto se estira para llegar al que quedó un poco lejos. */
function estirarse(p: Peleador, otro: Peleador | undefined): void {
  const { f } = p;
  const ataque = currentAttack(f, p.def);
  if (!otro || !ataque || ataque.advance || f.airAttack || f.extraSpecial !== null) return;
  const falta = distancia(f, otro.f) - PASO_DESDE;
  if (falta <= 0 || falta > ALCANCE_DE_APUNTAR - PASO_DESDE) return;
  if (coseno(f, otro.f, mirada(f)) < 0.7) return;
  const vx = Math.min(PASO_MAXIMO, falta * (1 - GROUND_FRICTION));
  if (Math.abs(f.vx) < vx) f.vx = f.facing * vx;
}

export function mover(s: Pelea, yo: number, bits: number, arena: ArenaBounds): void {
  const p = s.peleadores[yo]!;
  const { f } = p;
  const ahora = deBits(bits);
  const previo = deBits(p.antes);
  const toca = (b: keyof InputFrame) => !!ahora[b] && !previo[b];
  const d = direccionDe(ahora);
  const e: Entrada = { ...NEUTRAL_INPUT, sideIn: false, sideOut: false };
  const antes: Entrada = { ...e };
  let accion: GrabAction = 'none';

  // Lo que el motor lee de las direcciones por su cuenta no va: acá significan otra cosa.
  f.tap = f.sideTap = f.sideQueued = f.sideLast = null;
  f.sideHeld = 0;
  f.motionHistory = [];

  leerCorrida(p, d, !!ahora.sideOut);
  p.salto = toca('sideIn') ? INPUT_BUFFER_TICKS : Math.max(0, p.salto - 1);
  if (toca('tag')) cambiarDeBlanco(s, yo);
  if (toca('block')) {
    p.guardia = p.cubierto >= ENTRE_CONTRAS ? 0 : NUNCA;
    p.cubierto = 0;
  } else {
    p.guardia = ahora.block ? Math.min(NUNCA, p.guardia + 1) : NUNCA;
    p.cubierto = Math.min(NUNCA, p.cubierto + 1);
  }

  const puede = libre(f);
  if (puede || p.blanco === null || !vive(s.peleadores[p.blanco]!)) p.blanco = apuntar(s, yo, d);
  const blanco = p.blanco === null ? undefined : s.peleadores[p.blanco];
  const cerca = blanco && distancia(f, blanco.f) < ALCANCE_DE_APUNTAR ? blanco : undefined;

  // Los golpes: cubriéndose, los mismos botones son el gancho, la barrida y los especiales.
  const pega = GOLPES.some(toca);
  if (ahora.block && pega) {
    e.down = antes.down = toca('punchLight') || toca('kickLight');
    e.punchLight = toca('punchLight');
    e.kickLight = !e.punchLight && toca('kickLight');
    if (!e.down) especial(p, toca('punchHeavy') ? -1 : 0, e, antes);
  } else
    for (const b of GOLPES) {
      e[b] = ahora[b];
      antes[b] = previo[b];
    }

  if (puede) {
    if (pega) {
      if (cerca) mirarA(f, cerca.f);
      else if (d) mirarHacia(f, d);
    } else if (toca('grab')) accion = agarrarAlgo(s, p, cerca, blanco, d, e);
    else if (p.salto > 0) {
      p.salto = 0;
      // El salto va para donde aprieta; si ahí hay alguien, le cae encima.
      if (d) mirarHacia(f, d);
      if (d && cerca && coseno(f, cerca.f, d) > 0.75) mirarA(f, cerca.f);
      e.up = antes.up = true;
      if (d) e[f.facing === 1 ? 'right' : 'left'] = true;
    } else if (ahora.block) {
      if (blanco) mirarA(f, blanco.f);
      e.block = true;
      f.dash = null;
    } else if (d) {
      mirarHacia(f, d);
      e[f.facing === 1 ? 'right' : 'left'] = true;
      if (!p.corre) f.dash = null;
      else if (f.dash?.kind === 'run') f.dash.dir = f.facing;
      else f.dashQueued = { dir: f.facing, ticks: INPUT_BUFFER_TICKS };
    }
  } else if (f.state === 'knockdown') {
    if (d) rodar(f, d, e);
  } else if (f.y > 0) {
    e.up = !!ahora.sideIn;
    antes.up = true;
  } else {
    e.block = ahora.block && !pega;
    // Mientras arma el golpe lo sigue con la vista: no le pega al aire porque el otro dio un paso.
    const ataque = currentAttack(f, p.def);
    if (ataque && cerca && !f.airAttack && attackPhase(ataque.frames, f.attackTick) === 'startup')
      mirarA(f, cerca.f);
  }

  const seLevantaba = f.state === 'getup';
  const tirado = f.state === 'ko' || p.vuelo !== null;
  if (tirado) seguirVolando(p);
  advanceFighter(f, fichaDe(p), e, antes, arena, accion);
  if (p.vuelo && f.state !== 'knockdown' && f.state !== 'ko') p.vuelo = null;
  if (seLevantaba && f.state === 'idle') f.safeTicks = TICKS_DE_RESPIRO;
  if (f.state === 'attack' && f.attackTick <= 1 && f.xrayTick === null) estirarse(p, cerca);
}

/** H: tira lo que tiene, agarra al que está al lado o levanta lo que hay en el piso. */
function agarrarAlgo(
  s: Pelea,
  p: Peleador,
  cerca: Peleador | undefined,
  blanco: Peleador | undefined,
  d: FloorVector | null,
  e: Entrada,
): GrabAction {
  const { f } = p;
  if (f.heldProp !== null) {
    if (blanco && (!d || coseno(f, blanco.f, d) > 0.5)) mirarA(f, blanco.f);
    else if (d) mirarHacia(f, d);
    e.grab = true;
    return 'throw_prop';
  }
  if (!(cerca && agarrable(p, cerca)) && aMano(s, f)) {
    e.grab = true;
    return 'pickup';
  }
  if (cerca) mirarA(f, cerca.f);
  else if (d) mirarHacia(f, d);
  if (!(cerca && agarrable(p, cerca)) && puedePedir(s, f)) {
    pedir(s, s.peleadores.indexOf(p));
    return 'none';
  }
  beginAttack(f, 'grab');
  return 'none';
}

/** Volando mantiene la velocidad; caído ya sin vida, se frena contra el piso. */
function seguirVolando(p: Peleador): void {
  const { f, vuelo } = p;
  if (vuelo) {
    vuelo.ticks -= 1;
    if (vuelo.ticks <= 0) p.vuelo = null;
    // El motor frena al que está cayendo; el K.O., no.
    f.vx = f.state === 'ko' ? vuelo.vx : vuelo.vx / GROUND_FRICTION;
  } else if (f.y === 0) {
    f.vx *= GROUND_FRICTION;
    f.side = 0;
  }
}
