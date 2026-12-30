/** Los tanques enteros: la entrada, la sala, la partida y la tabla, sobre un solo Canvas. */
import { Canvas } from '@react-three/fiber';
import { Pantalla } from '../../local/Pantalla';
import { Recuadros } from '../../local/Recuadros';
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
  const cuantas = useTanques((s) => (s.partida ? s.vistas.length : 1));
  useLoop(partida);
  return (
    <>
      <Canvas
        shadows="percentage"
        camera={{ position: [0, 3, 8], fov: FOV, near: 0.1, far: 420 }}
        className="arena"
      >
        <Pantalla cuantas={cuantas} forma="columnas">
          {partida ? <EscenaDeTanques partida={partida} /> : <EscenaDeEspera />}
        </Pantalla>
      </Canvas>
      {pantalla === 'entrada' && <Entrada />}
      {pantalla === 'sala' && <SalaDeTanques />}
      {pantalla === 'partida' && (
        <Recuadros cuantas={cuantas} forma="columnas">
          <Tablero />
        </Recuadros>
      )}
      {pantalla === 'partida' && online && <AvisosDePartida />}
      {pantalla === 'partida' && menu && <MenuEnPartida />}
      {pantalla === 'partida' && pausado && <PausaDeTanques />}
      {pantalla === 'final' && <Final />}
    </>
  );
}
