/** El movimiento o la cámara, prendidos solo mientras dura el mini juego que los usa. */
import { useEffect } from 'react';
import type { Sensor } from '../mando';
import { apagarCamara, prepararCamara } from './camara';
import { apagarMovimiento, prenderMovimiento } from './movimiento';

export function useSensor(sensor: Sensor | null): void {
  useEffect(() => {
    if (sensor === 'movimiento') prenderMovimiento();
    if (sensor === 'camara') void prepararCamara();
    return () => {
      if (sensor === 'movimiento') apagarMovimiento();
      if (sensor === 'camara') apagarCamara();
    };
  }, [sensor]);
}
