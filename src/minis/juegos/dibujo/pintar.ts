/** Dibuja los trazos en un canvas, del tamaño que tenga: igual en el celular y en la pantalla. */
export function pintar(
  c: HTMLCanvasElement,
  trazos: readonly { color: number; puntos: readonly number[] }[],
  colores: readonly string[],
): void {
  const px = Math.min(2, window.devicePixelRatio || 1);
  const [w, h] = [Math.round(c.clientWidth * px), Math.round(c.clientHeight * px)];
  if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
  const g = c.getContext('2d');
  if (!g || !w || !h) return;
  g.fillStyle = '#fbf8f0';
  g.fillRect(0, 0, w, h);
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = w * 0.013;
  for (const { color, puntos } of trazos) {
    g.strokeStyle = colores[color] ?? '#1b1b22';
    g.beginPath();
    for (let i = 0; i < puntos.length; i += 2) {
      const [x, y] = [puntos[i]! * w, puntos[i + 1]! * h];
      if (i === 0) g.moveTo(x, y);
      // Un toque solo es un punto.
      g.lineTo(x + (puntos.length === 2 ? 0.01 : 0), y);
    }
    g.stroke();
  }
}
