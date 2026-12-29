/** Lo primero que se ve: a qué se juega. Los juegos salen de `src/juegos/registro.ts`. */
import { sonarEfecto } from '../audio/blips';
import { OpcionDeCelular } from '../celulares/PanelDeCelulares';
import { useJuego } from '../juegos/estado';
import { JUEGOS } from '../juegos/registro';
import type { IdJuego } from '../juegos/registro';
import { useOnline } from '../online/useOnline';
import { Opcion } from './Opcion';
import { useFlechas } from './useFlechas';

const nada = () => {};

export function MenuDeJuegos() {
  const ultimo = useJuego((s) => s.ultimo) ?? JUEGOS[0]!.id;
  const abrir = useJuego((s) => s.abrir);
  useFlechas(nada);
  const elegir = (id: IdJuego) => () => {
    sonarEfecto('menu_elegir');
    // Si quedó una sala abierta esperando a alguien, se cierra: la pelea no puede empezar en otro juego.
    if (id !== 'peleas') useOnline.getState().salir();
    abrir(id);
  };
  return (
    <div className="menu-arcade">
      <h1 className="logo">
        <span>Se pudrió</span> <span>todo</span>
      </h1>
      <nav className="menu-lista" aria-label="Elegí a qué jugar">
        <h2 className="menu-pregunta">¿A qué jugamos?</h2>
        {JUEGOS.map((j) => (
          <Opcion key={j.id} detalle={j.detalle} foco={j.id === ultimo} onClick={elegir(j.id)}>
            {j.nombre}
          </Opcion>
        ))}
        <OpcionDeCelular />
      </nav>
    </div>
  );
}
