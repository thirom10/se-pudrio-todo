/** Líquido derramado: gotas que saltan y el charco que queda. Lo usan el barril y la botella. */
import { CircleGeometry, Object3D } from 'three';
import type { BufferGeometry, InstancedMesh } from 'three';
import { unaVez } from '../geometria';
import { azar, vuelo } from './pedazos';

export interface Gota {
  vx: number;
  vy: number;
  vz: number;
  tam: number;
}

/** Gotas para todos lados: siempre las mismas para la misma semilla. */
export function gotas(semilla: number, n: number, fuerza: number, arriba: number): Gota[] {
  const r = azar(semilla);
  return Array.from({ length: n }, () => {
    const a = r() * Math.PI * 2;
    const v = (0.35 + r() * 0.65) * fuerza;
    return {
      vx: Math.cos(a) * v,
      vz: Math.sin(a) * v,
      vy: (0.35 + r() * 0.65) * arriba,
      tam: 0.5 + r(),
    };
  });
}

const guia = new Object3D();

/** Pone cada copo o gota donde va en el tick `t`; `dura` es lo que tarda en secarse. */
export function sembrar(
  m: InstancedMesh | null,
  lista: readonly Gota[],
  t: number,
  piso: number,
  base: number,
  rebote: number,
  dura: number,
): void {
  if (!m) return;
  lista.forEach((d, i) => {
    const v = vuelo({ y0: 0.05, piso: piso + 0.012, vy: d.vy, rebote, rueda: 5 }, t);
    guia.position.set(d.vx * v.avance, v.y, d.vz * v.avance);
    guia.rotation.set(0, 0, 0);
    const tam = base * d.tam * Math.sqrt(Math.max(0, 1 - t / dura));
    guia.scale.set(tam, v.quieto ? tam * 0.35 : tam, tam);
    guia.updateMatrix();
    m.setMatrixAt(i, guia.matrix);
  });
  m.instanceMatrix.needsUpdate = true;
}

/** Charco de borde desparejo, de radio 1. */
export function charco(): BufferGeometry {
  return unaVez('charco', () => {
    const g = new CircleGeometry(1, 72);
    const p = g.attributes.position!;
    for (let i = 1; i < p.count; i++) {
      const a = Math.atan2(p.getY(i), p.getX(i));
      const k =
        0.86 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7) + 0.03 * Math.sin(a * 13);
      p.setXY(i, p.getX(i) * k, p.getY(i) * k);
    }
    return g;
  });
}
