/** Lo que va entre un mini juego y otro: las instrucciones, los puntos, el podio y la pausa. */
import { useEffect } from 'react';
import type { CSSProperties } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { useJuego } from '../../juegos/estado';
import { useFlechas } from '../../ui/useFlechas';
import { COMPU, useMinis } from '../estado';
import { miniDe } from '../juegos/registro';
import { tablaGeneral } from '../vistas';
import { AyudaDeTeclado } from './AyudaDeTeclado';

const nada = () => {};
const color = (c: string) => ({ '--acento': c }) as CSSProperties;

export function Previa() {
  const { mini, ronda, lista, participantes, listos, seguir } = useMinis();
  const falta = useMinis((s) => Math.ceil(s.falta));
  useFlechas(nada);
  if (!mini) return null;
  const { nombre, lema, como, mando } = miniDe(mini);
  return (
    <section className="panel minis-previa" aria-label={nombre}>
      <small>
        Ronda {ronda + 1} de {lista.length}
      </small>
      <h2>{nombre}</h2>
      <p className="minis-lema">{lema}</p>
      <ul className="minis-como">
        {como.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      {participantes.some((p) => p.id === COMPU) && <AyudaDeTeclado mando={mando} />}
      <ul className="minis-listos" aria-label="Quiénes están listos">
        {participantes
          .filter((p) => !p.cpu)
          .map((p) => (
            <li key={p.id} style={color(p.color)} className={listos.includes(p.id) ? 'listo' : ''}>
              {p.nombre}
            </li>
          ))}
      </ul>
      <button autoFocus onClick={seguir}>
        Empezar ya ({falta})
      </button>
    </section>
  );
}

export function Puntos() {
  const { participantes, partida, sumaron, totales, ronda, lista, mini, seguir } = useMinis();
  const falta = useMinis((s) => Math.ceil(s.falta));
  useFlechas(nada);
  const filas = participantes
    .map((p, i) => ({ ...p, puesto: partida?.puestos?.[i] ?? 0, suma: sumaron[i] ?? 0 }))
    .sort((a, b) => a.puesto - b.puesto || (totales[b.id] ?? 0) - (totales[a.id] ?? 0));
  return (
    <section className="panel resultados" aria-label="Puntos">
      <h2>{mini && miniDe(mini).nombre}</h2>
      <table>
        <tbody>
          {filas.map((f) => (
            <tr key={f.id} style={color(f.color)}>
              <td>{f.puesto}º</td>
              <th scope="row">{f.nombre}</th>
              <td>+{f.suma}</td>
              <td>{totales[f.id] ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button autoFocus onClick={seguir}>
        {ronda + 1 < lista.length ? 'Siguiente' : 'Ver el podio'} ({falta})
      </button>
    </section>
  );
}

export function Podio() {
  const { totales, seguir, jugadores } = useMinis();
  // Los de la última ronda y, si alguno se fue antes, los que se sepa quiénes son.
  const participantes = useMinis((s) => s.participantes);
  useEffect(() => sonarEfecto('coro'), []);
  useFlechas(seguir);
  const datos = new Map<string, { nombre: string; color: string }>([
    ...jugadores.map((j) => [j.id, { nombre: j.nombre || 'Alguien', color: j.color }] as const),
    ...participantes.map((p) => [p.id, { nombre: p.nombre, color: p.color }] as const),
  ]);
  const tabla = tablaGeneral(
    totales,
    Object.keys(totales).filter((id) => datos.has(id)),
  );
  const ganadores = tabla.filter((r) => r.puesto === 1).map((r) => datos.get(r.id)!.nombre);
  return (
    <section className="panel resultados minis-podio" aria-label="Podio">
      <h2>{ganadores.length > 1 ? 'Empataron' : 'Ganó'}</h2>
      <strong className="minis-ganador">{ganadores.join(' y ')}</strong>
      <table>
        <tbody>
          {tabla.map((r) => (
            <tr key={r.id} style={color(datos.get(r.id)!.color)}>
              <td>{r.puesto}º</td>
              <th scope="row">{datos.get(r.id)!.nombre}</th>
              <td>{r.puntos}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button autoFocus onClick={seguir}>
        Volver a la sala
      </button>
    </section>
  );
}

export function Pausa() {
  const { pausar, volverALaSala } = useMinis.getState();
  const sin = useMinis((s) => !s.jugadores.some((j) => j.conectado));
  const codigo = useMinis((s) => s.codigo);
  // Esc ya lo escucha el loop.
  useFlechas(nada);
  return (
    <section className="panel" aria-label="Pausa">
      <h2>Pausa</h2>
      {sin && (
        <p>No quedó ningún celular conectado. Para volver a entrar, el código es {codigo}.</p>
      )}
      <button autoFocus onClick={() => pausar(false)}>
        Seguir
      </button>
      <button className="secundario" onClick={volverALaSala}>
        Volver a la sala
      </button>
      <button className="secundario" onClick={() => useJuego.getState().salir()}>
        Cambiar de juego
      </button>
    </section>
  );
}
