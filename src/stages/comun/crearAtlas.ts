/**
 * Atlas de carteles: junta muchos dibujos en una sola textura, para dibujarlos juntos (`Pintado`) en
 * vez de uno por uno. La textura se arma la primera vez que se usa.
 */
import { CanvasTexture, PlaneGeometry, SRGBColorSpace } from 'three';
import type { BufferGeometry } from 'three';
import type { Dibujo } from './pinceles';

const MARGEN = 10;

interface Lugar {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Atlas<N extends string> {
  /** Lado de la textura, en píxeles. */
  lado: number;
  textura: () => CanvasTexture;
  /** Plano con las coordenadas de textura apuntando al rincón de ese dibujo. */
  planoDe: (dibujo: N, ancho: number, alto: number, tramos?: number) => BufferGeometry;
  /** Dónde va cada dibujo. No necesita canvas: sirve para probar que entren. */
  acomodar: () => Record<N, Lugar>;
}

export function crearAtlas<N extends string>(
  dibujos: Readonly<Record<N, readonly [ancho: number, alto: number, dibujar: Dibujo]>>,
  lado = 2048,
): Atlas<N> {
  const nombres = Object.keys(dibujos) as N[];

  /** En estantes, de más alto a más bajo. */
  const acomodar = () => {
    const lugares = {} as Record<N, Lugar>;
    const estantes: { x: number; y: number }[] = [];
    let y = MARGEN;
    for (const nombre of [...nombres].sort((a, b) => dibujos[b][1] - dibujos[a][1])) {
      const [w, h] = dibujos[nombre];
      let e = estantes.find((s) => s.x + w + MARGEN <= lado);
      if (!e) {
        e = { x: MARGEN, y };
        estantes.push(e);
        y += h + MARGEN;
      }
      lugares[nombre] = { x: e.x, y: e.y, w, h };
      e.x += w + MARGEN;
    }
    if (y > lado) throw new Error(`Los dibujos no entran en ${lado} px (${y})`);
    return lugares;
  };

  let hecho: { textura: CanvasTexture; lugares: Record<N, Lugar> } | null = null;
  const armar = () => {
    if (hecho) return hecho;
    const c = document.createElement('canvas');
    c.width = c.height = lado;
    const g = c.getContext('2d');
    const lugares = acomodar();
    if (g)
      for (const nombre of nombres) {
        const l = lugares[nombre];
        g.save();
        g.beginPath();
        g.rect(l.x, l.y, l.w, l.h);
        g.clip();
        g.translate(l.x, l.y);
        dibujos[nombre][2](g, l.w, l.h);
        g.restore();
      }
    const textura = new CanvasTexture(c);
    textura.colorSpace = SRGBColorSpace;
    textura.anisotropy = 8;
    hecho = { textura, lugares };
    return hecho;
  };

  return {
    lado,
    acomodar,
    textura: () => armar().textura,
    planoDe: (dibujo, ancho, alto, tramos = 1) => {
      const { x, y, w, h } = armar().lugares[dibujo];
      const g = new PlaneGeometry(ancho, alto, tramos, tramos > 1 ? 3 : 1);
      const uv = g.attributes.uv!;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, (x + uv.getX(i) * w) / lado, 1 - (y + (1 - uv.getY(i)) * h) / lado);
      return g;
    },
  };
}
