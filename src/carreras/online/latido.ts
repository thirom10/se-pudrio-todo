/**
 * Un reloj que anda con la pestaña tapada. Ahí el navegador deja de dibujar y frena los `setInterval`, pero
 * no los de un worker. Online hace falta: si el que creó la sala mira otra cosa, los demás siguen corriendo.
 */
export function crearLatido(alLatir: () => void): () => void {
  try {
    const url = URL.createObjectURL(
      new Blob(['setInterval(() => postMessage(0), 1000 / 60)'], { type: 'text/javascript' }),
    );
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = () => {
      if (document.hidden) alLatir();
    };
    return () => worker.terminate();
  } catch {
    // Sin worker se corre igual, con la pestaña a la vista.
    return () => {};
  }
}
