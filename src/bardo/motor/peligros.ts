/**
 * A mitad de la pelea el lugar cambia: en la oficina se viene el techo abajo y rompe los muebles, en la escuela
 * la gente tira los bancos y en la plaza arranca la pirotecnia. Desde ahí caen cosas hasta el final, cada vez
 * más seguido. Siempre se ve la sombra antes, y una apunta a donde hay alguien: no conviene quedarse quieto.
 */
import { isFree } from '../../engine/depth';
import { canBeHit } from '../../engine/fighter';
import { sortear } from '../../carreras/motor/azar';
import {
  CAMBIA_A_LOS,
  CAMBIA_CON,
  ENTRE_TANDAS,
  ENTRE_TANDAS_MINIMO,
  GOLPE_DE_PELIGRO,
  MAX_PELIGROS,
  RADIO_DE_PELIGRO,
  TICKS_DE_AVISO,
} from './constantes';
import { avisar, lastimar, voltear } from './golpes';
import { distancia, mirarA, vive } from './sentidos';
import type { Pelea } from './tipos';

/** Con qué se dio el que no se corrió. */
export const DE_ARRIBA = 'lo de arriba';

/** ¿Ya va por la mitad? Se mide por lo que perdieron entre todos, o por el reloj si se cuidan mucho. */
function vaPorLaMitad(s: Pelea): boolean {
  const aLos = s.limite > 0 ? Math.min(CAMBIA_A_LOS, s.limite / 2) : CAMBIA_A_LOS;
  if (s.faseTicks >= aLos) return true;
  const suma = (de: (f: Pelea['peleadores'][number]['f']) => number) =>
    s.peleadores.reduce((n, p) => n + de(p.f), 0);
  return suma((f) => f.health) <= suma((f) => f.maxHealth) * (1 - CAMBIA_CON);
}

export function peligrar(s: Pelea): void {
  if (s.fase !== 'pelea') {
    s.peligros = [];
    return;
  }
  if (s.cambio === 0 && vaPorLaMitad(s)) cambiar(s);
  if (s.cambio === 0) return;
  for (const p of s.peligros) p.ticks -= 1;
  for (const p of s.peligros) if (p.ticks <= 0) caer(s, p);
  s.peligros = s.peligros.filter((p) => p.ticks > 0);
  if (--s.proximaTanda <= 0) tanda(s);
}

function cambiar(s: Pelea): void {
  s.cambio = Math.max(1, s.faseTicks);
  s.proximaTanda = 50;
  avisar(s, { tipo: 'cambia', de: 0 });
  // Bajo techo, los muebles quedan abajo de los escombros: el piso se abre.
  if (!s.conGente)
    s.arena = { ...s.arena, obstacles: s.arena.obstacles.filter((o) => o.toughness === undefined) };
}

/** Una donde está alguien, y otras al azar según cuántos queden. */
function tanda(s: Pelea): void {
  const rato = s.faseTicks - s.cambio;
  s.proximaTanda = Math.max(ENTRE_TANDAS_MINIMO, Math.round(ENTRE_TANDAS - rato * 0.04));
  const vivos = s.peleadores.filter(vive);
  const uno = vivos[Math.floor(sortear(s) * vivos.length)];
  if (uno) poner(s, uno.f.x, uno.f.z);
  const { xMin, xMax, zMin, zMax } = s.arena;
  for (let i = 0; i < 1 + Math.floor(vivos.length / 3); i++)
    poner(
      s,
      xMin + 0.8 + sortear(s) * (xMax - xMin - 1.6),
      zMin + 0.8 + sortear(s) * (zMax - zMin - 1.6),
    );
}

function poner(s: Pelea, x: number, z: number): void {
  if (s.peligros.length >= MAX_PELIGROS || !isFree(s.arena, { x, z })) return;
  // Una arriba de la otra no se distinguen.
  if (s.peligros.some((p) => distancia(p, { x, z }) < RADIO_DE_PELIGRO)) return;
  s.peligros.push({ id: `peligro-${s.serie++}`, x, z, ticks: TICKS_DE_AVISO });
}

function caer(s: Pelea, p: Pelea['peligros'][number]): void {
  avisar(s, { tipo: 'cae', de: 0, que: p.id, x: p.x, z: p.z });
  s.peleadores.forEach((o, i) => {
    if (!vive(o) || !canBeHit(o.f) || distancia(o.f, p) > RADIO_DE_PELIGRO) return;
    // Si alguien lo dejó ahí, la baja es de ese.
    const de = o.ultimo && o.ultimo.ticks < 180 ? o.ultimo.quien : i;
    const danio = lastimar(s, i, i, GOLPE_DE_PELIGRO, true);
    if (distancia(o.f, p) > 0.05) mirarA(o.f, p);
    if (vive(o)) voltear(o.f, 0.13);
    else o.f.vy = 0.13;
    o.f.comboCount = 0;
    o.f.vx = -o.f.facing * 0.1;
    avisar(s, { tipo: 'choque', de, a: i, danio, que: DE_ARRIBA });
  });
}

/** Está abajo de algo que va a caer: para dónde correrse, o `null`. */
export function huirDe(s: Pelea, yo: number): { x: number; z: number } | null {
  const { f } = s.peleadores[yo]!;
  for (const p of s.peligros) {
    const lejos = distancia(f, p);
    if (lejos > RADIO_DE_PELIGRO + 0.35) continue;
    return lejos < 0.05 ? { x: 1, z: 0 } : { x: (f.x - p.x) / lejos, z: (f.z - p.z) / lejos };
  }
  return null;
}
