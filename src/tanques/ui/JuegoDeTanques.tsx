/** Los tanques enteros: la entrada, la sala, la partida y la tabla, sobre un solo Canvas. */
import { Canvas } from '@react-three/fiber';
import { Posproceso } from '../../scenes/Posproceso';
import { EscenaDeEspera } from '../escena/EscenaDeEspera';
import { EscenaDeTanques } from '../escena/EscenaDeTanques';
import { FOV } from '../escena/camara';
import { useTanques } from '../estado';
import { useLoop } from '../useLoop';
import { Entrada } from './Entrada';
import { AvisosDePartida, MenuEnPartida, SalaDeTanques } from './Online';
import { Final, PausaDeTanques } from './PausaYFinal';
import { Tablero } from './Tablero';
import '../../ui/juegos.css';
import './tanques.css';

export default function JuegoDeTanques() {
  const pantalla = useTanques((s) => s.pantalla);
  const partida = useTanques((s) => s.partida);
  const pausado = useTanques((s) => s.pausado);
  const menu = useTanques((s) => s.menu);
  const online = useTanques((s) => s.enLinea !== null);
  useLoop(partida);
  return (
    <>
      <Canvas
        shadows="percentage"
        camera={{ position: [0, 3, 8], fov: FOV, near: 0.1, far: 420 }}
        className="arena"
      >
        {partida ? <EscenaDeTanques partida={partida} /> : <EscenaDeEspera />}
        <Posproceso />
      </Canvas>
      {pantalla === 'entrada' && <Entrada />}
      {pantalla === 'sala' && <SalaDeTanques />}
      {pantalla === 'partida' && <Tablero />}
      {pantalla === 'partida' && online && <AvisosDePartida />}
      {pantalla === 'partida' && menu && <MenuEnPartida />}
      {pantalla === 'partida' && pausado && <PausaDeTanques />}
      {pantalla === 'final' && <Final />}
    </>
  );
}
