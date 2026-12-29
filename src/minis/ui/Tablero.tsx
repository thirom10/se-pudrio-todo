/** Lo que se ve arriba mientras se juega: quién sigue, el tiempo y los carteles. */
import type { CSSProperties } from 'react';
import { COMPU, useMinis } from '../estado';
import type { Participante } from '../estado';
import type { Dibujo } from '../juegos/dibujo/motor';
import type { Futbol } from '../juegos/futbol/motor';
import { miniDe } from '../juegos/registro';
import { AyudaDeTeclado } from './AyudaDeTeclado';
import { cartelDe, dato, estaAfuera, reloj } from './carteles';
import { PanelDeDibujo } from './PanelDeDibujo';

export function Tablero() {
  const { mini, partida, participantes, jugadores } = useMinis();
  // El motor cambia la partida en el lugar: esto hace que se vuelva a dibujar.
  useMinis((s) => s.cuadro);
  if (!mini || !partida) return null;
  const cortado = (p: Participante) => !p.cpu && !jugadores.find((j) => j.id === p.id)?.conectado;
  const yo = participantes.findIndex((p) => p.id === COMPU);
  const mio = yo < 0 ? null : (miniDe(mini).celular?.(partida, yo) ?? {});
  return (
    <>
      <div className="minis-arriba">
        <ul className="minis-placas">
          {participantes.map((p, i) => (
            <li
              key={p.id}
              className={estaAfuera(mini, partida, i) ? 'afuera' : ''}
              style={{ '--acento': p.color } as CSSProperties}
            >
              <strong>{p.nombre}</strong>
              <small>{cortado(p) ? 'Sin señal' : dato(mini, partida, i)}</small>
            </li>
          ))}
        </ul>
        {partida.quedan !== null && partida.quedan > 0 && partida.fase !== 'cuenta' && (
          <strong className="minis-reloj">{reloj(partida.quedan)}</strong>
        )}
      </div>
      {mini === 'dibujo' && <PanelDeDibujo s={partida as Dibujo} participantes={participantes} />}
      {mio && partida.fase !== 'fin' && !estaAfuera(mini, partida, yo) && (
        <div className="minis-teclado">
          {mio.titulo && <strong>{mio.titulo}</strong>}
          <AyudaDeTeclado mando={mio.mando === undefined ? miniDe(mini).mando : mio.mando} />
        </div>
      )}
      <Cartel texto={cartelDe(mini, partida, participantes)} />
    </>
  );
}

function Cartel({ texto }: { texto: string }) {
  return texto ? (
    <div key={texto} className="minis-cartel" role="status">
      {texto}
    </div>
  ) : null;
}

/** En el fútbol, el resultado va grande arriba. */
export function Resultado() {
  const s = useMinis((e) => (e.mini === 'futbol' ? (e.partida as Futbol) : null));
  useMinis((e) => e.cuadro);
  if (!s) return null;
  return (
    <div className="minis-goles" aria-label="Resultado">
      <b className="rojo">{s.goles[0]}</b>
      <b className="azul">{s.goles[1]}</b>
    </div>
  );
}
