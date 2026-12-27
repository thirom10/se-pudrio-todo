/**
 * Arma decorados con piezas simples de color liso y las une en unas pocas mallas: miles de cajas se
 * dibujan de una. Reparte lo que hace por zonas, para que lo que quedó atrás de la cámara no se dibuje.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import type { V3 } from '../../scenes/encuadres';

interface Molde {
  pos: Float32Array;
  nor: Float32Array;
  /** Altura mínima y total, para oscurecer apenas la parte de abajo. */
  abajo: number;
  alto: number;
}

const moldes = new Map<string, Molde>();

function molde(clave: string, crear: () => BufferGeometry): Molde {
  let m = moldes.get(clave);
  if (!m) {
    const base = crear();
    const g = base.index ? base.toNonIndexed() : base;
    m = moldeDe(g);
    moldes.set(clave, m);
  }
  return m;
}

function moldeDe(g: BufferGeometry): Molde {
  const pos = g.attributes.position!.array as Float32Array;
  let [min, max] = [Infinity, -Infinity];
  for (let i = 1; i < pos.length; i += 3) {
    min = Math.min(min, pos[i]!);
    max = Math.max(max, pos[i]!);
  }
  return {
    pos,
    nor: g.attributes.normal!.array as Float32Array,
    abajo: min,
    alto: Math.max(1e-6, max - min),
  };
}

const cubo = () => molde('cubo', () => new BoxGeometry(1, 1, 1));

interface Zona {
  pos: number[];
  nor: number[];
  col: number[];
}

/** Lado de cada zona, en metros. */
const ZONA = 70;

export class Obra {
  private zonas = new Map<string, Zona>();
  private marco = new Matrix4();
  private readonly v = new Vector3();
  private readonly n = new Vector3();
  private readonly c = new Color();
  private readonly m = new Matrix4();

  /** Todo lo que se haga adentro va corrido, girado (en Y) y escalado. */
  en(pos: V3, giro: number, hacer: () => void, escala = 1): void {
    const antes = this.marco.clone();
    this.marco.multiply(
      new Matrix4().compose(
        new Vector3(...pos),
        new Quaternion().setFromEuler(new Euler(0, giro, 0)),
        new Vector3(escala, escala, escala),
      ),
    );
    hacer();
    this.marco = antes;
  }

  private poner(m: Molde, pos: V3, tam: V3, color: string, giro: V3 = [0, 0, 0]): void {
    this.m
      .compose(
        new Vector3(...pos),
        new Quaternion().setFromEuler(new Euler(...giro)),
        new Vector3(...tam),
      )
      .premultiply(this.marco);
    const centro = this.v.set(0, 0, 0).applyMatrix4(this.m);
    const clave = `${Math.floor(centro.x / ZONA)}|${Math.floor(centro.z / ZONA)}`;
    let z = this.zonas.get(clave);
    if (!z) this.zonas.set(clave, (z = { pos: [], nor: [], col: [] }));
    const normal = new Matrix4().copy(this.m).invert().transpose();
    this.c.set(color);
    for (let i = 0; i < m.pos.length; i += 3) {
      this.v.set(m.pos[i]!, m.pos[i + 1]!, m.pos[i + 2]!);
      const sombra = 0.8 + 0.2 * ((this.v.y - m.abajo) / m.alto);
      this.v.applyMatrix4(this.m);
      this.n.set(m.nor[i]!, m.nor[i + 1]!, m.nor[i + 2]!).transformDirection(normal);
      z.pos.push(this.v.x, this.v.y, this.v.z);
      z.nor.push(this.n.x, this.n.y, this.n.z);
      z.col.push(this.c.r * sombra, this.c.g * sombra, this.c.b * sombra);
    }
  }

  /** Caja centrada en `pos`. */
  caja(pos: V3, tam: V3, color: string, giro?: V3): this {
    this.poner(cubo(), pos, tam, color, giro);
    return this;
  }

  /** Caja apoyada: `pos` es el medio de la base. */
  bloque([x, y, z]: V3, tam: V3, color: string, giro?: V3): this {
    return this.caja([x, y + tam[1] / 2, z], tam, color, giro);
  }

  /** Cilindro parado y centrado en `pos`; `r1` es el radio de abajo. */
  cilindro(pos: V3, r0: number, r1: number, alto: number, color: string, lados = 12, giro?: V3) {
    const k = r0 / r1;
    const m = molde(`cil${k.toFixed(3)}|${lados}`, () => new CylinderGeometry(k, 1, 1, lados));
    this.poner(m, pos, [r1, alto, r1], color, giro);
    return this;
  }

  cono(pos: V3, radio: number, alto: number, color: string, lados = 8, giro?: V3): this {
    const m = molde(`cono${lados}`, () => new ConeGeometry(1, 1, lados));
    this.poner(m, pos, [radio, alto, radio], color, giro);
    return this;
  }

  /** Bocha facetada (follaje, piedras). */
  bocha(pos: V3, radio: V3 | number, color: string, detalle: 0 | 1 = 1, giro?: V3): this {
    const m = molde(`ico${detalle}`, () => new IcosahedronGeometry(1, detalle));
    this.poner(m, pos, typeof radio === 'number' ? [radio, radio, radio] : radio, color, giro);
    return this;
  }

  /** Esfera lisa. */
  esfera(pos: V3, radio: V3 | number, color: string, giro?: V3): this {
    const m = molde('esfera', () => new SphereGeometry(1, 18, 12));
    this.poner(m, pos, typeof radio === 'number' ? [radio, radio, radio] : radio, color, giro);
    return this;
  }

  /** Las mallas ya unidas, una por zona. */
  terminar(): BufferGeometry[] {
    return [...this.zonas.values()].map(({ pos, nor, col }) => {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
      g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
      g.computeBoundingSphere();
      return g;
    });
  }

  /** Una sola malla con todo. */
  una(): BufferGeometry {
    const todas: Zona = { pos: [], nor: [], col: [] };
    for (const z of this.zonas.values())
      for (const k of ['pos', 'nor', 'col'] as const) for (const x of z[k]) todas[k].push(x);
    this.zonas = new Map([['0', todas]]);
    return this.terminar()[0]!;
  }
}
