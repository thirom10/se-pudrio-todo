/**
 * Copiar una pelea, resumirla en un número y pasarla a texto. Lo usa el online: guarda la que ya no cambia
 * y rehace desde ahí la que se ve. Si a `Pelea` se le suma algo que cambia por adentro, va acá.
 */
import { cloneFighter, createFighter } from '../../engine/fighter';
import type { Fighter } from '../../engine/fighter';
import type { FighterDefinition } from '../../engine/types';
import { cosaDe } from './cosas';
import type { Agarre, Mancha, Peleador, Pelea, Peligro, Vuelo } from './tipos';

const copiarPeleador = (p: Peleador): Peleador => ({
  ...p,
  f: cloneFighter(p.f),
  toque: { ...p.toque },
  agarre: p.agarre && { ...p.agarre },
  vuelo: p.vuelo && { ...p.vuelo, tocados: [...p.vuelo.tocados] },
  ultimo: p.ultimo && { ...p.ultimo },
  piloto: { ...p.piloto },
});

/** Deja `a` igual que `de`. El piso se comparte: el motor lo reemplaza entero, nunca lo cambia por adentro. */
export function copiarPelea(de: Pelea, a: Pelea): void {
  Object.assign(a, de, {
    peleadores: de.peleadores.map(copiarPeleador),
    cosas: de.cosas.map((c) => ({ ...c })),
    manchas: de.manchas.map((m) => ({ ...m })),
    peligros: de.peligros.map((p) => ({ ...p })),
  });
}

/** El estado como texto, sin las fichas. */
export const aTexto = (s: Pelea): string =>
  JSON.stringify({
    ...s,
    sucesos: undefined,
    peleadores: s.peleadores.map((p) => ({
      ...p,
      def: undefined,
      furioso: undefined,
      armado: undefined,
      armadoFurioso: undefined,
      f: { ...p.f, consumed: [...p.f.consumed] },
    })),
  });

/** Número que resume todo el estado: si a dos compus les da distinto, están viendo otra pelea. */
export function huellaDe(s: Pelea): number {
  const texto = aTexto(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/* ---------- Leer la que manda otra compu ---------- */

const LARGO_DE_LISTA = 60;
const TOQUE = { dir: 0, ticks: 0 };
const LINEA = { x: 0, z: 0 };

/** Qué forma tienen los campos que pueden ser `null` o listas, para revisar lo que llega. */
const FORMAS: Readonly<Record<string, unknown>> = {
  // Del luchador
  attackSlot: '',
  activeAttackId: '',
  xrayTick: 0,
  xrayPending: { slot: '', ticks: 0 },
  chainBuffer: { slot: '', ticks: 0 },
  inputBuffer: { slot: '', ticks: 0 },
  holding: 0,
  heldProp: '',
  propRequest: '',
  getupKind: '',
  getupChoice: '',
  extraSpecial: 0,
  specialId: '',
  projectileSignal: 0,
  tap: TOQUE,
  dashQueued: TOQUE,
  dash: { kind: '', dir: 0, ticks: 0 },
  easy: { from: '', step: 0 },
  line: LINEA,
  sideTap: TOQUE,
  sideQueued: TOQUE,
  sideLast: TOQUE,
  crashSignal: { name: '', vx: 0 },
  ramSignal: '',
  consumed: [0],
  consumedSegments: [0],
  chainUsed: [''],
  motionHistory: [''],
  struck: [''],
  // De cada uno
  blanco: 0,
  agarre: { quien: 0, ticks: 0, golpes: 0, espera: 0 } satisfies Agarre,
  preso: 0,
  vuelo: { de: 0, ticks: 0, vx: 0, tocados: [0] } satisfies Vuelo,
  ultimo: { quien: 0, ticks: 0 },
  puesto: 0,
  // De la pelea
  ganador: 0,
  cosas: [cosaDe({ id: '', x: 0 })],
  manchas: [{ id: '', x: 0, z: 0, ticksLeft: 0, immune: [0] } satisfies Mancha],
  peligros: [{ id: '', x: 0, z: 0, ticks: 0 } satisfies Peligro],
  holder: 0,
  owner: 0,
  hazard: '',
  immune: [0],
  tocados: [0],
  obstacles: [{ id: '', x: 0, z: 0, height: 0 }],
};

const esObjeto = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/** Los mismos campos y del mismo tipo que `modelo`. Los que pueden faltar, según `FORMAS`. */
function mismaForma(modelo: unknown, dato: unknown, clave = ''): boolean {
  const forma = FORMAS[clave];
  if (forma !== undefined && !Array.isArray(forma))
    return (
      dato === null ||
      (typeof forma === 'object' ? tiene(forma, dato) : typeof dato === typeof forma)
    );
  if (Array.isArray(forma))
    return (
      Array.isArray(dato) &&
      dato.length <= LARGO_DE_LISTA &&
      dato.every((x) => (esObjeto(forma[0]) ? tiene(forma[0], x) : typeof x === typeof forma[0]))
    );
  if (Array.isArray(modelo))
    return (
      Array.isArray(dato) &&
      dato.length === modelo.length &&
      dato.every((x, i) => mismaForma(modelo[i], x))
    );
  if (esObjeto(modelo))
    return (
      esObjeto(dato) &&
      Object.keys(dato).every((k) => k in modelo) &&
      Object.keys(modelo).every((k) => k in dato && mismaForma(modelo[k], dato[k], k))
    );
  return typeof dato === typeof modelo;
}
/** Tiene por lo menos los campos de `forma`, del mismo tipo. */
const tiene = (forma: unknown, dato: unknown): boolean =>
  esObjeto(dato) &&
  Object.entries(forma as object).every(([k, v]) => k in dato && mismaForma(v, dato[k], k));

/** Pone en `s` lo que mandó otra compu; `false`, sin tocar nada, si no tiene la forma de esta pelea. */
export function deTexto(s: Pelea, texto: string): boolean {
  let d: unknown;
  try {
    d = JSON.parse(texto);
  } catch {
    return false;
  }
  if (!mismaForma(JSON.parse(aTexto(s)), d)) return false;
  const nueva = d as Pelea;
  const n = s.peleadores.length;
  const existe = (i: number | null) => i === null || (Number.isInteger(i) && i >= 0 && i < n);
  const bien =
    nueva.peleadores.every(
      (p, i) =>
        p.id === s.peleadores[i]!.id &&
        p.f.line !== null &&
        [
          p.blanco,
          p.preso,
          p.agarre?.quien ?? null,
          p.vuelo?.de ?? null,
          p.ultimo?.quien ?? null,
        ].every(existe) &&
        jugable(p.f, s.peleadores[i]!.def),
    ) &&
    nueva.cosas.every((c) => existe(c.holder) && existe(c.owner)) &&
    existe(nueva.ganador);
  if (!bien) return false;
  Object.assign(s, nueva, {
    sucesos: [],
    peleadores: nueva.peleadores.map((p, i) => ({
      ...p,
      def: s.peleadores[i]!.def,
      furioso: s.peleadores[i]!.furioso,
      armado: s.peleadores[i]!.armado,
      armadoFurioso: s.peleadores[i]!.armadoFurioso,
      f: { ...p.f, consumed: new Set(p.f.consumed) },
    })),
  });
  return true;
}

/** Que el golpe que dice estar tirando exista. */
const jugable = (f: Fighter, def: FighterDefinition): boolean =>
  (f.attackSlot === null || f.attackSlot in def.attacks) &&
  (f.extraSpecial === null || !!def.extraSpecials?.[f.extraSpecial]) &&
  Object.keys(createFighter(def, 0, 1)).every((k) => k in f);
