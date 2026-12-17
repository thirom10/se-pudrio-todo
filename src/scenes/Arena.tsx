/**
 * El Canvas 3D: una sola escena montada todo el tiempo que cambia de contenido según la pantalla.
 */
import { Canvas } from '@react-three/fiber';
import { obtenerPersonaje, personajesJugables } from '../characters/registro';
import { obtenerEscenario } from '../stages/registro';
import { useGameStore } from '../ui/store';
import { EscenaFinal, EscenaIntro, EscenaMenu, EscenaPelea } from './Escenas';

const ESCENARIO = 'oficina';

export function Arena() {
  const flujo = useGameStore((s) => s.flujo);
  const escenario = obtenerEscenario(ESCENARIO);
  if (!escenario) throw new Error(`Falta el escenario «${ESCENARIO}»`);
  const p1 = flujo.p1 ? obtenerPersonaje(flujo.p1) : undefined;
  const p2 = flujo.p2 ? obtenerPersonaje(flujo.p2) : undefined;

  let contenido;
  if (flujo.pantalla === 'intro' && p1 && p2) {
    contenido = <EscenaIntro key="intro" p1={p1} p2={p2} escenario={escenario} />;
  } else if (flujo.pantalla === 'pelea' && p1 && p2) {
    contenido = <EscenaPelea key="pelea" p1={p1} p2={p2} escenario={escenario} />;
  } else if (flujo.pantalla === 'resultado' && p1 && p2) {
    const gana = flujo.ganador === 2 ? p2 : p1;
    const pierde = flujo.ganador === 2 ? p1 : p2;
    contenido = <EscenaFinal key="final" ganador={gana} perdedor={pierde} escenario={escenario} />;
  } else {
    contenido = <EscenaMenu key="menu" fichas={personajesJugables} escenario={escenario} />;
  }

  return (
    <Canvas shadows camera={{ position: [0, 1.65, 6], fov: 45 }} className="arena">
      {contenido}
    </Canvas>
  );
}
