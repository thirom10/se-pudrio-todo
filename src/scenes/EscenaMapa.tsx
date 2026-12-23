/**
 * Escena del selector de mapa: el escenario entero, con lo que en la pelea queda atrás de la cámara,
 * y los dos elegidos corriendo en cámara lenta. Se ve en la mitad de arriba (`ui/menu.css`), así que
 * se dibuja la mitad de los píxeles.
 */
import { useRef } from 'react';
import { useThree } from '@react-three/fiber';
import type { Ficha } from '../characters/ficha';
import { Fondo, Frente } from '../stages/Decorado';
import type { FichaEscenario } from '../stages/fichaEscenario';
import { Camara } from './Camara';
import { Luchador } from './Luchador';
import type { Lectura } from './LuchadorBloques';
import { avanceEn, corredorEn, encuadreMapa, poseCorrer, VENTAJA } from './recorridoMapa';

export function EscenaMapa({
  p1,
  p2,
  escenario,
}: {
  p1: Ficha;
  p2: Ficha;
  escenario: FichaEscenario;
}) {
  const aspecto = useThree((s) => s.size.width / s.size.height);
  /** Cada mapa empieza su recorrido desde el principio. */
  const inicio = useRef<number | null>(null);
  const desde = (t: number) => t - (inicio.current ??= t);
  const leer =
    (persigue: boolean) =>
    (t: number): Lectura => {
      const d = avanceEn(desde(t)) + (persigue ? 0 : VENTAJA);
      const { x, z, giro } = corredorEn(d);
      const { alto, ...pose } = poseCorrer(d, persigue);
      return { x, y: alto, z, facing: 0, giro, pose, rapidez: 1000 };
    };
  return (
    <>
      <Fondo ficha={escenario} escritoriosEnPie={false} produccionCaida />
      <Frente id={escenario.id} />
      <Luchador ficha={p1} clave="p1" leer={leer(true)} />
      <Luchador ficha={p2} clave="p2" leer={leer(false)} />
      <Camara encuadre={(t) => encuadreMapa(desde(t), aspecto)} />
    </>
  );
}
