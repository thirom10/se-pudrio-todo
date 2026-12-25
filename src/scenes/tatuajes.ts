/**
 * Los tatuajes de los antebrazos: lenguas de fuego que se enroscan en la punta, con el fondo
 * sombreado. Tinta sobre blanco, para multiplicar al color de la piel.
 */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { azar } from './guion/pedazos';

const [W, H] = [512, 384];

function dibujar(g: CanvasRenderingContext2D): void {
  const r = azar(3199);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  g.lineCap = g.lineJoin = 'round';
  // Cada trazo se repite corrido un ancho, así el dibujo cierra al dar la vuelta al brazo.
  const vuelta = (dibujo: () => void) => {
    for (const dx of [-W, 0, W]) {
      g.save();
      g.translate(dx, 0);
      dibujo();
      g.restore();
    }
  };
  // Fondo sombreado, con más tinta hacia los bordes de cada mancha.
  for (let i = 0; i < 14; i++) {
    const [x, y, t] = [r() * W, r() * H, 60 + r() * 60];
    vuelta(() => {
      const s = g.createRadialGradient(x, y, t * 0.2, x, y, t);
      s.addColorStop(0, '#57686ecc');
      s.addColorStop(1, '#57686e00');
      g.fillStyle = s;
      g.fillRect(x - t, y - t, t * 2, t * 2);
    });
  }
  // Lenguas que se enroscan en la punta: una cinta que arranca gorda y termina en rulo.
  const lengua = (x0: number, y0: number, largo: number, giro: number, s: number) => {
    let [x, y] = [x0, y0];
    const p: [number, number, number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const k = i / 40;
      const a = giro + s * k * k * 5.4;
      const paso = (largo / 40) * (1.25 - k * 0.75);
      x += Math.cos(a) * paso;
      y += Math.sin(a) * paso;
      p.push([x, y, a, Math.min(1, k * 3.2) * (1 - k * 0.92) * largo * 0.105 + 1.5]);
    }
    const borde = (l: number) =>
      p.map(([px, py, a, w]) => [px - Math.sin(a) * w * l, py + Math.cos(a) * w * l] as const);
    const [izq, der] = [borde(-1), borde(1)];
    vuelta(() => {
      g.beginPath();
      for (const q of izq) g.lineTo(...q);
      for (const q of der.slice().reverse()) g.lineTo(...q);
      g.closePath();
      g.fillStyle = '#fbfbfa';
      g.fill();
      g.strokeStyle = '#26343a';
      g.lineWidth = 5;
      g.stroke();
      // La sombra de un solo lado.
      g.strokeStyle = '#5f7076aa';
      g.lineWidth = 9;
      g.beginPath();
      p.slice(0, 34).forEach(([px, py, a, w]) =>
        g.lineTo(
          px + Math.cos(a + Math.PI / 2) * w * 0.55,
          py + Math.sin(a + Math.PI / 2) * w * 0.55,
        ),
      );
      g.stroke();
    });
  };
  for (let i = 0; i < 30; i++) {
    const fila = Math.floor(i / 6);
    const x = ((i % 6) + (fila % 2) * 0.5 + r() * 0.5) * (W / 6);
    lengua(
      x,
      (fila + 0.2 + r() * 0.6) * (H / 5),
      150 + r() * 70,
      -1.2 + r() * 1.1 + (i % 2) * 2.6,
      i % 2 ? 1 : -1,
    );
  }
}

let tinta: CanvasTexture | null = null;
export function tatuaje(): CanvasTexture {
  if (tinta) return tinta;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (g) dibujar(g);
  tinta = new CanvasTexture(c);
  tinta.colorSpace = SRGBColorSpace;
  tinta.wrapS = RepeatWrapping;
  tinta.anisotropy = 4;
  return tinta;
}
