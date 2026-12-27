/** La pieza de noche, desenfocada: la ventana, una lámpara y las lucecitas de los aparatos. */
import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three';
import { azar } from '../../../scenes/guion/pedazos';

let hecho: CanvasTexture | null = null;

export function cieloDeOficina(): CanvasTexture {
  if (hecho) return hecho;
  const [w, h] = [1024, 512];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) {
    const pared = g.createLinearGradient(0, 0, 0, h / 2);
    pared.addColorStop(0, '#2c2438');
    pared.addColorStop(0.6, '#4a3b4e');
    pared.addColorStop(1, '#8a6a5a');
    g.fillStyle = pared;
    g.fillRect(0, 0, w, h);
    const luz = (x: number, y: number, r: number, color: string) => {
      const m = g.createRadialGradient(x, y, 0, x, y, r);
      m.addColorStop(0, color);
      m.addColorStop(0.55, `${color}88`);
      m.addColorStop(1, `${color}00`);
      g.fillStyle = m;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    // La ventana, con la ciudad atrás.
    g.fillStyle = '#23304a';
    g.fillRect(620, 92, 190, 120);
    const r = azar(18);
    for (let i = 0; i < 46; i++)
      luz(626 + r() * 178, 140 + r() * 68, 3 + r() * 4, r() < 0.6 ? '#ffd9a0' : '#8fd3f5');
    g.fillStyle = '#6b4f45';
    for (const x of [614, 712, 806]) g.fillRect(x, 86, 9, 132);
    for (const y of [86, 148, 210]) g.fillRect(614, y, 201, 8);
    // La lámpara y los LED de los aparatos.
    luz(236, 60, 150, '#ffce8a');
    luz(236, 60, 46, '#fff3d6');
    for (let i = 0; i < 26; i++)
      luz(
        r() * w,
        190 + r() * 60,
        4 + r() * 7,
        ['#a3e635', '#ff6b61', '#6cc7f5', '#ffb057'][i % 4]!,
      );
  }
  hecho = new CanvasTexture(c);
  hecho.colorSpace = SRGBColorSpace;
  hecho.mapping = EquirectangularReflectionMapping;
  return hecho;
}
