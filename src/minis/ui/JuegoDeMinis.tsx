/**
 * Los mini juegos enteros: la sala con el QR, cada mini juego y los puntos, sobre un solo Canvas. Lo mismo en la compu
 * que arma la sala y en las que entran desde otra casa.
 */
import { useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { Posproceso } from '../../scenes/Posproceso';
import { Escena } from '../escena/Escena';
import { salaDeUrl } from '../../online/sala';
import { useMando } from '../celular/useMando';
import { useMinis } from '../estado';
import { nombreGuardado, useInvitado } from '../online/invitado';
import { useLoop } from '../useLoop';
import { Festejo, Pausa, Podio, Previa, Puntos } from './Avisos';
import { AvisoDeCorte, MenuDeInvitado, Puerta, SalaDeInvitado } from './Online';
import { Sala } from './Sala';
import { Resultado, Tablero } from './Tablero';
import '../../ui/juegos.css';
import './minis.css';

export default function JuegoDeMinis() {
  const fase = useMinis((s) => s.fase);
  const pausado = useMinis((s) => s.pausado);
  const invitado = useMinis((s) => s.invitado);
  const menu = useInvitado((s) => s.menu);
  useLoop();
  useEffect(() => {
    // Lo de dibujar, escribir y votar es lo mismo que en el celular: acá va derecho al juego.
    const { enviar } = useMando.getState();
    useMando.setState({ enviar: (m) => m.t !== 'perfil' && useMinis.getState().tocar(m as never) });
    useMinis.setState({ compu: { nombre: nombreGuardado(), personaje: '' } });
    // Con el link de otro no hace falta abrir una propia.
    if (salaDeUrl(window.location.search)) useMinis.setState({ fase: 'puerta' });
    else void useMinis.getState().abrir();
    return () => {
      useMinis.getState().cerrar();
      useMando.setState({ enviar });
    };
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
      {fase === 'puerta' && <Puerta />}
      {(fase === 'abriendo' || (fase === 'sala' && !invitado)) && <Sala />}
      {fase === 'sala' && invitado && <SalaDeInvitado />}
      {fase === 'juego' && <Tablero />}
      {fase === 'juego' && <Resultado />}
      {fase === 'previa' && !pausado && <Previa />}
      {fase === 'festejo' && !pausado && <Festejo />}
      {fase === 'puntos' && !pausado && <Puntos />}
      {fase === 'podio' && <Podio />}
      {pausado && !menu && <Pausa />}
      {menu && fase !== 'sala' && <MenuDeInvitado />}
      <AvisoDeCorte />
    </>
  );
}
