/** El juego de carreras entero: el garage, la carrera y la tabla, sobre un solo Canvas. */
import { Canvas } from '@react-three/fiber';
import { Posproceso } from '../../scenes/Posproceso';
import { EscenaCarrera } from '../escena/EscenaCarrera';
import { EscenaGarage } from '../escena/EscenaGarage';
import { useCarreras } from '../estado';
import { obtenerPista } from '../pistas/registro';
import { useLoop } from '../useLoop';
import { Garage } from './Garage';
import { AvisosDeCarrera, MenuEnCarrera, SalaDeCarreras } from './Online';
import { PausaDeCarrera, Resultados } from './PausaYFinal';
import { Tablero } from './Tablero';
import '../../ui/juegos.css';
import './carreras.css';

export default function JuegoDeCarreras() {
  const pantalla = useCarreras((s) => s.pantalla);
  const carrera = useCarreras((s) => s.carrera);
  const pausado = useCarreras((s) => s.pausado);
  const menu = useCarreras((s) => s.menu);
  const online = useCarreras((s) => s.enLinea !== null);
  const ficha = obtenerPista(useCarreras((s) => s.pista));
  useLoop(carrera);
  return (
    <>
      <Canvas
        shadows="percentage"
        camera={{ position: [0, 3, 8], fov: 60, near: 0.2, far: 700 }}
        className="arena"
      >
        {carrera && ficha ? (
          <EscenaCarrera key={ficha.id} ficha={ficha} carrera={carrera} />
        ) : (
          <EscenaGarage />
        )}
        <Posproceso />
      </Canvas>
      {pantalla === 'garage' && <Garage />}
      {pantalla === 'sala' && <SalaDeCarreras />}
      {pantalla === 'carrera' && <Tablero />}
      {pantalla === 'carrera' && online && <AvisosDeCarrera />}
      {pantalla === 'carrera' && menu && <MenuEnCarrera />}
      {pantalla === 'carrera' && pausado && <PausaDeCarrera />}
      {pantalla === 'resultados' && <Resultados />}
    </>
  );
}
