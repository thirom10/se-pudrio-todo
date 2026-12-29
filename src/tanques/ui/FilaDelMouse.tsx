/** Qué tan rápido gira la cámara con el mouse: cada uno tiene el suyo. Queda guardado. */
import { Fila } from '../../ui/Fila';
import { useTanques } from '../estado';
import { VELOCIDADES } from './opciones';

export function FilaDelMouse() {
  const velocidad = useTanques((s) => s.velocidad);
  const poner = useTanques((s) => s.ponerVelocidad);
  return <Fila nombre="Mouse" valor={velocidad} opciones={VELOCIDADES} alElegir={poner} />;
}
