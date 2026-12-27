/** Dónde se para la gente que mira. Puro: sale de los límites de la pelea y de lo que ya hay ahí. */
import { azar } from '../../scenes/guion/pedazos';
import type { FichaEscenario } from '../../stages/fichaEscenario';

export type Lado = 'izquierda' | 'derecha' | 'fondo' | 'frente';

export interface Parado {
  x: number;
  z: number;
  /** Para dónde mira: siempre a la pelea. */
  giro: number;
  escala: number;
  /** Para elegirle ropa, pose y cartel. */
  dado: number;
}
export interface Montoncito {
  lado: Lado;
  gente: Parado[];
}

const PASO = 0.8;
/** De a cuántos saltan juntos: cada montoncito es un solo dibujo. */
const JUNTOS = 4;
/** A qué distancia del límite, y cuánto lugar le dejan a lo que ya hay. */
const AFUERA = 0.62;
const LUGAR = 0.5;

/** Los lados donde hay lugar para pararse; contra una pared no va nadie. */
const LADOS: Readonly<Record<string, readonly Lado[]>> = {
  escuela: ['izquierda', 'derecha', 'frente'],
  'plaza-monte-grande': ['izquierda', 'derecha', 'fondo', 'frente'],
};

export function armarRonda(ficha: FichaEscenario): Montoncito[] {
  const p = ficha.pelea3d;
  if (!p) return [];
  const { xMin, xMax, zMin, zMax } = p.limites;
  const r = azar(ficha.id.length * 97);
  const tapa = (x: number, z: number) =>
    p.obstaculos.some(
      (o) =>
        Math.abs(x - o.x) < (o.radio ?? (o.ancho ?? 0) / 2) + LUGAR &&
        Math.abs(z - o.z) < (o.radio ?? (o.fondo ?? 0) / 2) + LUGAR,
    );
  const salida: Montoncito[] = [];
  for (const lado of LADOS[ficha.id] ?? []) {
    const alCostado = lado === 'izquierda' || lado === 'derecha';
    const [desde, hasta] = alCostado ? [zMin + 1.6, zMax - 0.2] : [xMin + 0.4, xMax - 0.4];
    let monton: Parado[] = [];
    for (let v = desde; v <= hasta; v += PASO) {
      const corrido = AFUERA + r() * 0.35;
      const a = v + (r() - 0.5) * 0.2;
      const [x, z] =
        lado === 'izquierda'
          ? [xMin - corrido, a]
          : lado === 'derecha'
            ? [xMax + corrido, a]
            : lado === 'fondo'
              ? [a, zMin - corrido]
              : [a, zMax + corrido];
      const [escala, dado] = [0.93 + r() * 0.14, r()];
      if (!tapa(x, z)) monton.push({ x, z, giro: Math.atan2(-x, -z * 0.8), escala, dado });
      if (monton.length >= JUNTOS) {
        salida.push({ lado, gente: monton });
        monton = [];
      }
    }
    if (monton.length) salida.push({ lado, gente: monton });
  }
  return salida;
}

/** Lo más alto que llega uno saltando con el cartel, y cuánto aire hay que dejar por arriba. */
const ALTO_DE_GENTE = 2.6;

/**
 * Los del frente están entre la cámara y la pelea: ¿se los ve por encima, o hay que correrlos? `camara` y
 * `foco` son alto y z de cada punta de la mirada, y `z` dónde están parados.
 */
export function estorban(
  camara: { y: number; z: number },
  foco: { y: number; z: number },
  z: number,
): boolean {
  // Quedaron atrás de la cámara.
  if (camara.z <= z) return false;
  const k = (z - foco.z) / Math.max(0.1, camara.z - foco.z);
  return foco.y + (camara.y - foco.y) * k < ALTO_DE_GENTE + 0.35;
}
