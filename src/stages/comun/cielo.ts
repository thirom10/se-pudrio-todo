/** Cielo de día en 360º, con nubes y los techos del barrio en el horizonte. */
import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three';
import { azar } from '../../scenes/guion/pedazos';

export interface OpcionesCielo {
  /** De arriba (cenit) a abajo (horizonte): cuatro colores. */
  tonos: readonly [string, string, string, string];
  nubes: number;
  /** Alto de los edificios lejanos, en píxeles; de lejos a cerca. */
  techos: readonly [lejos: number, cerca: number];
  /** Colores de esos edificios, de lejos a cerca. */
  tonosDeTechos?: readonly [lejos: string, cerca: string];
  semilla: number;
}

export const CIELO_DE_TARDE: OpcionesCielo = {
  tonos: ['#3f7fb8', '#86b4d6', '#c7d9e2', '#ecdcc0'],
  nubes: 13,
  techos: [58, 36],
  semilla: 31,
};

const hechos = new Map<OpcionesCielo, CanvasTexture>();

/** Se dibuja una vez por juego de opciones: pasar siempre la misma constante. */
export function cielo(o: OpcionesCielo): CanvasTexture {
  const previo = hechos.get(o);
  if (previo) return previo;
  const w = 2048;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) {
    const r = azar(o.semilla);
    const gr = g.createLinearGradient(0, 0, 0, h / 2);
    [0, 0.55, 0.88, 1].forEach((k, i) => gr.addColorStop(k, o.tonos[i]!));
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // Nubes de base chata: muchas motas encimadas, más altas en el medio.
    for (let i = 0; i < o.nubes; i++) {
      const x = (i / o.nubes) * w + r() * 90;
      const y = h * (0.24 + r() * 0.17);
      const largo = 80 + r() * 130;
      const alto = 22 + r() * 26;
      for (let k = 0; k < 90; k++) {
        const t = r() * 2 - 1;
        const lomo = (1 - t * t) * (0.6 + 0.4 * Math.sin(t * 7 + i));
        const radio = 14 + r() * 22 * (0.4 + lomo);
        const px = x + t * largo;
        const py = y - r() * alto * lomo;
        // Se repite corrida una vuelta, para que no se note la costura.
        for (const d of [-w, 0, w]) {
          if (px + d < -radio || px + d > w + radio) continue;
          const nube = g.createRadialGradient(px + d, py, 0, px + d, py, radio);
          nube.addColorStop(0, 'rgba(255,253,248,.2)');
          nube.addColorStop(0.6, 'rgba(255,253,248,.1)');
          nube.addColorStop(1, 'rgba(255,253,248,0)');
          g.fillStyle = nube;
          g.fillRect(px + d - radio, py - radio, radio * 2, radio * 2);
        }
      }
    }
    // Techos lejanos en dos tonos, con tanques de agua y antenas.
    const [lejos, cerca] = o.tonosDeTechos ?? ['#a9b8c4', '#8f9da8'];
    for (const [tono, alto] of [
      [lejos, o.techos[0]],
      [cerca, o.techos[1]],
    ] as const) {
      for (let x = 0; x < w;) {
        const ancho = 26 + r() * 62;
        const y = h / 2 - alto * (0.35 + r() * 0.65);
        g.fillStyle = tono;
        g.fillRect(x, y, Math.min(ancho, w - x), h / 2 - y + 4);
        if (r() < 0.35) g.fillRect(x + ancho * 0.3, y - 9, 12, 9);
        if (r() < 0.3) g.fillRect(x + ancho * 0.7, y - 22, 2, 22);
        x += ancho;
      }
    }
    g.fillStyle = '#8b8c89';
    g.fillRect(0, h / 2, w, h / 2);
  }
  const hecho = new CanvasTexture(c);
  hecho.colorSpace = SRGBColorSpace;
  hecho.mapping = EquirectangularReflectionMapping;
  hechos.set(o, hecho);
  return hecho;
}
