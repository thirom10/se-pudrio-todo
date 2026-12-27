/**
 * Escribieron en las peleas el código de una sala de otro juego: se deja el lugar libre y se avisa. Se importa
 * antes que nada desde `main.tsx`, así cualquier juego con salas de varios puede atenderlas en su lugar.
 */
import { SERVIDOR } from '../online/config';
import { cuandoSeaDeGrupo, useOnline } from '../online/useOnline';
import { avisoDeOtroJuego, esJuego } from './registro';

cuandoSeaDeGrupo(({ codigo, clave, juego }) => {
  navigator.sendBeacon(`${SERVIDOR}/salas/${codigo}/salir`, JSON.stringify({ clave }));
  useOnline.setState({
    aviso:
      juego && juego !== 'peleas' && esJuego(juego)
        ? avisoDeOtroJuego(juego)
        : 'Esa sala es de otra versión del juego: recarguen la página.',
  });
});
