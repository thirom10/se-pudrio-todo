/**
 * Los que quedaron afuera no se quedan mirando: desde la tribuna apuntan con la palanca y les tiran bollos de
 * papel a los que siguen. No los eliminan, pero los desacomodan. Envuelve a cualquier mini juego con cuerpos.
 */
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import { DT, acotar, capricho, contar, direccion, distancia, haciaPunto } from './comun';
import type { Cuerpo } from './comun';
import type { Mini, Partida } from './tipos';

export const BOLLO = { vuela: 34, radio: 0.75, espera: 75, fuerza: 5.5 };
const MIRA = 7;

export interface Bollo {
  de: number;
  /** De dónde sale y dónde cae. */
  dx: number;
  dz: number;
  x: number;
  z: number;
  hace: number;
}
export interface Tribuna {
  /** La mira de cada uno; solo se usa la de los que quedaron afuera. */
  miras: { x: number; z: number; espera: number }[];
  vuelan: Bollo[];
}
type ConGente = Partida & { gente: Cuerpo[]; malo?: number };

/** Tira desde afuera del borde que tiene más cerca. */
function desde(x: number, z: number, area: { x: number; z: number }): { dx: number; dz: number } {
  const porX = area.x - Math.abs(x) < area.z - Math.abs(z);
  return porX
    ? { dx: (Math.sign(x) || 1) * (area.x + 2), dz: z }
    : { dx: x, dz: (Math.sign(z) || 1) * (area.z + 2) };
}

/** Le pega: lo corre, y si el mini juego tiene cómo, lo deja un instante sin manejar. */
function pegar(c: Cuerpo, b: Bollo): void {
  const lejos = Math.hypot(b.x - b.dx, b.z - b.dz) || 1;
  c.vx = ((b.x - b.dx) / lejos) * BOLLO.fuerza;
  c.vz = ((b.z - b.dz) / lejos) * BOLLO.fuerza;
  const extra = c as Cuerpo & { tropieza?: number; mareo?: number };
  if (extra.tropieza !== undefined) extra.tropieza = Math.max(extra.tropieza, 9);
  if (extra.mareo !== undefined) extra.mareo = Math.max(extra.mareo, 9);
}

export const MANDO_DE_AFUERA = { palanca: true, a: 'Tirar bollo' } as const;

export function conBollos<P extends Partida>(
  mini: Mini<P>,
  area: { x: number; z: number },
): Mini<P> {
  const afuera = (p: Partida, i: number): boolean => (p as ConGente).gente[i]?.afuera !== null;
  const avanzar = (p: P, entradas: readonly Entrada[]): void => {
    mini.avanzar(p, entradas);
    const { tribuna } = p;
    if (!tribuna || p.fase !== 'juego') return;
    const { gente, malo } = p as unknown as ConGente;
    tribuna.miras.forEach((m, i) => {
      if (!afuera(p, i)) return;
      const e = entradas[i] ?? QUIETO;
      const d = direccion(e);
      m.x = acotar(m.x + d.x * MIRA * DT, -area.x, area.x);
      m.z = acotar(m.z + d.z * MIRA * DT, -area.z, area.z);
      m.espera = Math.max(0, m.espera - 1);
      if (!e.tocoA || m.espera > 0) return;
      m.espera = BOLLO.espera;
      tribuna.vuelan.push({ de: i, ...desde(m.x, m.z, area), x: m.x, z: m.z, hace: 0 });
      contar(p, { que: 'tira', quien: i });
    });
    for (const b of tribuna.vuelan) {
      if (++b.hace !== BOLLO.vuela) continue;
      let pego = false;
      gente.forEach((c, j) => {
        if (j === malo || c.afuera !== null || c.y > 1.2 || distancia(b, c) > BOLLO.radio) return;
        pegar(c, b);
        pego = true;
        contar(p, { que: 'golpe', quien: j, fuerza: 0.35 });
      });
      if (!pego) contar(p, { que: 'bollo', x: b.x, z: b.z });
    }
    tribuna.vuelan = tribuna.vuelan.filter((b) => b.hace < BOLLO.vuela);
  };
  return {
    ...mini,
    como: [...mini.como, 'El que queda afuera les tira bollos a los demás'],
    crear: (n, semilla) => {
      const p = mini.crear(n, semilla);
      p.tribuna = {
        miras: Array.from({ length: n }, () => ({ x: 0, z: 0, espera: 40 })),
        vuelan: [],
      };
      return p;
    },
    avanzar,
    pilotear: (p, i) => {
      if (!afuera(p, i) || !p.tribuna) return mini.pilotear(p, i);
      // La CPU de la tribuna elige a uno y le tira de vez en cuando, con poca puntería.
      const { gente, malo } = p as unknown as ConGente;
      const siguen = gente.filter((c, j) => c.afuera === null && j !== malo);
      const presa = siguen[Math.floor(capricho(p, i, 200) * siguen.length)];
      if (!presa) return QUIETO;
      const m = p.tribuna.miras[i]!;
      const e = haciaPunto({ ...presa, x: m.x, z: m.z }, presa.x, presa.z, 0.7);
      return { ...e, tocoA: distancia(m, presa) < 0.8 && capricho(p, i, 25) < 0.1 };
    },
    celular: (p, i) =>
      afuera(p, i) && p.tribuna && p.fase === 'juego'
        ? {
            titulo: 'Afuera, pero no tanto',
            detalle: 'Apuntá y tirales bollos a los que siguen',
            mando: MANDO_DE_AFUERA,
          }
        : (mini.celular?.(p, i) ?? {}),
  };
}
