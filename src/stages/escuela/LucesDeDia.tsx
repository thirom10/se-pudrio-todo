/** Sol de la tarde con sombra, el rebote del cielo y una luz de atrás que despega a los
 * luchadores y levanta la vereda de enfrente, que mira contra el sol. */
import type { FichaEscenario } from '../fichaEscenario';
import { AMBIENTE } from '../../scenes/Luces';

export function LucesDeDia({ ficha }: { ficha: FichaEscenario }) {
  const { ambiental, direccional, posicion } = ficha.luz;
  return (
    <>
      <hemisphereLight name={AMBIENTE} args={['#cfe0f2', '#a8957c', ambiental * 1.75]} />
      <directionalLight
        position={[posicion.x, posicion.y, posicion.z]}
        color="#ffe3b8"
        intensity={direccional * 1.75}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={8}
        shadow-camera-bottom={-7}
        shadow-camera-near={0.5}
        shadow-camera-far={26}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={4}
      />
      <directionalLight position={[-6, 4, -5]} color="#dfe3e2" intensity={direccional * 1.25} />
    </>
  );
}
