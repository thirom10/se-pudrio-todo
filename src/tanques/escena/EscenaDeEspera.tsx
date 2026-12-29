/** De fondo mientras se elige: el tanque propio, o los de todos los que están en la sala, en un rincón del laberinto. */
import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MATE } from '../../carreras/escena/mate';
import type { Ficha } from '../../characters/ficha';
import { Luchador } from '../../scenes/Luchador';
import { poseEscena } from '../../scenes/poses';
import { colorDe, useTanques, vestidos } from '../estado';
import { laberintoDe } from '../motor/laberinto';
import { useSala } from '../online/useSala';
import { Mundo } from './Mundo';
import { ESCOTILLA, casco, tacos, torreta } from './modeloTanque';

/** El laberinto de atrás es siempre el mismo; los tanques van afuera, contra una pared larga. */
const FONDO = laberintoDe(11, 4);
const LUGAR = { x: FONDO.ancho / 2, z: FONDO.largo + 5.2 };

/** De a más de cuatro, en dos filas: los de atrás, en los huecos. */
const filas = (n: number) => (n > 4 ? 2 : 1);
const columnas = (n: number) => Math.ceil(n / filas(n));
function lugarDe(i: number, n: number): { x: number; z: number } {
  const [columna, fila] = [Math.floor(i / filas(n)), i % filas(n)];
  return {
    x: LUGAR.x + (columna - (columnas(n) - 1) / 2) * 2.8 - fila * 1.4,
    z: LUGAR.z - fila * 2.7,
  };
}

export function EscenaDeEspera() {
  const enSala = useTanques((s) => s.pantalla === 'sala');
  const mio = useTanques((s) => s.personaje);
  const gente = useSala((s) => s.gente);
  const yo = useSala((s) => s.yo);
  const quienes = useMemo(
    () =>
      enSala ? gente.map((p) => ({ id: p.personaje, lugar: p.lugar })) : [{ id: mio, lugar: yo }],
    [enSala, gente, mio, yo],
  );
  const fichas = useMemo(() => vestidos(quienes), [quienes]);
  return (
    <>
      <Mundo lab={FONDO} foco={() => LUGAR} arboles={false} />
      {fichas.map((f, i) => (
        <Muestra
          key={`${quienes[i]!.lugar}-${f.id}`}
          ficha={f}
          i={i}
          {...lugarDe(i, fichas.length)}
          saluda={quienes[i]!.lugar === yo}
        />
      ))}
      <CamaraDeEspera cuantos={fichas.length} />
    </>
  );
}

function Muestra({
  ficha,
  i,
  x,
  z,
  saluda,
}: {
  ficha: Ficha;
  i: number;
  x: number;
  z: number;
  saluda: boolean;
}) {
  const [ex, ey, ez] = ESCOTILLA;
  return (
    <group position={[x, 0, z]} rotation-y={0.42}>
      <mesh geometry={casco(colorDe(i))} material={MATE} castShadow receiveShadow />
      <mesh geometry={torreta(colorDe(i))} material={MATE} castShadow receiveShadow />
      {[0.74, -0.74].map((lado) => (
        <mesh key={lado} geometry={tacos()} material={MATE} position-x={lado} />
      ))}
      <Luchador
        ficha={ficha}
        clave={`tanque-espera-${i}`}
        leer={(t) => ({
          ...{ x: ex, y: ey, z: ez, facing: 0 },
          pose: poseEscena(saluda ? 'win' : 'stand', t + i),
        })}
      />
    </group>
  );
}

function CamaraDeEspera({ cuantos }: { cuantos: number }) {
  // En pantallas anchas el menú va a la izquierda y los tanques, a la derecha.
  const ancha = useThree((s) => s.size.width >= s.size.height * 1.15);
  useFrame(({ camera, clock }) => {
    const lejos = 5.8 + (columnas(cuantos) - 1) * 2.1;
    const x = LUGAR.x - (ancha ? lejos * 0.27 : 0);
    camera.position.set(x + Math.sin(clock.elapsedTime * 0.25) * 0.4, 2.3, LUGAR.z + lejos);
    camera.lookAt(x, ancha ? 1.4 : 0.6, LUGAR.z);
    if ('fov' in camera && camera.fov !== 45) {
      camera.fov = 45;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}
