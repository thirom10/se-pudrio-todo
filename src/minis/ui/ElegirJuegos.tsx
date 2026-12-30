/** Antes de empezar: todos los mini juegos, para sacar o dejar cada uno y decir cuántas rondas va. */
import type { MouseEvent } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { celulares, impedimento, useMinis } from '../estado';
import { TODOS, miniDe } from '../juegos/registro';
import type { IdMini } from '../juegos/registro';
import { SORTEO, porQueNo } from '../seleccion';
import { resumenDeRondas } from '../vistas';

const CON_SENSOR = { movimiento: 'Moviendo el celular', camara: 'Con la cámara' } as const;

export function ElegirJuegos() {
  const jugadores = useMinis((s) => s.jugadores);
  const veces = useMinis((s) => s.veces);
  const { elegirJuegos, ponerTodos, empezar } = useMinis.getState();
  const falta = impedimento({ jugadores, veces });
  const gente = celulares(jugadores);
  const tocar = (que: () => void) => () => {
    sonarEfecto('menu_mover');
    que();
  };
  return (
    <section className="minis-elegir" aria-label="Elegir los mini juegos">
      <header>
        <h2>¿Qué jugamos?</h2>
        <p role="status">{falta ?? resumenDeRondas({ jugadores, veces })}</p>
      </header>
      {/* Arriba de la lista: con la pantalla chica, Empezar se ve igual. */}
      <div className="minis-elegir-botones">
        <button
          autoFocus
          className="minis-arrancar"
          onClick={() => {
            sonarEfecto(falta ? 'menu_negado' : 'menu_elegir');
            empezar();
          }}
        >
          ¡Empezar!
        </button>
        <button className="secundario" onClick={tocar(() => ponerTodos('todos'))}>
          Todos
        </button>
        <button className="secundario" onClick={tocar(() => ponerTodos('ninguno'))}>
          Ninguno
        </button>
        <button className="secundario" onClick={tocar(() => ponerTodos('sorteo'))}>
          {SORTEO} al azar
        </button>
        <button className="secundario" onClick={() => elegirJuegos(false)}>
          Volver <kbd>Esc</kbd>
        </button>
        <small>
          <kbd>Enter</kbd> lo saca o lo deja, <kbd>◀</kbd> <kbd>▶</kbd> cambian las rondas
        </small>
      </div>
      <div className="minis-juegos">
        {TODOS.map((id) => (
          <Tarjeta key={id} id={id} veces={veces[id]} falta={porQueNo(id, gente)} />
        ))}
      </div>
    </section>
  );
}

const rondas = (n: number): string => (n === 1 ? '1 ronda' : `${n} rondas`);

/** Un solo botón, para que el joystick y las flechas pasen de juego en juego: − y + son del mouse. */
function Tarjeta({ id, veces, falta }: { id: IdMini; veces: number; falta: string }) {
  const { nombre, lema, sensor } = miniDe(id);
  const poner = (n: number) => {
    sonarEfecto('menu_mover');
    useMinis.getState().poner(id, n);
  };
  const tocar = (e: MouseEvent) => {
    const paso = (e.target as HTMLElement).closest<HTMLElement>('[data-paso]')?.dataset.paso;
    poner(paso ? veces + Number(paso) : veces > 0 ? 0 : 1);
  };
  return (
    <button
      // `data-fila`: el joystick le manda izquierda y derecha en vez de pasar de renglón.
      data-fila=""
      className={`minis-tarjeta ${veces > 0 ? '' : 'sacado'} ${falta ? 'falta' : ''}`}
      aria-label={`${nombre}: ${veces > 0 ? rondas(veces) : 'sacado'}${falta && `. ${falta}`}`}
      onClick={tocar}
      onKeyDown={(e) => {
        const paso = ['ArrowRight', 'KeyD'].includes(e.nativeEvent.code)
          ? 1
          : ['ArrowLeft', 'KeyA'].includes(e.nativeEvent.code)
            ? -1
            : 0;
        if (paso) poner(veces + paso);
      }}
    >
      <span className="minis-tarjeta-que">
        <strong>{nombre}</strong>
        <small>{falta || (sensor ? CON_SENSOR[sensor] : lema)}</small>
      </span>
      <span className="minis-cuantas" aria-hidden="true">
        <i data-paso="-1">−</i>
        <b>{veces}</b>
        <i data-paso="1">+</i>
      </span>
    </button>
  );
}
