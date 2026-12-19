/** Panel con la lista de movimientos del personaje (práctica: Tab; también en la pausa). */
import { useMemo } from 'react';
import type { Ficha } from '../characters/ficha';
import { listaDeMovimientos } from './movimientos';

export function PanelMovimientos({ ficha, className = '' }: { ficha: Ficha; className?: string }) {
  // INTEGRACIÓN (botella): cuando la ficha traiga sus especiales extra, pasarlos como tercer
  // argumento, p. ej. `listaDeMovimientos(ficha, 1, ficha.especiales ?? [])`.
  const lista = useMemo(() => listaDeMovimientos(ficha), [ficha]);
  const n = (v: number | undefined) => (v === undefined ? '—' : v);
  return (
    <div className={`movimientos ${className}`}>
      <h3 style={{ color: ficha.colores.acento }}>Movimientos de {ficha.nombre}</h3>
      <table>
        <thead>
          <tr>
            <th>Movimiento</th>
            <th>Teclas</th>
            <th title="Arranque (frames)">Arr.</th>
            <th title="Activo (frames)">Act.</th>
            <th title="Recuperación (frames)">Rec.</th>
            <th>Daño</th>
          </tr>
        </thead>
        <tbody>
          {lista.movimientos.map((m) => (
            <tr key={m.nombre}>
              <td>{m.nombre}</td>
              <td>
                <kbd>{m.teclas}</kbd>
              </td>
              <td>{n(m.inicio)}</td>
              <td>{n(m.activo)}</td>
              <td>{n(m.recuperacion)}</td>
              <td>{n(m.dano)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {lista.cadenas.length > 0 && (
        <ul className="cadenas">
          {lista.cadenas.map((c) => (
            <li key={c}>Combo: {c}</li>
          ))}
        </ul>
      )}
      <p className="nota">Flechas mirando a la derecha. Tab muestra u oculta este panel.</p>
    </div>
  );
}
