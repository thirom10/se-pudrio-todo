/** Dibuja una escena aparte, una sola vez, y la devuelve como imagen (`data:`) con fondo transparente. */
import { SRGBColorSpace, WebGLRenderTarget } from 'three';
import type { Camera, Scene, WebGLRenderer } from 'three';

export function fotografiar(
  gl: WebGLRenderer,
  escena: Scene,
  camara: Camera,
  ancho: number,
  alto: number,
): string | null {
  const destino = new WebGLRenderTarget(ancho, alto, { colorSpace: SRGBColorSpace, samples: 4 });
  const alfa = gl.getClearAlpha();
  gl.setRenderTarget(destino);
  gl.setClearAlpha(0);
  gl.clear();
  gl.render(escena, camara);
  const datos = new Uint8Array(ancho * alto * 4);
  gl.readRenderTargetPixels(destino, 0, 0, ancho, alto, datos);
  gl.setRenderTarget(null);
  gl.setClearAlpha(alfa);
  destino.dispose();

  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const g = lienzo.getContext('2d');
  if (!g) return null;
  const imagen = g.createImageData(ancho, alto);
  // La placa devuelve las filas de abajo hacia arriba.
  const fila = ancho * 4;
  for (let y = 0; y < alto; y++)
    imagen.data.set(datos.subarray(y * fila, (y + 1) * fila), (alto - 1 - y) * fila);
  g.putImageData(imagen, 0, 0);
  return lienzo.toDataURL();
}
