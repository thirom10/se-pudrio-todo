/** La sala por equipos en el menú Online: el código para invitar, los dos equipos y el botón de empezar. */
import { useState } from 'react';
import { sonarEfecto } from '../audio/blips';
import { MAX_POR_EQUIPO } from '../online/equipos';
import { JEFE } from '../online/grupo';
import type { Jugador } from '../online/mensajesDeGrupo';
import { deEquipo, sePuedeEmpezar, useEquipos } from '../online/useEquipos';

export function SalaDeEquipos({ linkDe }: { linkDe: (codigo: string) => string }) {
  const { estado, codigo, yo, jugadores, puestos } = useEquipos();
  const { empezar, cambiarEquipo } = useEquipos.getState();
  const [copiado, setCopiado] = useState(false);
  if (estado !== 'sala' || !codigo)
    return (
      <p className="online-estado" role="status">
        {estado === 'creando' ? 'Abriendo la sala…' : 'Entrando a la sala…'}
      </p>
    );
  const jefe = yo === JEFE;
  const listos = sePuedeEmpezar(jugadores);
  const [a, b] = [deEquipo(jugadores, 0), deEquipo(jugadores, 1)];
  const link = linkDe(codigo);
  return (
    <>
      <div className="sala-invitar">
        <strong className="online-codigo">{codigo}</strong>
        <button
          autoFocus
          className={listos ? 'secundario' : ''}
          onClick={() =>
            void navigator.clipboard.writeText(link).then(
              () => setCopiado(true),
              () => window.prompt('Copiá el link:', link),
            )
          }
        >
          {copiado ? '¡Copiado!' : 'Copiar el link'}
        </button>
      </div>
      <div className="sala-equipos">
        <Equipo nombre="Equipo 1" gente={a} yo={yo} />
        <span className="sala-versus" aria-label={`${a.length} contra ${b.length}`}>
          {a.length} vs {b.length}
        </span>
        <Equipo nombre="Equipo 2" gente={b} yo={yo} />
      </div>
      {puestos ? (
        <p className="online-estado" role="status">
          Están en plena pelea. Cuando termine, entrás en la próxima.
        </p>
      ) : (
        <div className="eleccion">
          <button
            className="secundario"
            onClick={() => {
              sonarEfecto('menu_mover');
              cambiarEquipo();
            }}
          >
            Cambiarme de equipo
          </button>
          {jefe && (
            <button
              disabled={!listos}
              onClick={() => {
                sonarEfecto('menu_elegir');
                empezar();
              }}
            >
              ¡A pelear!
            </button>
          )}
        </div>
      )}
      <p className="nota">
        {!listos
          ? 'Hace falta al menos uno por equipo.'
          : jefe
            ? 'Pueden ser desparejos: 2 contra 1, 3 contra 2, como quieran.'
            : 'Empieza el que armó la sala.'}{' '}
        Pelea uno por lado, en este orden, y con <kbd>Q</kbd> (o LT en el joystick) le pasa la pelea
        al que sigue. Los rounds y el tiempo los elige el que armó la sala, junto con el mapa.
      </p>
    </>
  );
}

function Equipo({ nombre, gente, yo }: { nombre: string; gente: readonly Jugador[]; yo: number }) {
  return (
    <section>
      <h3>{nombre}</h3>
      <ol>
        {gente.map((j) => (
          <li key={j.numero} className={j.numero === yo ? 'mio' : ''}>
            {j.nombre}
            {j.numero === yo && <small> vos</small>}
            {j.cortado && <small> reconectando…</small>}
          </li>
        ))}
        {Array.from({ length: MAX_POR_EQUIPO - gente.length }, (_, i) => (
          <li key={`libre-${i}`} className="libre">
            libre
          </li>
        ))}
      </ol>
    </section>
  );
}
