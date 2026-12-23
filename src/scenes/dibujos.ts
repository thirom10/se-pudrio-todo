/** Dibujos de los golpes (destello y onda), compartidos por la pelea y las cinemáticas. */
import { CanvasTexture } from 'three';

/** Estrella de puntas irregulares (destello) o aro (onda). */
function dibujo(tipo: 'estrella' | 'aro'): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.translate(128, 128);
    if (tipo === 'estrella') {
      const r = g.createRadialGradient(0, 0, 4, 0, 0, 124);
      r.addColorStop(0, '#fff');
      r.addColorStop(0.35, 'rgba(255,255,255,.95)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.beginPath();
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        const l = i % 2 ? 30 : 78 + ((i * 37) % 46);
        g.lineTo(Math.cos(a) * l, Math.sin(a) * l);
      }
      g.fill();
    } else {
      g.strokeStyle = '#fff';
      g.lineWidth = 10;
      g.shadowColor = '#fff';
      g.shadowBlur = 16;
      g.beginPath();
      g.arc(0, 0, 100, 0, Math.PI * 2);
      g.stroke();
    }
  }
  return new CanvasTexture(c);
}

let hechos: { estrella: CanvasTexture; aro: CanvasTexture } | null = null;
export function dibujoDeGolpe() {
  return (hechos ??= { estrella: dibujo('estrella'), aro: dibujo('aro') });
}
