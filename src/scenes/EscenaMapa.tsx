/**
 * Escena del selector de mapa: el escenario entero, con lo que en la pelea queda atrás de la cámara,
 * y la cámara dando la vuelta despacio. Se ve en la mitad de arriba (`ui/menu.css`), así que se
 * dibuja la mitad de los píxeles.
 */
import { useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Fondo, Frente } from '../stages/Decorado';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { Camara } from './Camara';
import { encuadreMapa } from './recorridoMapa';

export function EscenaMapa({ escenario }: { escenario: FichaEscenario }) {
  const aspecto = useThree((s) => s.size.width / s.size.height);
  /** Cada mapa empieza su recorrido desde el principio. */
  const inicio = useRef<number | null>(null);
  return (
    <>
      <Fondo ficha={escenario} escritoriosEnPie={false} produccionCaida />
      <Frente id={escenario.id} />
      <Camara encuadre={(t) => encuadreMapa(t - (inicio.current ??= t), aspecto)} />
    </>
  );
}
