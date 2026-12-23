/**
 * Saca una foto carnet de cada personaje para la grilla del selector: lo dibuja una sola vez, aparte
 * y con su propia luz. Así un personaje nuevo tiene su retrato sin que nadie lo dibuje.
 */
import { useMemo, useRef, useState } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { PerspectiveCamera, SRGBColorSpace, Scene, WebGLRenderTarget } from 'three';
import type { WebGLRenderer } from 'three';
import type { Ficha } from '../characters/ficha';
import { useFotos } from '../ui/fotos';
import { Luchador } from './Luchador';
import { poseEscena } from './poses';

const LADO = 256;
/** Cuadros que se esperan antes de sacarla: que esté armado y en pose. */
const ESPERA = 4;

export function Fotos({ fichas }: { fichas: readonly Ficha[] }) {
  // Una por vez, para no trabar el menú.
  const [i, setI] = useState(0);
  const ficha = fichas[i];
  return ficha ? <Foto key={ficha.id} ficha={ficha} alTerminar={() => setI(i + 1)} /> : null;
}

function Foto({ ficha, alTerminar }: { ficha: Ficha; alTerminar: () => void }) {
  const escena = useMemo(() => new Scene(), []);
  const cuadros = useRef(0);
  useFrame(({ gl }) => {
    if (++cuadros.current !== ESPERA) return;
    const foto = fotografiar(gl, escena);
    if (foto) useFotos.getState().guardar(ficha.id, foto);
    alTerminar();
  });
  return createPortal(
    <>
      <hemisphereLight args={['#dfe6ff', '#6a5648', 1.5]} />
      <directionalLight position={[1.6, 2.6, 3]} color="#fff0dc" intensity={2.6} />
      <directionalLight position={[-3, 2, -1.5]} color="#8fb8ff" intensity={2.4} />
      <Luchador
        ficha={ficha}
        clave="foto"
        leer={(t) => ({
          x: 0,
          y: 0,
          facing: 0.2,
          rapidez: 1000,
          pose: { ...poseEscena('stand', t), hy: 0, gesto: 'furia' },
        })}
      />
    </>,
    escena,
  );
}

function fotografiar(gl: WebGLRenderer, escena: Scene): string | null {
  const camara = new PerspectiveCamera(24, 1, 0.1, 10);
  camara.position.set(0, 1.7, 1.75);
  camara.lookAt(0, 1.66, 0);
  const destino = new WebGLRenderTarget(LADO, LADO, { colorSpace: SRGBColorSpace, samples: 4 });
  const alfa = gl.getClearAlpha();
  gl.setRenderTarget(destino);
  gl.setClearAlpha(0);
  gl.clear();
  gl.render(escena, camara);
  const datos = new Uint8Array(LADO * LADO * 4);
  gl.readRenderTargetPixels(destino, 0, 0, LADO, LADO, datos);
  gl.setRenderTarget(null);
  gl.setClearAlpha(alfa);
  destino.dispose();

  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = LADO;
  const g = lienzo.getContext('2d');
  if (!g) return null;
  const imagen = g.createImageData(LADO, LADO);
  // La placa devuelve las filas de abajo hacia arriba.
  for (let y = 0; y < LADO; y++)
    imagen.data.set(datos.subarray(y * LADO * 4, (y + 1) * LADO * 4), (LADO - 1 - y) * LADO * 4);
  g.putImageData(imagen, 0, 0);
  return lienzo.toDataURL();
}
