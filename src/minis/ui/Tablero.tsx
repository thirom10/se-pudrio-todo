/** Lo que se ve arriba mientras se juega: quién sigue, el tiempo y los carteles. */
import type { CSSProperties } from 'react';
import { useMinis } from '../estado';
import type { Participante } from '../estado';
import type { Colores } from '../juegos/color/motor';
import type { Dibujo } from '../juegos/dibujo/motor';
import type { Futbol } from '../juegos/futbol/motor';
import type { Impostor } from '../juegos/impostor/motor';
import { miniDe } from '../juegos/registro';
import { AyudaDeTeclado } from './AyudaDeTeclado';
import type { ConAire } from '../motor/comun';
import { cartelDe, dato, estaAfuera, reloj } from './carteles';
import { PanelDeColor } from './PanelDeColor';
import { PanelDeDibujo } from './PanelDeDibujo';
import { PanelDeImpostor } from './PanelDeImpostor';

export function Tablero() {
  const { mini, partida, participantes, jugadores, yo: quien } = useMinis();
  // El motor cambia la partida en el lugar: esto hace que se vuelva a dibujar.
  useMinis((s) => s.cuadro);
  if (!mini || !partida) return null;
  const cortado = (p: Participante) => !p.cpu && !jugadores.find((j) => j.id === p.id)?.conectado;
  const yo = quien === null ? -1 : participantes.findIndex((p) => p.id === quien);
  const nombres = participantes.map((p) => p.nombre);
  const mio = yo < 0 ? null : (miniDe(mini).celular?.(partida, yo, nombres) ?? {});
  // El que quedó afuera a veces sigue molestando: lo dice el mini juego.
  const suyo = mio?.mando ?? (yo >= 0 && estaAfuera(mini, partida, yo) ? null : miniDe(mini).mando);
  const gente = (partida as { gente?: Partial<ConAire>[]; malo?: number }).gente;
  const malo = (partida as { malo?: number }).malo;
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
              {gente?.[i]?.aire !== undefined && i !== malo && (
                <i
                  className={gente[i].agotado ? 'minis-aire agotado' : 'minis-aire'}
                  style={{ transform: `scaleX(${gente[i].aire!.toFixed(2)})` }}
                />
              )}
            </li>
          ))}
        </ul>
        {partida.quedan !== null && partida.quedan > 0 && partida.fase !== 'cuenta' && (
          <strong className="minis-reloj">{reloj(partida.quedan)}</strong>
        )}
      </div>
      {mini === 'dibujo' && (
        <PanelDeDibujo s={partida as Dibujo} participantes={participantes} mio={mio} />
      )}
      {mini === 'impostor' && (
        <PanelDeImpostor s={partida as Impostor} participantes={participantes} mio={mio} />
      )}
      {mini === 'color' && <PanelDeColor s={partida as Colores} participantes={participantes} />}
      {mio && partida.fase !== 'fin' && (suyo || mio.titulo) && (
        <div className="minis-teclado">
          {mio.titulo && <strong>{mio.titulo}</strong>}
          {mio.detalle && !miniDe(mini).conCpu && <p>{mio.detalle}</p>}
          <AyudaDeTeclado mando={suyo} />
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
