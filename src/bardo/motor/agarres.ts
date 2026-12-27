/**
 * Agarrar a uno, arrastrarlo, darle con la rodilla y tirarlo contra lo que haya. El motor de siempre deja
 * quietos a los dos mientras dura (`grabbed` y `holding`): acá se decide qué pasa en el medio.
 */
import { isFree, slide } from '../../engine/depth';
import { canBeHit, currentAttack } from '../../engine/fighter';
import type { FloorVector } from '../../engine/types';
import { deBits } from '../../online/entradas';
import {
  ALTO_DE_VUELO,
  ANCHO_DE_ATROPELLO,
  ARRASTRE,
  ATROPELLO,
  BRAZO,
  ESTAMPADA,
  ESTAMPADA_CON_FURIA,
  FORCEJEO,
  GOLPE_DEL_QUE_ATROPELLA,
  LANZAMIENTO,
  MAX_RODILLAZOS,
  RODILLAZO,
  TICKS_DE_AGARRE,
  TICKS_DE_VUELO,
  TICKS_DE_ZAFAR,
  TICKS_ENTRE_RODILLAZOS,
  VUELO,
  VUELO_CON_FURIA,
} from './constantes';
import { anotarDanio, avisar, lastimar, matar, voltear } from './golpes';
import { direccionDe, distancia, mirada, mirarA, mirarHacia, vive } from './sentidos';
import type { Pelea } from './tipos';

/** El golpe `grab` del motor enganchó a `quien`. */
export function agarrar(s: Pelea, yo: number, quien: number): void {
  s.peleadores[yo]!.agarre = { quien, ticks: 0, golpes: 0, espera: 10 };
  s.peleadores[quien]!.preso = yo;
  s.peleadores[quien]!.vuelo = null;
  avisar(s, { tipo: 'agarre', de: yo, a: quien });
}

/** Lo suelta y paga la recuperación del agarre. El otro queda como esté. */
export function soltar(s: Pelea, yo: number): void {
  const p = s.peleadores[yo]!;
  if (!p.agarre) return;
  const v = s.peleadores[p.agarre.quien]!;
  p.agarre = null;
  p.f.holding = null;
  v.preso = null;
  v.f.grabbed = false;
  const ataque = currentAttack(p.f, p.def);
  if (p.f.state === 'attack' && ataque)
    p.f.attackTick = ataque.frames.startup + ataque.frames.active;
}

/** Sigue siendo un agarre: nadie le pegó al que agarra ni volteó al agarrado. */
const sigueAgarrado = (s: Pelea, yo: number): boolean => {
  const { f, agarre } = s.peleadores[yo]!;
  const v = s.peleadores[agarre!.quien]!;
  return (
    f.state === 'attack' &&
    f.attackSlot === 'grab' &&
    f.holding !== null &&
    v.preso === yo &&
    v.f.grabbed &&
    v.f.state === 'hit'
  );
};

export function revisarAgarres(s: Pelea): void {
  s.peleadores.forEach((p, i) => {
    if (p.agarre && !sigueAgarrado(s, i)) {
      const v = s.peleadores[p.agarre.quien]!;
      soltar(s, i);
      if (v.f.state === 'hit') v.f.hitstun = Math.max(v.f.hitstun, 8);
    }
  });
}

/** Zafa: los dos salen para atrás y ninguno puede pegar por un instante. */
function zafar(s: Pelea, yo: number): void {
  const p = s.peleadores[yo]!;
  const { quien } = p.agarre!;
  const v = s.peleadores[quien]!;
  soltar(s, yo);
  for (const [f, otro] of [
    [p.f, v.f],
    [v.f, p.f],
  ] as const) {
    f.attackSlot = null;
    f.attackTick = 0;
    f.activeAttackId = null;
    f.state = 'hit';
    f.stateTicks = 0;
    mirarA(f, otro);
    f.vx = -f.facing * 0.14;
  }
  // El que zafó se recupera antes: puede aprovechar.
  v.f.hitstun = 8;
  p.f.hitstun = 18;
  avisar(s, { tipo: 'zafar', de: quien, a: yo });
}

function rodillazo(s: Pelea, yo: number): void {
  const p = s.peleadores[yo]!;
  const a = p.agarre!;
  a.golpes += 1;
  a.espera = TICKS_ENTRE_RODILLAZOS;
  const danio = lastimar(s, yo, a.quien, RODILLAZO);
  avisar(s, { tipo: 'rodillazo', de: yo, a: a.quien, danio });
}

/** Lo levanta y lo clava contra el piso ahí mismo. */
function estampar(s: Pelea, yo: number): void {
  const p = s.peleadores[yo]!;
  const { quien } = p.agarre!;
  const v = s.peleadores[quien]!;
  const conFuria = p.furia > 0;
  soltar(s, yo);
  const danio = lastimar(s, yo, quien, conFuria ? ESTAMPADA_CON_FURIA : ESTAMPADA);
  if (vive(v)) voltear(v.f, 0.13);
  else v.f.vy = 0.13;
  v.f.comboCount = 0;
  v.f.vx = 0;
  avisar(s, {
    tipo: 'estampar',
    de: yo,
    a: quien,
    danio,
    calidad: conFuria ? 'furia' : 'comun',
  });
}

