/** Mancha difusa para la sombra pegada al piso. */
import { CanvasTexture } from 'three';

let hecha: CanvasTexture | null = null;
export function mancha(): CanvasTexture {
  if (hecha) return hecha;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,.9)');
    r.addColorStop(0.55, 'rgba(0,0,0,.5)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  return (hecha = new CanvasTexture(c));
}
