/** De fondo mientras se elige: el lugar, y los que ya están en la sala parados esperando. */
import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Fondo } from '../../stages/Decorado';
import type { FichaEscenario } from '../../stages/fichaEscenario';
import { Luchador } from '../../scenes/Luchador';
import { poseEscena } from '../../scenes/poses';
import { useBardo, vestidos } from '../estado';
import { useSala } from '../online/useSala';

export function EscenaDeEspera({ escenario }: { escenario: FichaEscenario }) {
  const enSala = useBardo((s) => s.pantalla === 'sala');
  const mio = useBardo((s) => s.personaje);
  const gente = useSala((s) => s.gente);
  const yo = useSala((s) => s.yo);
  const quienes = useMemo(
    () =>
      enSala ? gente.map((p) => ({ id: p.personaje, lugar: p.lugar })) : [{ id: mio, lugar: 0 }],
    [enSala, gente, mio],
  );
  const fichas = useMemo(() => vestidos(quienes), [quienes]);
  return (
    <>
      <Fondo ficha={escenario} escritoriosEnPie={false} produccionCaida={false} />
      {fichas.map((f, i) => {
        // En dos filas, los de atrás en los huecos.
        const atras = fichas.length > 4 && i % 2 === 1;
        const x = (i - (fichas.length - 1) / 2) * (fichas.length > 4 ? 0.62 : 1.05);
        const soyYo = quienes[i]!.lugar === yo || !enSala;
        return (
          <Luchador
            key={`${quienes[i]!.lugar}-${f.id}`}
            ficha={f}
            clave={`espera-${i}`}
            leer={(t) => ({
              x: x + 0.6,
              y: 0,
              z: atras ? 0.5 : 1.35,
              facing: -0.12 * Math.sign(x),
              pose: poseEscena(soyYo ? 'win' : 'stand', t + i),
            })}
          />
        );
      })}
      <CamaraDeEspera cuantos={fichas.length} />
    </>
  );
}

function CamaraDeEspera({ cuantos }: { cuantos: number }) {
  // En pantallas anchas el menú va a la izquierda y la gente a la derecha.
  const corrida = useThree((s) => (s.size.width >= 900 ? -0.55 : 0.6));
  useFrame(({ camera, clock }) => {
    const lejos = 4.6 + Math.max(0, cuantos - 2) * 0.32;
    camera.position.set(
      corrida * (lejos / 4.6) + Math.sin(clock.elapsedTime * 0.2) * 0.4,
      1.55,
      1.35 + lejos,
    );
    camera.lookAt(corrida * (lejos / 4.6), 1.15, 1.35);
  });
  return null;
}