/** Lo revolea hacia `d`. Si en el camino hay algo, o alguien, lo resuelven `volar` y los choques. */
function lanzar(s: Pelea, yo: number, d: FloorVector): void {
  const p = s.peleadores[yo]!;
  const { quien } = p.agarre!;
  const v = s.peleadores[quien]!;
  soltar(s, yo);
  mirarHacia(p.f, d);
  const danio = lastimar(s, yo, quien, LANZAMIENTO);
  // Sale de espaldas: mirando al que lo tiró.
  mirarHacia(v.f, { x: -d.x, z: -d.z });
  if (vive(v)) voltear(v.f, 0.06);
  else v.f.vy = 0.06;
  v.f.y = ALTO_DE_VUELO;
  v.f.comboCount = 0;
  v.f.crashed = false;
  v.vuelo = {
    de: yo,
    ticks: TICKS_DE_VUELO,
    vx: -v.f.facing * (p.furia > 0 ? VUELO_CON_FURIA : VUELO),
    tocados: [yo, quien],
  };
  avisar(s, { tipo: 'lanzar', de: yo, a: quien, danio });
}

const BOTONES = ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy', 'grab', 'sideIn'] as const;

/** Un tick de cada agarre: el forcejeo, lo que hace el que agarra y el arrastre. */
export function sostener(s: Pelea, bits: readonly number[]): void {
  revisarAgarres(s);
  s.peleadores.forEach((p, yo) => {
    const a = p.agarre;
    if (!a) return;
    const v = s.peleadores[a.quien]!;
    const [suyo, suyoAntes] = [deBits(bits[a.quien]!), deBits(v.antes)];
    a.ticks += 1;
    if (a.espera > 0) a.espera -= 1;
    for (const b of BOTONES) if (suyo[b] && !suyoAntes[b]) a.ticks += FORCEJEO;
    const deUna =
      suyo.grab && !suyoAntes.grab && a.golpes === 0 && a.ticks <= TICKS_DE_ZAFAR + FORCEJEO;
    if (deUna || a.ticks >= TICKS_DE_AGARRE) return zafar(s, yo);

    const [mio, mioAntes] = [deBits(bits[yo]!), deBits(p.antes)];
    const toca = (b: (typeof BOTONES)[number]) => mio[b] && !mioAntes[b];
    const d = direccionDe(mio);
    if (a.espera === 0) {
      if (toca('punchHeavy')) return estampar(s, yo);
      if (toca('grab') || toca('kickHeavy')) return lanzar(s, yo, d ?? mirada(p.f));
      if (toca('punchLight') || toca('kickLight')) {
        rodillazo(s, yo);
        if (!vive(v)) return soltar(s, yo);
        // Al último lo termina solo: si no, se quedaría ahí hasta que zafe.
        if (a.golpes >= MAX_RODILLAZOS) return lanzar(s, yo, d ?? mirada(p.f));
      }
    }
    arrastrar(s, yo, d);
  });
}

/** Los dos se mueven juntos; si a uno lo frena algo, no se mueve ninguno. */
function arrastrar(s: Pelea, yo: number, d: FloorVector | null): void {
  const p = s.peleadores[yo]!;
  const v = s.peleadores[p.agarre!.quien]!;
  const mira = mirada(p.f);
  const antes = { x: p.f.x, z: p.f.z };
  if (d) {
    const paso = p.f.walkSpeed * ARRASTRE;
    slide(s.arena, p.f, d.x * paso, d.z * paso);
  }
  const lugar = { x: p.f.x + mira.x * BRAZO, z: p.f.z + mira.z * BRAZO };
  if (!isFree(s.arena, lugar)) {
    p.f.x = antes.x;
    p.f.z = antes.z;
    // Contra la pared lo tiene igual, un poco más apretado.
    slide(s.arena, v.f, p.f.x + mira.x * BRAZO - v.f.x, p.f.z + mira.z * BRAZO - v.f.z);
  } else {
    v.f.x = lugar.x;
    v.f.z = lugar.z;
  }
  v.f.y = 0;
  mirarA(v.f, p.f);
}

/** El que va volando se lleva puestos a los que estén en el camino. */
export function volar(s: Pelea): void {
  s.peleadores.forEach((v, i) => {
    const { vuelo } = v;
    if (!vuelo) return;
    s.peleadores.forEach((otro, j) => {
      if (vuelo.tocados.includes(j) || !vive(otro) || !canBeHit(otro.f)) return;
      if (otro.f.y > 1.3 || distancia(v.f, otro.f) > ANCHO_DE_ATROPELLO) return;
      vuelo.tocados.push(j);
      const danio = lastimar(s, vuelo.de, j, ATROPELLO);
      mirarA(otro.f, v.f);
      if (vive(otro)) voltear(otro.f, 0.1);
      otro.f.vx = -otro.f.facing * 0.12;
      avisar(s, { tipo: 'atropello', de: vuelo.de, a: j, danio });
      const propio = Math.min(GOLPE_DEL_QUE_ATROPELLA, v.f.health);
      if (propio > 0) {
        v.f.health -= propio;
        anotarDanio(s, vuelo.de, i, propio);
        if (v.f.health <= 0) matar(v.f);
      }
      vuelo.vx *= 0.6;
    });
  });
}
