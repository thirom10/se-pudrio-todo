/** Dibujos de cartel que se repiten en las pistas: el de texto y el de las flechas de curva. */
import { hoja, renglones } from '../../stages/comun/pinceles';
import type { Dibujo } from '../../stages/comun/pinceles';

export const liso =
  (
    fondo: string,
    lineas: Parameters<typeof renglones>[2],
    fuente?: string,
    encima?: Dibujo,
  ): Dibujo =>
  (g, w, h) => {
    hoja(g, w, h, fondo);
    encima?.(g, w, h);
    renglones(g, w, lineas, fuente);
  };

/** Flechas de curva, apuntando a la derecha o a la izquierda. */
export const flechas =
  (lado: 1 | -1): Dibujo =>
  (g, w, h) => {
    g.fillStyle = '#f3c623';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#17181b';
    g.lineWidth = 34;
    g.lineJoin = 'miter';
    for (let i = 0; i < 4; i++) {
      const x = (w / 4) * (i + 0.5);
      g.beginPath();
      g.moveTo(x - lado * 24, h * 0.16);
      g.lineTo(x + lado * 24, h * 0.5);
      g.lineTo(x - lado * 24, h * 0.84);
      g.stroke();
    }
  };
