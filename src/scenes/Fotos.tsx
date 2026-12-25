/**
 * Saca una foto carnet de cada personaje para la grilla del selector: lo dibuja una sola vez, aparte
 * y con su propia luz. Así un personaje nuevo tiene su retrato sin que nadie lo dibuje.
 */
import { useMemo, useRef, useState } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { PerspectiveCamera, Scene } from 'three';
import type { Ficha } from '../characters/ficha';
import { useFotos } from '../ui/fotos';
import { cuerpoDe } from './cuerpo';
import { fotografiar } from './fotografiar';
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
    const foto = fotografiar(gl, escena, carnet(cuerpoDe(ficha).alto), LADO, LADO);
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

/** Todos entran igual en la foto, midan lo que midan. */
function carnet(alto = 1): PerspectiveCamera {
  const camara = new PerspectiveCamera(24, 1, 0.1, 10);
  camara.position.set(0, 1.7 * alto, 1.75 * alto);
  camara.lookAt(0, 1.66 * alto, 0);
  return camara;
}
