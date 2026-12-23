/** Dibuja el decorado del escenario elegido, sin que las escenas sepan cuál es. */
import { createElement } from 'react';
import { fondoDe, frenteDe } from './decorados';
import type { PropsFondo } from './decorados';

/** El lado que se ve en la pelea, con el piso, el cielo o el techo y las luces. */
export function Fondo(props: PropsFondo) {
  return createElement(fondoDe(props.ficha.id), props);
}

/** El lado que queda a espaldas de la cámara: sólo se muestra en los X-ray. */
export function Frente({ id }: { id: string }) {
  return createElement(frenteDe(id));
}
