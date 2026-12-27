/** El todos contra todos entero: la entrada, la sala, la pelea y la tabla, sobre un solo Canvas. */
import { Canvas } from '@react-three/fiber';
import { FOV_PELEA } from '../../scenes/encuadres';
import { Posproceso } from '../../scenes/Posproceso';
import { obtenerEscenario } from '../../stages/registro';
import { EscenaDeBardo } from '../escena/EscenaDeBardo';
import { EscenaDeEspera } from '../escena/EscenaDeEspera';
import { useBardo } from '../estado';
import { useSala } from '../online/useSala';
import { useLoop } from '../useLoop';
import { Entrada } from './Entrada';
import { AvisosDePelea, MenuEnPelea, SalaDeBardo } from './Online';
import { Final, PausaDeBardo } from './PausaYFinal';
import { Tablero } from './Tablero';
import '../../ui/juegos.css';
import './bardo.css';

export default function JuegoDeBardo() {
  const pantalla = useBardo((s) => s.pantalla);
  const pelea = useBardo((s) => s.pelea);
  const pausado = useBardo((s) => s.pausado);
  const menu = useBardo((s) => s.menu);
  const online = useBardo((s) => s.enLinea !== null);
  const deLaSala = useSala((s) => s.escenario);
  const elegido = useBardo((s) => s.escenario);
  // En la sala manda el que la armó.
  const escenario = obtenerEscenario(pantalla === 'sala' ? deLaSala || elegido : elegido);
  useLoop(pelea);
  return (
    <>
      <Canvas
        shadows="percentage"
        camera={{ position: [0, 1.65, 6], fov: FOV_PELEA, near: 0.05, far: 60 }}
        className="arena"
      >
        {escenario &&
          (pelea ? (
            <EscenaDeBardo escenario={escenario} />
          ) : (
            <EscenaDeEspera key={escenario.id} escenario={escenario} />
          ))}
        <Posproceso />
      </Canvas>
      {pantalla === 'entrada' && <Entrada />}
      {pantalla === 'sala' && <SalaDeBardo />}
      {pantalla === 'pelea' && <Tablero />}
      {pantalla === 'pelea' && online && <AvisosDePelea />}
      {pantalla === 'pelea' && menu && <MenuEnPelea />}
      {pantalla === 'pelea' && pausado && <PausaDeBardo />}
      {pantalla === 'final' && <Final />}
    </>
  );
}
