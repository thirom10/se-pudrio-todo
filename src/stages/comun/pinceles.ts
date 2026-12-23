/** Ayudas para dibujar carteles, paredes y grafitis en un canvas. */
import { azar } from '../../scenes/guion/pedazos';

export type G = CanvasRenderingContext2D;
export type Dibujo = (g: G, w: number, h: number) => void;

export const LETRA = 'Arial, Helvetica, sans-serif';
export const MANO = '"Comic Sans MS", "Segoe Print", cursive';

/** Renglones centrados; si alguno no entra, se angosta. */
export function renglones(
  g: G,
  w: number,
  lista: readonly (readonly [texto: string, y: number, px: number, color?: string])[],
  fuente = LETRA,
  peso = 'bold',
) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [texto, y, px, color] of lista) {
    if (color) g.fillStyle = color;
    g.font = `${peso} ${px}px ${fuente}`;
    g.fillText(texto, w / 2, y, w * 0.92);
  }
}

/** Papel con borde. */
export function hoja(g: G, w: number, h: number, color: string) {
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#00000030';
  g.lineWidth = 4;
  g.strokeRect(2, 2, w - 4, h - 4);
}

/** Pared de bloques o ladrillos con las juntas corridas. `fila` y `largo` en píxeles. */
export function mamposteria(
  g: G,
  w: number,
  h: number,
  tono: readonly [number, number, number],
  junta: string,
  fila: number,
  largo: number,
  semilla: number,
) {
  const r = azar(semilla);
  g.fillStyle = junta;
  g.fillRect(0, 0, w, h);
  for (let f = 0; f * fila < h; f++)
    for (let x = f % 2 ? -largo / 2 : 0; x < w; x += largo) {
      const v = 0.9 + r() * 0.16;
      g.fillStyle = `rgb(${tono.map((c) => Math.round(Math.min(255, c * v))).join()})`;
      g.fillRect(x + 1, f * fila + 1, largo - 2, fila - 2);
    }
  // Chorreadas de humedad desde arriba.
  for (let i = 0; i < w / 40; i++) {
    const x = r() * w;
    const gr = g.createLinearGradient(0, 0, 0, h * (0.3 + r() * 0.6));
    gr.addColorStop(0, '#2b241c30');
    gr.addColorStop(1, '#2b241c00');
    g.fillStyle = gr;
    g.fillRect(x, 0, 6 + r() * 22, h);
  }
}
/** Grafiti con chorreadas. */
export function aerosol(texto: string, color: string, px: number): Dibujo {
  return (g, w, h) => {
    g.translate(w / 2, h / 2);
    g.rotate(-0.05);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = `italic 900 ${px}px ${MANO}`;
    g.shadowColor = color;
    g.shadowBlur = 14;
    g.fillStyle = color;
    g.fillText(texto, 0, 0, w * 0.9);
    g.shadowBlur = 0;
    // Chorreadas.
    const r = azar(texto.length * 31);
    for (let i = 0; i < 5; i++) g.fillRect((r() - 0.5) * w * 0.7, 4, 3, h * (0.12 + r() * 0.26));
  };
}
