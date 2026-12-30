/** En la pausa: quién juega con qué, y qué hacer si alguien se quedó sin control. */
import type { CSSProperties } from 'react';
import { obtenerPersonaje } from '../characters/registro';
import { useMandos } from '../ui/useMandos';
import { tecladoLibre } from './controles';
import { COLORES_LOCALES } from './division';
import { useLocal } from './estado';
import { nombreDelControl, useSinControl } from './nombres';

export function EnLaPausa({ cuantas, alCambiar }: { cuantas: number; alCambiar: () => void }) {
  const jugadores = useLocal((s) => s.jugadores);
  const cambiarControl = useLocal((s) => s.cambiarControl);
  const mandos = useMandos((s) => s.lista);
  const faltan = useSinControl();
  if (cuantas < 2) return null;
  const controles = jugadores.map((j) => j.control);
  const libre = tecladoLibre(controles);
  return (
    <>
      <ul className="sala-gente local-pausa" aria-label="Quién juega con qué">
        {jugadores.map((j, i) => (
          <li key={i} style={{ '--acento': COLORES_LOCALES[i] } as CSSProperties}>
            <strong>
              J{i + 1} · {obtenerPersonaje(j.personaje)?.nombre}
            </strong>
            <small>{nombreDelControl(j.control, controles, mandos)}</small>
          </li>
        ))}
      </ul>
      {faltan.map((i) => (
        <div key={i} className="local-falta" role="alert">
          <p>
            <b>J{i + 1} se quedó sin control.</b> Volvé a conectarlo, o apretá A (Elegir en un
            celular) en otro que esté libre. Si siguen así, lo maneja la CPU.
          </p>
          {libre && (
            <button className="secundario" onClick={() => cambiarControl(i, libre)}>
              Que J{i + 1} siga con el teclado
            </button>
          )}
        </div>
      ))}
      <button className="secundario" onClick={alCambiar}>
        Cambiar quién juega
      </button>
    </>
  );
}

/** Qué tecla es de quién cuando dos comparten el teclado. */
export function TeclasDeCadaUno({ filas }: { filas: readonly (readonly string[])[] }) {
  return (
    <table className="ayuda local-teclas">
      <thead>
        <tr>
          <th>Teclado para dos</th>
          <th>WASD</th>
          <th>Flechas</th>
        </tr>
      </thead>
      <tbody>
        {filas.map(([que, izquierda, derecha]) => (
          <tr key={que}>
            <td>{que}</td>
            <td>
              <kbd>{izquierda}</kbd>
            </td>
            <td>
              <kbd>{derecha}</kbd>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
