/** Geometrías compartidas del modelo de bloques: se crean una vez por medida y se reutilizan. */
import { BufferGeometry, CapsuleGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const cache = new Map<string, BufferGeometry>();

function unaVez(clave: string, crear: () => BufferGeometry): BufferGeometry {
  let g = cache.get(clave);
  if (!g) {
    g = crear();
    cache.set(clave, g);
  }
  return g;
}

/** Bloque con los cantos apenas redondeados: agarra brillo en los bordes sin dejar de ser bloque. */
export function bloque(w: number, h: number, d: number, r = 0.02): BufferGeometry {
  const radio = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  return unaVez(`b${w}|${h}|${d}|${radio}`, () => new RoundedBoxGeometry(w, h, d, 3, radio));
}

/** Torso: bloque que se afina hacia la cintura (`cintura` = fracción del ancho abajo). */
export function torso(w: number, h: number, d: number, cintura: number): BufferGeometry {
  return unaVez(`t${w}|${h}|${d}|${cintura}`, () => {
    const g = new RoundedBoxGeometry(w, h, d, 4, 0.045);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const k = cintura + (1 - cintura) * Math.min(1, (p.getY(i) / h + 0.5) * 1.25);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * (0.4 + 0.6 * k));
    }
    g.computeVertexNormals();
    return g;
  });
}

/** Tramo de brazo o pierna: cápsula que se afina de `r0` (arriba) a `r1` (abajo). */
export function tramo(r0: number, r1: number, largo: number): BufferGeometry {
  return unaVez(`c${r0}|${r1}|${largo}`, () => {
    const g = new CapsuleGeometry(1, largo, 6, 14);
    const p = g.attributes.position!;
    const alto = largo / 2 + 1;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const r = r1 + (r0 - r1) * ((y / alto + 1) / 2);
      const recto = Math.max(-largo / 2, Math.min(largo / 2, y));
      p.setXYZ(i, p.getX(i) * r, recto + (y - recto) * r, p.getZ(i) * r);
    }
    g.computeVertexNormals();
    return g;
  });
}
