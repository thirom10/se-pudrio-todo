/** Los mini juegos enteros: la sala con el QR, cada mini juego y los puntos, sobre un solo Canvas. */
import { useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { Posproceso } from '../../scenes/Posproceso';
import { Escena } from '../escena/Escena';
import { useMinis } from '../estado';
import { useLoop } from '../useLoop';
import { Festejo, Pausa, Podio, Previa, Puntos } from './Avisos';
import { Sala } from './Sala';
import { Resultado, Tablero } from './Tablero';
import '../../ui/juegos.css';
import './minis.css';

export default function JuegoDeMinis() {
  const fase = useMinis((s) => s.fase);
  const pausado = useMinis((s) => s.pausado);
  useLoop();
  useEffect(() => {
    void useMinis.getState().abrir();
    return () => useMinis.getState().cerrar();
  }, []);
  return (
    <>
      <Canvas
        shadows="percentage"
        camera={{ position: [0, 9, 9], fov: 40, near: 0.1, far: 80 }}
        className="arena"
      >
        <Escena />
        <Posproceso />
      </Canvas>
      {(fase === 'abriendo' || fase === 'sala') && <Sala />}
      {fase === 'juego' && <Tablero />}
      {fase === 'juego' && <Resultado />}
      {fase === 'previa' && !pausado && <Previa />}
      {fase === 'festejo' && !pausado && <Festejo />}
      {fase === 'puntos' && !pausado && <Puntos />}
      {fase === 'podio' && <Podio />}
      {pausado && <Pausa />}
    </>
  );
}
