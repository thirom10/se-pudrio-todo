/**
 * Escribieron en las peleas el código de una sala de carreras: se deja el lugar libre y se avisa. Se importa
 * antes que nada desde `main.tsx`, así cualquier juego con salas de varios puede atenderlas en su lugar.
 */
import { SERVIDOR } from '../online/config';
import { cuandoSeaDeGrupo, useOnline } from '../online/useOnline';

cuandoSeaDeGrupo(({ codigo, clave, juego }) => {
  navigator.sendBeacon(`${SERVIDOR}/salas/${codigo}/salir`, JSON.stringify({ clave }));
  useOnline.setState({
    aviso:
      juego === 'carreras'
        ? 'Ese código es de una carrera: entrá desde Carreras.'
        : 'Esa sala es de otra versión del juego: recarguen la página.',
  });
});
